const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { CPF, REMETENTE, cliente, preparar, aba, salvos, impressao } = require('./apoio');

let ambiente;
before(async () => (ambiente = await preparar()));
after(async () => {
  await ambiente.encerrar();
  assert.deepEqual(ambiente.erros, []);
});

const cadastros = {
  rems: { pf: REMETENTE, pj: { ...REMETENTE, nome: 'EMPRESA EXEMPLO' } },
  filiais: [
    {
      ...cliente('GERENTE EXEMPLO', {
        doc: CPF.bia,
        end: 'Rua B, 2',
        cep: '45200-000',
        cid: 'Jequié - BA',
        envio: 'PAC',
      }),
      filial: 'Jequié',
      rem: 'pj',
    },
  ],
  clientes: [
    cliente('Ana Exemplo', {
      doc: CPF.ana,
      end: 'Rua A, 1',
      cep: '60000-000',
      cid: 'Fortaleza - CE',
      envio: 'SEDEX',
    }),
  ],
};

test('filial: uma etiqueta por volume, com o remetente da empresa', async () => {
  const p = await ambiente.abrir({ cadastros });
  await p.click('#filiais >> text=Jequié');
  await p.keyboard.type('3');
  await p.keyboard.press('Enter');
  const folhas = await impressao(p);
  assert.equal(folhas.length, 3);
  assert.match(folhas[0], /EMPRESA EXEMPLO/i);
  assert.match(folhas[2], /VOL 3\/3/);
});

test('só alguns volumes', async () => {
  const p = await ambiente.abrir({ cadastros });
  await p.click('#filiais >> text=Jequié');
  await p.fill('#vol', '8');
  await p.fill('#faixa', '4-6');
  await p.click('#imprimir');
  const folhas = await impressao(p);
  assert.equal(folhas.length, 3);
  assert.match(folhas[0], /VOL 4\/8/);
});

test('cliente salvo: "Fazer etiqueta" traz remetente e envio', async () => {
  const p = await ambiente.abrir({ cadastros });
  await aba(p, 'clientes');
  await p.click('.ficha >> text=Fazer etiqueta');
  await p.click('#imprimir');
  const [folha] = await impressao(p);
  assert.match(folha, /REMETENTE EXEMPLO/i);
  assert.match(folha, /SEDEX/);
});

test('dados faltando: avisa antes e só imprime se a pessoa confirmar', async () => {
  const p = await ambiente.abrir({ cadastros });
  await p.fill('#nome', 'Sem Documento');
  await p.click('#imprimir');
  await p.waitForSelector('#dlg[open]');
  await p.click('#dlg_nao');
  assert.equal(await p.evaluate(() => window.impressoes.length), 0);
  await p.click('#imprimir');
  await p.click('#dlg_sim');
  assert.equal((await impressao(p)).length, 1);
});

test('sem remetente, o aviso aparece', async () => {
  const p = await ambiente.abrir();
  assert.ok(await p.isVisible('#inicio'));
});

test('casa de apoio: nome, cidade e telefone, sem o nome da casa', async () => {
  const p = await ambiente.abrir();
  await aba(p, 'apoio');
  for (const texto of ['Fulano Exemplo', 'VIT DA CONQUISTA-BA', '71988887777']) {
    await p.keyboard.type(texto);
    await p.keyboard.press('Enter');
  }
  await p.keyboard.press('Enter');
  const [folha] = await impressao(p);
  assert.match(folha, /Vitória da Conquista - BA/);
  assert.match(folha, /\(71\) 98888-7777/);
  assert.match(folha, /Envio: casa de apoio$/i);
  assert.equal((await salvos(p)).clientes[0].tipo, 'apoio');
});

test('retirada: basta o nome', async () => {
  const p = await ambiente.abrir();
  await aba(p, 'retirada');
  await p.fill('#nome', 'Beltrana Exemplo');
  await p.click('#imprimir');
  const [folha] = await impressao(p);
  assert.match(folha, /Beltrana Exemplo.*retirada/i);
});

test('portador: dois volumes por folha', async () => {
  const p = await ambiente.abrir({
    cadastros: {
      ...cadastros,
      portador: [
        { nome: 'LOJA A', qtd: 3 },
        { nome: 'LOJA B', qtd: 2 },
      ],
    },
  });
  await aba(p, 'portador');
  await p.click('#p_imprimir');
  assert.equal((await impressao(p)).length, 3);
});

test('comprovante: duas vias em A4; etiqueta em 100×150 mm', async () => {
  const p = await ambiente.abrir({ cadastros });
  const papel = () => p.evaluate(() => document.getElementById('papel').textContent);
  await p.fill('#busca', 'ana');
  await p.press('#busca', 'Enter');
  await p.click('#imprimir');
  await impressao(p);
  assert.match(await papel(), /100mm 150mm/);
  await p.click('#modos >> text=Comprovante');
  await p.click('#imprimir');
  const vias = await impressao(p, 2);
  assert.equal(vias.length, 2);
  assert.match(vias[0], /Nome legível/);
  assert.match(await papel(), /A4/);
});

test('textos longos cabem na etiqueta', async () => {
  const p = await ambiente.abrir({ cadastros });
  await p.fill('#nome', 'MARIA APARECIDA DOS SANTOS ALBUQUERQUE DE OLIVEIRA CAVALCANTI');
  await p.fill('#end', 'RUA DAS FLORES, 180, BLOCO 12 APARTAMENTO 304, CONDOMÍNIO DAS PALMEIRAS - JARDIM');
  await p.fill('#cid', 'SÃO SEBASTIÃO DO PASSÉ E REGIÃO METROPOLITANA - BA');
  const sobra = await p.evaluate(() => {
    const t = document.querySelector('#previa .txt');
    return Math.max(t.scrollHeight - t.clientHeight, t.scrollWidth - t.clientWidth);
  });
  assert.ok(sobra <= 1, `passou ${sobra}px`);
});
