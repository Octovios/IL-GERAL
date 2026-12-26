// Recursos comuns dos testes. Todos os nomes, documentos e endereços são fictícios.
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const RAIZ = path.join(__dirname, '..');
const TIPOS = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};
const CPF = { ana: '529.982.247-25', bia: '111.444.777-35', caio: '123.456.789-09' };
const REMETENTE = {
  nome: 'REMETENTE EXEMPLO',
  doc: CPF.caio,
  cep: '40000-000',
  end: 'RUA UM, 1',
  bairro: 'CENTRO',
  cid: 'SALVADOR - BA',
};

const cliente = (nome, extra = {}) => ({
  tipo: 'envio',
  nome,
  doc: '',
  end: '',
  cep: '',
  cid: '',
  envio: '',
  rem: 'pf',
  tel: '',
  ...extra,
});

async function servir() {
  const pedidos = [];
  const servidor = http.createServer((pedido, resposta) => {
    pedidos.push(pedido.url);
    const nome = pedido.url === '/' ? 'index.html' : pedido.url.slice(1);
    const arquivo = path.join(RAIZ, nome);
    if (!arquivo.startsWith(RAIZ) || !fs.existsSync(arquivo)) {
      resposta.statusCode = 404;
      return resposta.end();
    }
    resposta.setHeader('content-type', TIPOS[path.extname(arquivo)] || 'application/octet-stream');
    resposta.end(fs.readFileSync(arquivo));
  });
  await new Promise((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  const parar = () => {
    servidor.closeAllConnections();
    servidor.close();
  };
  return { url: `http://127.0.0.1:${servidor.address().port}/`, pedidos, parar };
}

// Liga servidor e navegador para um arquivo de teste e devolve "abrir", que simula um computador novo.
async function preparar() {
  const servidor = await servir();
  // Chrome completo, o mesmo de quem usa; o padrão do Playwright é uma versão reduzida.
  const navegador = await chromium.launch({ channel: 'chromium' });
  const erros = [];
  const perfis = [];

  // Os contextos comuns equivalem a uma janela anônima. Nela, o Chrome pode fechar sozinho ao recuperar uma
  // pasta lembrada; por isso, esse caso usa um perfil gravado em disco, como o de quem usa o sistema.
  async function abrirPerfil(opcoes) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfil-'));
    const contexto = await chromium.launchPersistentContext(dir, { channel: 'chromium', ...opcoes });
    perfis.push({ contexto, dir });
    return contexto;
  }

  async function abrir({ cadastros, antes, perfilNormal } = {}) {
    const tela = { viewport: { width: 1280, height: 900 } };
    const contexto = perfilNormal ? await abrirPerfil(tela) : await navegador.newContext(tela);
    contexto.setDefaultTimeout(10000);
    await contexto.addInitScript(() => {
      window.impressoes = [];
      window.print = () =>
        window.impressoes.push(
          [...document.querySelectorAll('#impressao > *')].map((f) => f.innerText.replace(/\s+/g, ' ')),
        );
    });
    if (cadastros) {
      await contexto.addInitScript((texto) => {
        if (sessionStorage.preparado) return;
        sessionStorage.preparado = 1;
        localStorage.setItem('etiquetas-il', texto);
      }, JSON.stringify(cadastros));
    }
    if (antes) await antes(contexto);
    const pagina = await contexto.newPage();
    pagina.on('pageerror', (e) => erros.push(e.message));
    await pagina.goto(servidor.url);
    return pagina;
  }

  const encerrar = async () => {
    for (const { contexto, dir } of perfis) {
      await contexto.close();
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
    }
    await navegador.close();
    servidor.parar();
  };
  return { servidor, navegador, abrir, encerrar, erros };
}

const aba = (pagina, nome) => pagina.click(`[data-aba=${nome}]`);
const salvos = (pagina) => pagina.evaluate(() => JSON.parse(localStorage.getItem('etiquetas-il')));
const impressao = async (pagina, n = 1) => {
  await pagina.waitForFunction((x) => window.impressoes.length >= x, n);
  return pagina.evaluate((x) => window.impressoes[x - 1], n);
};
const fichas = (pagina, n) =>
  pagina.waitForFunction((x) => document.querySelectorAll('.ficha').length === x, n, { timeout: 10000 });

// Gera um PDF com os mesmos rótulos da DC-e, inclusive o CPF oculto e o CEP partido em duas linhas.
async function pdfDaDce(navegador, { nome, mascara, protocolo = '3292600000000001' }) {
  const linhas = [
    'PROTOCOLO DE AUTORIZAÇÃO',
    `${protocolo} - 01/01/2026`,
    'IDENTIFICAÇÃO DO REMETENTE',
    'CNPJ/CPF/IDOUTROS REMETENTE',
    '123.***.***-09.',
    'NOME REMETENTE',
    'REMETENTE.',
    'IDENTIFICAÇÃO DO DESTINATÁRIO',
    'CNPJ/CPF/IDOUTROS DEST.',
    `${mascara}.`,
    'NOME DESTINATÁRIO',
    `${nome}.`,
    'CIDADE-UF DESTINATÁRIO',
    'São Paulo-SP.',
    'ENDEREÇO DESTINATÁRIO',
    'RUA DAS FLORES, S/',
    'N, CENTRO, CEP: 01000-',
    '000.',
    'IDENTIFICAÇÃO DOS CORREIOS, FISCO',
  ];
  const pagina = await navegador.newPage();
  await pagina.setContent(linhas.map((l) => `<p>${l}</p>`).join(''));
  const buffer = await pagina.pdf();
  await pagina.close();
  return { name: 'dce.pdf', mimeType: 'application/pdf', buffer };
}

module.exports = { CPF, REMETENTE, cliente, preparar, aba, salvos, impressao, fichas, pdfDaDce };
