// Formatação e validação de textos, CPF, CNPJ e CEP.

const simples = (s: unknown): string =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
// Nome da cidade sempre por extenso, com "- UF" preso à última palavra.
const cidade = (s: unknown): string =>
  String(s || '')
    .trim()
    .replace(/^VIT[\w.]*\s+(?:DA\s+|D[A.]?\s+)?CONQ[\w.]*/i, 'Vitória da Conquista')
    .replace(/\s*-\s*([A-Za-z]{2})\.?$/, ' - $1');
const inteiro = (v: string | number, min: number): number =>
  Math.max(min, Math.min(999, parseInt(String(v), 10) || min));
// Só os campos do cadastro, sempre como texto.
const ficha = (e: Partial<Ficha>): Ficha =>
  Object.fromEntries(CAMPOS_CADASTRO.map((k) => [k, e[k as keyof Ficha] || ''])) as unknown as Ficha;

const limpo = (s: unknown): string =>
  String(s || '')
    .toUpperCase()
    .replace(/[^0-9A-Z*]/g, '');
const digito = (s: string, pesos: number[]): number => {
  const r = pesos.reduce((t, p, i) => t + p * (s.charCodeAt(i) - 48), 0) % 11;
  return r < 2 ? 0 : 11 - r;
};
function docValido(doc: unknown): boolean {
  const s = limpo(doc);
  if (/^(.)\1+$/.test(s)) return false;
  if (/^\d{11}$/.test(s))
    return (
      digito(s, [10, 9, 8, 7, 6, 5, 4, 3, 2]) == +s[9] &&
      digito(s, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) == +s[10]
    );
  const p = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return /^[0-9A-Z]{12}\d\d$/.test(s) && digito(s, p) == +s[12] && digito(s, [6, ...p]) == +s[13];
}
function docFormatado(s: unknown): string {
  const n = limpo(s);
  if (/^\d{11}$/.test(n)) return n.replace(/(...)(...)(...)(..)/, '$1.$2.$3-$4');
  if (/^[0-9A-Z]{12}\d\d$/.test(n)) return n.replace(/(..)(...)(...)(....)(..)/, '$1.$2.$3/$4-$5');
  return String(s || '').trim();
}
// Compara um documento com a versão oculta da DC-e, como 529.***.***-25.
const combina = (doc: unknown, mascara: unknown): boolean => {
  const a = limpo(doc),
    b = limpo(mascara);
  return !!b && a.length == b.length && [...b].every((c, i) => c == '*' || c == a[i]);
};
const rotulo = (d: unknown): 'CPF' | 'CNPJ' => (limpo(d).length == 14 ? 'CNPJ' : 'CPF');
const cepFormatado = (s: unknown): string => {
  const n = String(s || '').replace(/\D/g, '');
  return n.length == 8 ? n.slice(0, 5) + '-' + n.slice(5) : String(s || '').trim();
};
