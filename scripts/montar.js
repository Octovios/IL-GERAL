// Monta o index.html: junta página, estilos, código, fonte, logo e leitor de PDF em um único arquivo.
//
//   node scripts/montar.js                  gera index.html
//   node scripts/montar.js --conferir       falha se o index.html não corresponder ao código
//   node scripts/montar.js --codigo ARQ     grava só o JavaScript reunido (usado pela verificação de código)
const fs = require('node:fs');
const path = require('node:path');
const { lerCodigo } = require('./ler-codigo');

const RAIZ = path.join(__dirname, '..');
const SRC = path.join(RAIZ, 'src');

// A ordem importa: todos os arquivos dividem o mesmo escopo, e "inicio" liga o sistema.
const CODIGO = [
  'config',
  'memoria',
  'formatos',
  'fila',
  'clientes',
  'interface',
  'dce',
  'etiquetas',
  'comprovante',
  'impressao',
  'tela-envio',
  'tela-portador',
  'importacao',
  'tela-clientes',
  'tela-ajustes',
  'navegacao',
  'juncao',
  'rede',
  'inicio',
];
const ESTILOS = ['base', 'componentes', 'telas', 'etiquetas', 'adaptacao', 'impressao'];

const texto = (nome) => fs.readFileSync(path.join(SRC, nome), 'utf8');
const base64 = (nome) => fs.readFileSync(path.join(SRC, nome)).toString('base64');
const script = (s) => s.replaceAll('</script', '<\\/script');

function trocar(modelo, trocas) {
  for (const [marca, conteudo] of Object.entries(trocas)) {
    if (modelo.split(marca).length !== 2) throw new Error(`A marca ${marca} deve aparecer uma vez.`);
    modelo = modelo.replace(marca, () => conteudo);
  }
  return modelo;
}

function codigo() {
  const junto = CODIGO.map((n) => lerCodigo(n)).join('\n');
  return trocar(junto, {
    "'/*PADRAO*/'": texto('padrao.json').trim(),
    '/*LOGO*/': `data:image/png;base64,${base64('imagens/logo.png')}`,
  });
}

function pagina() {
  const estilos = ESTILOS.map((n) => texto(`estilos/${n}.css`)).join('\n');
  return trocar(texto('pagina.html'), {
    '/*ESTILO*/': trocar(estilos, { '/*FONTE*/': base64('fontes/figtree.woff2') }),
    '/*PDFJS*/': script(texto('bibliotecas/pdfjs/pdf.min.js')),
    '/*WORKER*/': script(texto('bibliotecas/pdfjs/pdf.worker.min.js')),
    '/*APP*/': script(codigo()),
  });
}

const [opcao, arquivo] = process.argv.slice(2);
const destino = path.join(RAIZ, 'index.html');
if (opcao === '--codigo') {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  fs.writeFileSync(arquivo, `{\n${codigo()}\n}\n`);
} else if (opcao === '--conferir') {
  if (fs.readFileSync(destino, 'utf8') !== pagina()) {
    console.error('index.html está desatualizado. Rode "npm run montar" e envie o arquivo junto.');
    process.exit(1);
  }
} else {
  fs.writeFileSync(destino, pagina());
}
