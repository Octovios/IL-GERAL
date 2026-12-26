const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { CPF, cliente, preparar, aba, salvos, impressao, fichas } = require('./apoio');

let ambiente;
before(async () => (ambiente = await preparar()));
after(async () => {
  await ambiente.encerrar();
  assert.deepEqual(ambiente.erros, []);
});

const enviar = (p) => p.click('#k_form button.sim');
const recusa = async (p, motivo) => {
  await enviar(p);
  assert.match(await p.textContent('#k_erro'), motivo);
};
const cadastros = {
  clientes: [
    cliente('Ana Exemplo', { doc: CPF.ana, cid: 'Salvador - BA' }),
    cliente('Bia Exemplo', { tipo: 'apoio', cid: 'Irecê - BA', tel: '(71) 90000-0000' }),
  ],
};

test('formulário confere os dados antes de salvar', async () => {
  const p = await ambiente.abrir({ cadastros });
  await aba(p, 'clientes');
  await p.click('#c_novo');
  await recusa(p, /nome/);
  await p.fill('#k_nome', 'Nova <b>Pessoa</b>');
  await p.fill('#k_doc', '11122233344');
  await recusa(p, /inválido/);
  await p.fill('#k_doc', CPF.ana);
  await recusa(p, /Já existe/);
  await p.fill('#k_doc', '');
  await p.selectOption('#k_tipo', 'apoio');
  await recusa(p, /telefone/);
  await p.fill('#k_tel', '71988887777');
  await recusa(p, /cidade/);
  await p.fill('#k_cid', 'Salvador-BA');
  await enviar(p);
  await fichas(p, 3);
  assert.ok((await p.$$eval('.ficha h3', (l) => l.map((x) => x.textContent))).includes('Nova <b>Pessoa</b>'));
});

test('busca, filtro, exclusão e desfazer', async () => {
  const p = await ambiente.abrir({ cadastros });
  await aba(p, 'clientes');
  for (const [busca, n] of [
    ['irece', 1],
    ['529982', 1],
    ['90000', 1],
    ['nada', 0],
    ['', 2],
  ]) {
    await p.fill('#c_busca', busca);
    await fichas(p, n);
  }
  await p.click('#c_filtros >> text=Casa de apoio');
  await fichas(p, 1);
  await p.click('.ficha >> text=Excluir');
  assert.equal((await salvos(p)).clientes.length, 1);
  await p.click('.toast >> text=Desfazer');
  assert.equal((await salvos(p)).clientes.length, 2);
});

test('mudar a forma de envio atualiza o mesmo cadastro', async () => {
  const p = await ambiente.abrir({ cadastros });
  await aba(p, 'apoio');
  await p.fill('#busca', 'ana');
  await p.press('#busca', 'Enter');
  await p.fill('#tel', '71977776666');
  await p.click('#salvarcliente');
  const { clientes } = await salvos(p);
  assert.equal(clientes.length, 2);
  assert.deepEqual([clientes[0].tipo, clientes[0].doc], ['apoio', CPF.ana]);
});

test('imprimir duas vezes não repete o cliente', async () => {
  const p = await ambiente.abrir();
  for (let i = 1; i <= 2; i++) {
    await aba(p, 'retirada');
    await p.click('#nova');
    await p.fill('#nome', 'Caio Exemplo');
    await p.click('#imprimir');
    await impressao(p, i);
  }
  assert.equal((await salvos(p)).clientes.length, 1);
});

test('cópia de segurança devolve tudo e não duplica', async () => {
  const p = await ambiente.abrir({ cadastros });
  await aba(p, 'ajustes');
  const [baixado] = await Promise.all([p.waitForEvent('download'), p.click('#copia')]);
  const copia = {
    name: 'copia.json',
    mimeType: 'application/json',
    buffer: await fs.readFile(await baixado.path()),
  };
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  for (let i = 0; i < 2; i++) {
    await aba(p, 'ajustes');
    await p.setInputFiles('#arqcopia', copia);
    await p.waitForFunction(() => document.querySelectorAll('.toast').length > 0);
    assert.equal((await salvos(p)).clientes.length, 2);
  }
});

test('cópia com remetente vazio não apaga o que existe', async () => {
  const p = await ambiente.abrir({ cadastros: { rems: { pf: { nome: 'REMETENTE EXEMPLO' } } } });
  const copia = Buffer.from(JSON.stringify({ tipo: 'etiquetas-il', rems: { pf: { nome: '' } } }));
  await aba(p, 'ajustes');
  await p.setInputFiles('#arqcopia', { name: 'c.json', mimeType: 'application/json', buffer: copia });
  await p.waitForSelector('.toast');
  assert.equal((await salvos(p)).rems.pf.nome, 'REMETENTE EXEMPLO');
});

test('cadastro danificado é guardado, não descartado', async () => {
  const p = await ambiente.abrir();
  await p.evaluate(() => localStorage.setItem('etiquetas-il', '{quebrado'));
  await p.reload();
  assert.equal(await p.evaluate(() => localStorage.getItem('etiquetas-il-danificado')), '{quebrado');
});
