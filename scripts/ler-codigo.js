// Lê um arquivo de src/js. Se ele já foi convertido para TypeScript, devolve o JavaScript equivalente.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const PASTA = path.join(__dirname, '..', 'src', 'js');
const OPCOES = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None, alwaysStrict: false };

function lerCodigo(nome) {
  const arquivo = path.join(PASTA, `${nome}.ts`);
  if (!fs.existsSync(arquivo)) return fs.readFileSync(path.join(PASTA, `${nome}.js`), 'utf8');
  return ts.transpileModule(fs.readFileSync(arquivo, 'utf8'), { compilerOptions: OPCOES }).outputText;
}

module.exports = { lerCodigo };
