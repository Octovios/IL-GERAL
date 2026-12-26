// Formatação e validação de textos, CPF, CNPJ e CEP.

const simples = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
// Nome da cidade sempre por extenso, com "- UF" preso à última palavra.
const cidade = (s) =>
  String(s || '')
    .trim()
    .replace(/^VIT[\w.]*\s+(?:DA\s+|D[A.]?\s+)?CONQ[\w.]*/i, 'Vitória da Conquista')
    .replace(/\s*-\s*([A-Za-z]{2})\.?$/, ' - $1');
const inteiro = (v, min) => Math.max(min, Math.min(999, parseInt(v, 10) || min));
const ficha = (e) => Object.fromEntries(CAMPOS_CADASTRO.map((k) => [k, e[k] || '']));

const limpo = (s) =>
  String(s || '')
    .toUpperCase()
    .replace(/[^0-9A-Z*]/g, '');
const digito = (s, pesos) => {
  const r = pesos.reduce((t, p, i) => t + p * (s.charCodeAt(i) - 48), 0) % 11;
  return r < 2 ? 0 : 11 - r;
};
function docValido(s) {
  s = limpo(s);
  if (/^(.)\1+$/.test(s)) return false;
  if (/^\d{11}$/.test(s))
    return (
      digito(s, [10, 9, 8, 7, 6, 5, 4, 3, 2]) == s[9] && digito(s, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) == s[10]
    );
  const p = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return /^[0-9A-Z]{12}\d\d$/.test(s) && digito(s, p) == s[12] && digito(s, [6, ...p]) == s[13];
}
function docFormatado(s) {
  const n = limpo(s);
  if (/^\d{11}$/.test(n)) return n.replace(/(...)(...)(...)(..)/, '$1.$2.$3-$4');
  if (/^[0-9A-Z]{12}\d\d$/.test(n)) return n.replace(/(..)(...)(...)(....)(..)/, '$1.$2.$3/$4-$5');
  return String(s || '').trim();
}
const combina = (doc, mascara) => {
  const a = limpo(doc),
    b = limpo(mascara);
  return !!b && a.length == b.length && [...b].every((c, i) => c == '*' || c == a[i]);
};
const rotulo = (d) => (limpo(d).length == 14 ? 'CNPJ' : 'CPF');
const cepFormatado = (s) => {
  const n = String(s || '').replace(/\D/g, '');
  return n.length == 8 ? n.slice(0, 5) + '-' + n.slice(5) : String(s || '').trim();
};
