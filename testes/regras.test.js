// Testes das regras, sem abrir o navegador. Levam menos de um segundo.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { lerCodigo } = require('../scripts/ler-codigo');

const nomes = [
  'simples',
  'cidade',
  'inteiro',
  'docValido',
  'docFormatado',
  'combina',
  'rotulo',
  'cepFormatado',
];
const r = new Function(`${lerCodigo('config')}\n${lerCodigo('formatos')}\nreturn { ${nomes.join(', ')} };`)();

test('CPF e CNPJ válidos', () => {
  for (const doc of ['529.982.247-25', '52998224725', '11.222.333/0001-81', '12.ABC.345/01DE-35'])
    assert.equal(r.docValido(doc), true, doc);
});

test('CPF e CNPJ inválidos', () => {
  for (const doc of [
    '529.982.247-26',
    '111.111.111-11',
    '11.222.333/0001-82',
    '529.***.***-25',
    '123',
    '',
    null,
  ])
    assert.equal(r.docValido(doc), false, String(doc));
});

test('formatação', () => {
  assert.equal(r.docFormatado('52998224725'), '529.982.247-25');
  assert.equal(r.docFormatado('11222333000181'), '11.222.333/0001-81');
  assert.equal(r.docFormatado(' 123 '), '123');
  assert.equal(r.cepFormatado('40000000'), '40000-000');
  assert.equal(r.rotulo('11222333000181'), 'CNPJ');
  assert.equal(r.simples('  São   João '), 'SAO JOAO');
});

test('cidade por extenso', () => {
  assert.equal(r.cidade('VIT DA CONQUISTA-BA'), 'Vitória da Conquista - BA');
  assert.equal(r.cidade('Jequié-BA.'), 'Jequié - BA');
});

test('volumes ficam entre o mínimo e 999', () => {
  assert.deepEqual(
    [r.inteiro('8', 1), r.inteiro('', 1), r.inteiro('-3', 1), r.inteiro(5000, 1)],
    [8, 1, 1, 999],
  );
});

test('CPF oculto da DC-e', () => {
  assert.equal(r.combina('529.982.247-25', '529.***.***-25'), true);
  assert.equal(r.combina('111.444.777-35', '529.***.***-25'), false);
  assert.equal(r.combina('529.982.247-25', ''), false);
});
