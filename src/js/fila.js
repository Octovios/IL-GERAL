// Fila de etiquetas: criação, pendências e volumes de cada uma.

let lista = [],
  atual = 0,
  modo = 'etq';
// tipo: "envio" (transportadora ou Correios), "apoio" (casa de apoio) ou "retirada". Os dois últimos não têm DC-e nem remetente.
const nova = (o) => ({
  tipo: 'envio',
  tel: '',
  nome: '',
  doc: '',
  end: '',
  cep: '',
  cid: '',
  envio: '',
  rem: 'pf',
  vol: 1,
  faixa: '',
  ref: '',
  mascara: '',
  prot: '',
  filial: '',
  salvo: false,
  impressa: false,
  ...o,
});
// Cliente salvo: "tipo" é a forma de envio usada por último.
const pessoa = (c) => ({
  tipo: TIPOS.includes(c.tipo) ? c.tipo : 'envio',
  ...ficha(c),
  rem: c.rem || 'pf',
});
const vazia = (e) => !e.impressa && !['nome', 'doc', 'end', 'cep', 'cid', 'tel'].some((k) => e[k]);
function telFormatado(s) {
  let n = String(s || '').replace(/\D/g, '');
  if (n.length > 11 && n.startsWith('55')) n = n.slice(2);
  if ((n.length == 11 || n.length == 12) && n[0] == '0') n = n.slice(1);
  return n.length == 10 || n.length == 11
    ? `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}`
    : String(s || '').trim();
}
function situacao(e) {
  if (e.tipo != 'envio')
    return [
      '',
      e.tipo == 'apoio' && /^\(\d\d\) 9\d{3}-/.test(telFormatado(e.tel))
        ? 'Confira o telefone: se for celular, falta um 9 depois do DDD.'
        : '',
    ];
  if (!limpo(e.doc))
    return ['ruim', e.mascara ? `Cole o CPF completo. Na DC-e: ${e.mascara}` : 'Falta o CPF ou CNPJ.'];
  if (!docValido(e.doc)) return ['ruim', 'CPF ou CNPJ inválido. Confira os números.'];
  if (e.mascara && !combina(e.doc, e.mascara))
    return ['ruim', `Este CPF não é o da DC-e (${e.mascara}). Pode ser de outro cliente.`];
  if (e.salvo)
    return ['bom', e.filial ? `Dados da filial ${e.filial}.` : 'Cliente já cadastrado: CPF preenchido.'];
  return ['bom', e.mascara ? 'CPF válido e igual ao da DC-e.' : 'Número válido.'];
}
function volumes(e) {
  const n = inteiro(e.vol, 1),
    f = e.faixa.replace(/\s/g, '');
  if (!f) return Array.from({ length: n }, (_, i) => i + 1);
  const s = new Set();
  for (const p of f.split(/[,;]/)) {
    const m = p.match(/^(\d+)(?:[-a](\d+))?$/i);
    if (!m) return [];
    const a = +m[1],
      b = +(m[2] || m[1]);
    if (a < 1 || b > n || a > b) return [];
    for (let i = a; i <= b; i++) s.add(i);
  }
  return [...s].sort((a, b) => a - b);
}
const FAIXA = '"Só os volumes" não combina com a quantidade. Exemplo: 4-8.';
function pendencias(e) {
  if (e.tipo != 'envio') {
    const p = [];
    if (!e.nome.trim()) p.push('Falta: nome.');
    if (e.tipo == 'apoio') {
      if (!e.cid.trim()) p.push('Falta: cidade.');
      if (!/^\(/.test(telFormatado(e.tel))) p.push('Falta o telefone com DDD.');
    }
    if (!volumes(e).length) p.push(FAIXA);
    return p;
  }
  if (!(dados.rems[e.rem] || dados.rems.pf).nome.trim() && !vazia(e))
    return ['Falta cadastrar o remetente. Carregue a cópia em Ajustes.'];
  if (modo == 'comp') {
    if (vazia(e)) return [];
    const p = [],
      [c, t] = situacao(e);
    if (c == 'ruim') p.push(t);
    for (const [k, n] of [
      ['nome', 'nome'],
      ['end', 'endereço da entrega'],
      ['cid', 'cidade'],
    ])
      if (!e[k].trim()) p.push(`Falta: ${n}.`);
    return p;
  }
  const p = [],
    [c, t] = situacao(e),
    cep = e.cep.replace(/\D/g, '');
  if (c == 'ruim') p.push(t);
  for (const [k, n] of [
    ['nome', 'nome'],
    ['cid', 'cidade'],
    ['envio', 'envio (escolha a transportadora)'],
  ])
    if (!e[k].trim()) p.push(`Falta: ${n}.`);
  if (/^(SEDEX|PAC)\b/.test(simples(e.envio)) && (!cep || !e.end.trim()))
    p.push('Pelos Correios, preencha endereço e CEP.');
  if (e.cep.trim() && cep.length != 8) p.push('O CEP precisa ter 8 números.');
  if (!volumes(e).length) p.push(FAIXA);
  return p;
}
function incluir(novas) {
  lista = lista.filter((e) => !vazia(e));
  atual = lista.length;
  lista.push(...novas);
  const ant = lista.filter((e) => e.impressa);
  if (ant.length > 20) {
    lista.splice(lista.indexOf(ant[0]), 1);
    atual--;
  }
  abrir(atual);
}
const deFilial = (f) => nova({ ...ficha(f), tipo: 'envio', filial: f.filial, salvo: true });
const deCliente = (c, tipo) => nova({ ...pessoa(c), tipo: tipo || pessoa(c).tipo, salvo: true });
