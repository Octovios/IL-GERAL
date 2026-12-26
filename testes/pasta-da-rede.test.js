// Simula vários computadores usando a mesma pasta. Os arquivos são gravados de verdade no disco.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CPF, REMETENTE, cliente, preparar, aba, salvos, fichas } = require('./apoio');

let ambiente;
before(async () => (ambiente = await preparar()));
after(async () => {
  await ambiente.encerrar();
  assert.deepEqual(ambiente.erros, []);
});

function criarPasta() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'etiquetas-'));
  let n = 0;
  async function computador(cadastros) {
    const rede = { ligada: true };
    const id = ++n;
    const conferir = () => {
      if (!rede.ligada) throw new Error('rede fora do ar');
    };
    const antes = async (contexto) => {
      await contexto.exposeFunction('pastaListar', () => {
        conferir();
        return fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
      });
      await contexto.exposeFunction('pastaLer', (nome) => {
        conferir();
        const arquivo = path.join(dir, nome);
        const { mtimeMs, size } = fs.statSync(arquivo);
        return { texto: fs.readFileSync(arquivo, 'utf8'), lastModified: mtimeMs, size };
      });
      await contexto.exposeFunction('pastaGravar', (nome, texto) => {
        conferir();
        const temporario = path.join(dir, `${nome}.${id}.tmp`);
        fs.writeFileSync(temporario, texto);
        fs.renameSync(temporario, path.join(dir, nome));
      });
      await contexto.addInitScript(() => {
        const arquivo = (nome) => ({
          kind: 'file',
          getFile: async () => {
            const { texto, ...resto } = await window.pastaLer(nome);
            return { ...resto, text: async () => texto };
          },
          createWritable: async () => {
            let texto = '';
            return {
              write: async (t) => (texto += t),
              close: () => window.pastaGravar(nome, texto),
              abort: async () => {},
            };
          },
        });
        window.showDirectoryPicker = async () => ({
          queryPermission: async () => 'granted',
          requestPermission: async () => 'granted',
          getFileHandle: async (nome) => arquivo(nome),
          async *entries() {
            for (const nome of await window.pastaListar()) yield [nome, arquivo(nome)];
          },
        });
      });
    };
    const pagina = await ambiente.abrir({ cadastros, antes });
    await aba(pagina, 'ajustes');
    await pagina.click('#r_escolher');
    await pagina.waitForSelector('.toast:has-text("ligado")');
    await aba(pagina, 'clientes');
    return Object.assign(pagina, { rede });
  }
  return { dir, computador, apagar: () => fs.rmSync(dir, { recursive: true }) };
}

const enviar = (p) => p.click('#k_form button.sim');
const criar = async (p, nome, doc = '') => {
  await p.click('#c_novo');
  await p.fill('#k_nome', nome);
  await p.fill('#k_doc', doc);
  await enviar(p);
};
const abrirEdicao = async (p, nome, tel) => {
  await p.click(`.ficha:has-text("${nome}") >> text=Editar`);
  await p.fill('#k_tel', tel);
};
const aparece = (p, texto) => p.waitForSelector(`.ficha:has-text("${texto}")`, { timeout: 10000 });

test('três computadores ficam com o mesmo cadastro', async (t) => {
  const pasta = criarPasta();
  t.after(pasta.apagar);
  // Só um dos remetentes, como em cadastros antigos.
  const a = await pasta.computador({
    rems: { pf: REMETENTE },
    clientes: [cliente('Ana Exemplo', { doc: CPF.ana }), cliente('Bia Exemplo', { cid: 'Irecê - BA' })],
  });
  const b = await pasta.computador();
  const c = await pasta.computador({
    clientes: [cliente('Ana Outra', { doc: CPF.ana, tel: '(71) 95555-5555' }), cliente('Caio Exemplo')],
  });
  const todos = [a, b, c];

  await t.test('junta sem repetir e leva o remetente', async () => {
    for (const p of todos) {
      await fichas(p, 3);
      await aparece(p, '95555-5555');
      assert.equal((await salvos(p)).rems.pf.nome, REMETENTE.nome);
    }
  });

  await t.test('mudanças no mesmo instante', async () => {
    await abrirEdicao(a, 'Ana', '71911111111');
    await abrirEdicao(b, 'Bia', '71922222222');
    await abrirEdicao(c, 'Caio', '71933333333');
    await Promise.all(todos.map(enviar));
    for (const p of todos)
      for (const tel of ['91111-1111', '92222-2222', '93333-3333']) await aparece(p, tel);
  });

  await t.test('exclusão chega aos outros', async () => {
    await a.click('.ficha:has-text("Caio") >> text=Excluir');
    for (const p of todos) await fichas(p, 2);
  });

  await t.test('rede fora do ar: continua salvando e envia depois', async () => {
    b.rede.ligada = false;
    await criar(b, 'Duda Exemplo', CPF.bia);
    await b.waitForSelector('#sinc:has-text("Sem acesso")', { timeout: 10000 });
    await criar(a, 'Duda Exemplo', CPF.bia);
    await criar(a, 'Eva Exemplo');
    b.rede.ligada = true;
    for (const p of todos) await fichas(p, 4);
  });

  await t.test('arquivo apagado ou estragado não perde dados', async () => {
    const [x, y] = fs.readdirSync(pasta.dir);
    fs.unlinkSync(path.join(pasta.dir, x));
    fs.writeFileSync(path.join(pasta.dir, y), '{"tipo":"etiq');
    for (const [i, p] of todos.entries()) await criar(p, `Final ${i}`);
    for (const p of todos) await fichas(p, 7);
  });
});

test('pasta lembrada ao reabrir, com o recurso real do navegador', async () => {
  const antes = (contexto) =>
    contexto.addInitScript(() => {
      window.showDirectoryPicker = async () =>
        (await navigator.storage.getDirectory()).getDirectoryHandle('setor', { create: true });
      FileSystemHandle.prototype.queryPermission = async () => sessionStorage.permissao || 'granted';
      FileSystemHandle.prototype.requestPermission = async () => (sessionStorage.permissao = 'granted');
    });
  const p = await ambiente.abrir({
    cadastros: { clientes: [cliente('Ana Exemplo')] },
    antes,
    perfilNormal: true,
  });
  await aba(p, 'ajustes');
  await p.click('#r_escolher');
  await p.waitForSelector('#sinc.ok');
  await p.reload();
  await p.waitForSelector('#sinc.ok');
  await p.evaluate(() => (sessionStorage.permissao = 'prompt'));
  await p.reload();
  await p.click('#religarbt');
  await p.waitForSelector('#sinc.ok');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await aba(p, 'ajustes');
  await p.click('#r_escolher');
  await p.waitForSelector('.toast:has-text("1 clientes")');
});
