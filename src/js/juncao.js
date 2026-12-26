// Junção dos cadastros de vários computadores: o que mudou aqui, o que chegou e qual vale.

// Cada computador grava só o próprio arquivo (etiquetas-pc-*.json), com todos os cadastros e a hora de cada mudança,
// e lê os arquivos dos outros. Vale sempre a mudança mais recente de cada item; assim ninguém grava por cima de ninguém.
const CHAVE_REDE = CHAVE + '-rede',
  PREFIXO = 'etiquetas-pc-';
const temPasta = typeof showDirectoryPicker == 'function';
const novoId = () =>
  [...crypto.getRandomValues(new Uint8Array(9))].map((b) => b.toString(16).padStart(2, '0')).join('');
const campos = (o, l) => Object.fromEntries(l.map((k) => [k, String(o?.[k] ?? '')]));
const FORMATO_ITEM = {
  clientes: (c) => ({ tipo: pessoa(c).tipo, ...campos(c, CAMPOS_CADASTRO) }),
  filiais: (f) => campos(f, ['filial', ...CAMPOS_CADASTRO]),
  portador: (b) => campos(b, ['nome']),
};
const CAMPOS_REMETENTE = ['nome', 'doc', 'cep', 'end', 'bairro', 'cid'];
let pasta = null,
  situacaoRede = '',
  totalComputadores = 0,
  arquivosLidos = new Map(),
  sombra = new Map(),
  apagados = new Set(),
  esperaGravacao = 0,
  filaSincronizacao = Promise.resolve(),
  faltaGravar = false;

function plano() {
  const p = new Map(),
    base = Date.now();
  for (const t in FORMATO_ITEM)
    dados[t].forEach((x, i) => {
      if (!x.id) {
        x.id = novoId();
        x.o = base + i;
      }
      p.set(t + '/' + x.id, { v: FORMATO_ITEM[t](x), o: x.o || 0 });
    });
  for (const k in dados.rems) p.set('geral/rem-' + k, { v: campos(dados.rems[k], CAMPOS_REMETENTE) });
  p.set('geral/transp', { v: { l: dados.transp.map(String) } });
  for (const k of ['empresa', 'entregadora']) p.set('geral/' + k, { v: { v: String(dados[k] || '') } });
  return p;
}
const tirarSombra = () => {
  sombra = new Map([...plano()].map(([k, x]) => [k, JSON.stringify(x.v)]));
};
// Hora que nunca anda para trás, mesmo que o relógio de um dos computadores esteja errado.
const proximaHora = () => (controle.t = Math.max(Date.now(), (controle.t || 0) + 1));
function anotarMudancas() {
  const p = plano();
  for (const [k, x] of p) {
    const s = JSON.stringify(x.v);
    if (sombra.get(k) !== s) {
      sombra.set(k, s);
      controle.em[k] = proximaHora();
      delete controle.fora[k];
    }
  }
  // Só sai da lista o que alguém excluiu de propósito.
  for (const k of apagados)
    if (!p.has(k)) {
      controle.fora[k] = proximaHora();
      delete controle.em[k];
      sombra.delete(k);
    }
  apagados.clear();
}
const marcarExcluido = (l, x) => {
  for (const t in FORMATO_ITEM) if (l === dados[t] && x.id) apagados.add(t + '/' + x.id);
};
const salvarControle = () => localStorage.setItem(CHAVE_REDE, JSON.stringify(controle));

function mesclar(arqs) {
  if (!arqs.length) return false;
  const mapa = Object.fromEntries(
    Object.keys(FORMATO_ITEM).map((t) => [t, new Map(dados[t].map((x) => [x.id, x]))]),
  );
  let mudou = false;
  const hora = (x) => (Number.isFinite(+x) ? +x : 0);
  for (const a of arqs) {
    for (const [k, it] of Object.entries(a.itens)) {
      const i = k.indexOf('/'),
        t = k.slice(0, i),
        id = k.slice(i + 1),
        em = hora(it?.em),
        meu = Math.max(controle.em[k] ?? -1, controle.fora[k] ?? -1);
      if (!it?.v || em < meu) continue;
      let v;
      if (FORMATO_ITEM[t]) v = FORMATO_ITEM[t](it.v);
      else if (t != 'geral') continue;
      else if (id == 'transp') v = { l: Array.isArray(it.v.l) ? it.v.l.map(String) : [] };
      else if (id == 'rem-pf' || id == 'rem-pj') v = campos(it.v, CAMPOS_REMETENTE);
      else if (id == 'empresa' || id == 'entregadora') v = { v: String(it.v.v ?? '') };
      else continue;
      const s = JSON.stringify(v);
      if (em == meu && (k in controle.fora || s <= (sombra.get(k) || ''))) continue;
      controle.em[k] = em;
      delete controle.fora[k];
      controle.t = Math.max(controle.t || 0, em);
      if (sombra.get(k) === s) continue;
      sombra.set(k, s);
      mudou = true;
      if (FORMATO_ITEM[t]) {
        let x = mapa[t].get(id);
        if (!x) mapa[t].set(id, (x = t == 'portador' ? { id, qtd: 0 } : { id }));
        Object.assign(x, v, { o: hora(it.o) });
      } else if (id == 'transp') dados.transp.splice(0, dados.transp.length, ...v.l);
      else if (id.startsWith('rem-')) Object.assign(dados.rems[id.slice(4)], v);
      else dados[id] = v.v;
    }
    for (const [k, h] of Object.entries(a.fora || {})) {
      const em = hora(h),
        i = k.indexOf('/'),
        t = k.slice(0, i);
      if (!FORMATO_ITEM[t] || em <= Math.max(controle.em[k] ?? -1, controle.fora[k] ?? -1)) continue;
      controle.fora[k] = em;
      controle.t = Math.max(controle.t || 0, em);
      delete controle.em[k];
      sombra.delete(k);
      if (mapa[t].delete(k.slice(i + 1))) mudou = true;
    }
  }
  if (!mudou) return false;
  // O mesmo CPF cadastrado em dois computadores vira um cadastro só.
  const docs = new Map();
  for (const x of [...mapa.clientes.values()]) {
    const d = limpo(x.doc);
    if (!d) continue;
    const y = docs.get(d);
    if (!y) {
      docs.set(d, x);
      continue;
    }
    const [fica, sai] = x.id < y.id ? [x, y] : [y, x],
      novo = (controle.em['clientes/' + sai.id] || 0) > (controle.em['clientes/' + fica.id] || 0);
    for (const k of ['tipo', ...CAMPOS_CADASTRO]) if (sai[k] && (novo || !fica[k])) fica[k] = sai[k];
    docs.set(d, fica);
    mapa.clientes.delete(sai.id);
    apagados.add('clientes/' + sai.id);
  }
  const peso = (x) => controle.em['clientes/' + x.id] || 0;
  dados.clientes.splice(
    0,
    dados.clientes.length,
    ...[...mapa.clientes.values()].sort((a, b) => peso(b) - peso(a)),
  );
  for (const t of ['filiais', 'portador'])
    dados[t].splice(0, dados[t].length, ...[...mapa[t].values()].sort((a, b) => (a.o || 0) - (b.o || 0)));
  return true;
}
