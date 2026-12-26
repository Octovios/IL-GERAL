const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { CPF, REMETENTE, cliente, preparar, aba, salvos, pdfDaDce } = require('./apoio');

let ambiente;
before(async () => (ambiente = await preparar()));
after(async () => {
  await ambiente.encerrar();
  assert.deepEqual(ambiente.erros, []);
});

const valor = (p, id) => p.inputValue(`#${id}`);

test('lê a DC-e: endereço, CEP partido e CPF oculto', async () => {
  const p = await ambiente.abrir({ cadastros: { rems: { pf: REMETENTE } } });
  await p.setInputFiles(
    '#arquivo',
    await pdfDaDce(ambiente.navegador, { nome: 'Ana Exemplo', mascara: '529.***.***-25' }),
  );
  await p.waitForFunction(() => document.getElementById('nome').value === 'Ana Exemplo');
  assert.equal(await valor(p, 'cep'), '01000-000');
  assert.equal(await valor(p, 'cid'), 'São Paulo - SP');
  assert.doesNotMatch(await valor(p, 'end'), /CEP/);
  assert.match(await p.textContent('#aviso'), /529\.\*\*\*/);
});

test('completa o CPF quando a pessoa já está cadastrada', async () => {
  const p = await ambiente.abrir({
    cadastros: { clientes: [cliente('Ana Exemplo', { doc: CPF.ana, envio: 'PAC' })] },
  });
  await p.setInputFiles(
    '#arquivo',
    await pdfDaDce(ambiente.navegador, { nome: 'Ana Exemplo', mascara: '529.***.***-25' }),
  );
  await p.waitForFunction(() => document.getElementById('nome').value === 'Ana Exemplo');
  assert.equal(await valor(p, 'doc'), CPF.ana);
  assert.equal(await valor(p, 'envio'), 'PAC');
});

test('outro PDF não é aceito', async () => {
  const p = await ambiente.abrir();
  const outra = await ambiente.navegador.newPage();
  await outra.setContent('<p>Boleto</p>');
  await p.setInputFiles('#arquivo', {
    name: 'boleto.pdf',
    mimeType: 'application/pdf',
    buffer: await outra.pdf(),
  });
  await p.waitForFunction(() => /É o PDF da DC-e/.test(document.getElementById('erro').textContent));
});

test('importa a lista copiada do site sem repetir e recusa CPF inválido', async () => {
  const p = await ambiente.abrir();
  const bloco = (nome, doc) =>
    `${nome}\nCPF: ${doc}\nCEP: 01000-000\nRua das Flores, 10\nCentro - São Paulo/SP\nBRASIL\nphone\n(11) 90000-0000\n`;
  const lista =
    bloco('Ana Exemplo', CPF.ana) + bloco('Bia Exemplo', CPF.bia) + bloco('Errado', '111.222.333-44');
  await aba(p, 'clientes');
  await p.click('#c_site');
  for (let i = 0; i < 2; i++) {
    await p.fill('#c_cola', lista);
    await p.click('#c_importar');
    assert.match(await p.textContent('#c_res'), /inválido: Errado/);
  }
  const { clientes } = await salvos(p);
  assert.equal(clientes.length, 2);
  assert.equal(clientes[0].tel, '(11) 90000-0000');
});
