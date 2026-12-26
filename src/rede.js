// ---------- cadastro compartilhado em uma pasta da rede ----------
// Cada computador grava só o próprio arquivo (etiquetas-pc-*.json), com todos os cadastros e a hora de cada mudança,
// e lê os arquivos dos outros. Vale sempre a mudança mais recente de cada item; assim ninguém grava por cima de ninguém.
const CREDE = CHAVE + '-rede',
  PREFIXO = 'etiquetas-pc-';
const temPasta = typeof showDirectoryPicker == 'function';
const novoId = () =>
  [...crypto.getRandomValues(new Uint8Array(9))].map((b) => b.toString(16).padStart(2, '0')).join('');
const campos = (o, l) => Object.fromEntries(l.map((k) => [k, String(o?.[k] ?? '')]));
const FORMA = {
  clientes: (c) => ({ tipo: pessoa(c).tipo, ...campos(c, CADASTRO) }),
  filiais: (f) => campos(f, ['filial', ...CADASTRO]),
  portador: (b) => campos(b, ['nome']),
};
const CREM = ['nome', 'doc', 'cep', 'end', 'bairro', 'cid'];
let pasta = null,
  situ = '',
  pcs = 0,
  lidos = new Map(),
  sombra = new Map(),
  apagados = new Set(),
  relogio = 0,
  vez = Promise.resolve(),
  falta = false;

function plano() {
  const p = new Map(),
    base = Date.now();
  for (const t in FORMA)
    D[t].forEach((x, i) => {
      if (!x.id) {
        x.id = novoId();
        x.o = base + i;
      }
      p.set(t + '/' + x.id, { v: FORMA[t](x), o: x.o || 0 });
    });
  for (const k in D.rems) p.set('geral/rem-' + k, { v: campos(D.rems[k], CREM) });
  p.set('geral/transp', { v: { l: D.transp.map(String) } });
  for (const k of ['empresa', 'entregadora']) p.set('geral/' + k, { v: { v: String(D[k] || '') } });
  return p;
}
const tirarSombra = () => {
  sombra = new Map([...plano()].map(([k, x]) => [k, JSON.stringify(x.v)]));
};
// Hora que nunca anda para trás, mesmo que o relógio de um dos computadores esteja errado.
const agora = () => (M.t = Math.max(Date.now(), (M.t || 0) + 1));
function anotarMudancas() {
  const p = plano();
  for (const [k, x] of p) {
    const s = JSON.stringify(x.v);
    if (sombra.get(k) !== s) {
      sombra.set(k, s);
      M.em[k] = agora();
      delete M.fora[k];
    }
  }
  // Só sai da lista o que alguém excluiu de propósito.
  for (const k of apagados)
    if (!p.has(k)) {
      M.fora[k] = agora();
      delete M.em[k];
      sombra.delete(k);
    }
  apagados.clear();
}
const marcarExcluido = (l, x) => {
  for (const t in FORMA) if (l === D[t] && x.id) apagados.add(t + '/' + x.id);
};
const salvarM = () => localStorage.setItem(CREDE, JSON.stringify(M));
function agendarRede() {
  if (!pasta) return;
  falta = true;
  estadoRede();
  clearTimeout(relogio);
  relogio = setTimeout(() => sincronizar(true), 300);
}

const conteudo = () => {
  const itens = {};
  for (const [k, x] of plano()) itens[k] = { ...x, em: M.em[k] || 1 };
  return JSON.stringify({ tipo: 'etiquetas-rede', pc: M.pc, itens, fora: M.fora });
};
async function gravar() {
  const f = await pasta.getFileHandle(PREFIXO + M.pc + '.json', { create: true }),
    w = await f.createWritable();
  try {
    await w.write(conteudo());
    await w.close();
  } catch (e) {
    try {
      await w.abort();
    } catch {}
    throw e;
  }
}
// Lê os arquivos que mudaram desde a última vez.
async function ler(tudo) {
  const r = [],
    marcas = [];
  let n = 0,
    meu = false;
  for await (const [nome, h] of pasta.entries()) {
    if (h.kind != 'file' || !nome.startsWith(PREFIXO) || !nome.endsWith('.json')) continue;
    n++;
    const eu = nome == PREFIXO + M?.pc + '.json';
    if (eu) meu = true;
    if (eu && !tudo) continue;
    const f = await h.getFile(),
      marca = f.lastModified + '/' + f.size;
    if (!tudo && lidos.get(nome) == marca) continue;
    // Arquivo pela metade (outro computador ainda gravando): tenta de novo na próxima leitura.
    try {
      const j = JSON.parse(await f.text());
      if (j.tipo == 'etiquetas-rede' && j.itens && typeof j.itens == 'object') {
        r.push(j);
        marcas.push([nome, marca]);
      }
    } catch {}
  }
  pcs = n + (meu ? 0 : 1);
  return { r, meu, lidas: () => marcas.forEach((m) => lidos.set(...m)) };
}
function mesclar(arqs) {
  if (!arqs.length) return false;
  const mapa = Object.fromEntries(Object.keys(FORMA).map((t) => [t, new Map(D[t].map((x) => [x.id, x]))]));
  let mudou = false;
  const hora = (x) => (Number.isFinite(+x) ? +x : 0);
  for (const a of arqs) {
    for (const [k, it] of Object.entries(a.itens)) {
      const i = k.indexOf('/'),
        t = k.slice(0, i),
        id = k.slice(i + 1),
        em = hora(it?.em),
        meu = Math.max(M.em[k] ?? -1, M.fora[k] ?? -1);
      if (!it?.v || em < meu) continue;
      let v;
      if (FORMA[t]) v = FORMA[t](it.v);
      else if (t != 'geral') continue;
      else if (id == 'transp') v = { l: Array.isArray(it.v.l) ? it.v.l.map(String) : [] };
      else if (id == 'rem-pf' || id == 'rem-pj') v = campos(it.v, CREM);
      else if (id == 'empresa' || id == 'entregadora') v = { v: String(it.v.v ?? '') };
      else continue;
      const s = JSON.stringify(v);
      if (em == meu && (k in M.fora || s <= (sombra.get(k) || ''))) continue;
      M.em[k] = em;
      delete M.fora[k];
      M.t = Math.max(M.t || 0, em);
      if (sombra.get(k) === s) continue;
      sombra.set(k, s);
      mudou = true;
      if (FORMA[t]) {
        let x = mapa[t].get(id);
        if (!x) mapa[t].set(id, (x = t == 'portador' ? { id, qtd: 0 } : { id }));
        Object.assign(x, v, { o: hora(it.o) });
      } else if (id == 'transp') D.transp.splice(0, D.transp.length, ...v.l);
      else if (id.startsWith('rem-')) Object.assign(D.rems[id.slice(4)], v);
      else D[id] = v.v;
    }
    for (const [k, h] of Object.entries(a.fora || {})) {
      const em = hora(h),
        i = k.indexOf('/'),
        t = k.slice(0, i);
      if (!FORMA[t] || em <= Math.max(M.em[k] ?? -1, M.fora[k] ?? -1)) continue;
      M.fora[k] = em;
      M.t = Math.max(M.t || 0, em);
      delete M.em[k];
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
      novo = (M.em['clientes/' + sai.id] || 0) > (M.em['clientes/' + fica.id] || 0);
    for (const k of ['tipo', ...CADASTRO]) if (sai[k] && (novo || !fica[k])) fica[k] = sai[k];
    docs.set(d, fica);
    mapa.clientes.delete(sai.id);
    apagados.add('clientes/' + sai.id);
  }
  const peso = (x) => M.em['clientes/' + x.id] || 0;
  D.clientes.splice(0, D.clientes.length, ...[...mapa.clientes.values()].sort((a, b) => peso(b) - peso(a)));
  for (const t of ['filiais', 'portador'])
    D[t].splice(0, D[t].length, ...[...mapa[t].values()].sort((a, b) => (a.o || 0) - (b.o || 0)));
  return true;
}
// Uma sincronização de cada vez: lê os outros, junta e grava se algo mudou aqui.
function sincronizar(grava) {
  return (vez = vez.then(async () => {
    if (!pasta) return;
    try {
      const { r, meu, lidas } = await ler();
      if (r.length) {
        anotarMudancas();
        if (!salvarLocal()) throw 0;
        let mudou;
        try {
          mudou = mesclar(r);
        } catch (e) {
          // Se a junção falhar no meio, volta ao que estava salvo; os arquivos serão lidos de novo.
          apagados.clear();
          carregar(localStorage.getItem(CHAVE));
          lerM();
          tirarSombra();
          throw e;
        }
        if (mudou) {
          const n = apagados.size;
          anotarMudancas();
          if (n) grava = true;
        }
        if (!salvarLocal()) throw 0;
        lidas();
        if (mudou) atualizarTela();
      }
      if (grava || falta || !meu) {
        falta = false;
        try {
          await gravar();
        } catch (e) {
          falta = true;
          throw e;
        }
      }
      situ = 'ok';
    } catch (e) {
      situ = e?.name == 'NotAllowedError' || e?.name == 'SecurityError' ? 'permissao' : 'fora';
    }
    estadoRede();
  }));
}
function salvarLocal() {
  try {
    salvarM();
    localStorage.setItem(CHAVE, JSON.stringify(D));
    return true;
  } catch {
    $('erro').textContent =
      'Este navegador não está deixando salvar os cadastros. Use "Salvar cópia" em Ajustes.';
    return false;
  }
}

// Outra pessoa mudou algo: atualiza a tela, menos a parte em que alguém está digitando.
function atualizarTela() {
  const f = document.activeElement,
    em = (i) => $(i).contains(f) && f.matches('input,textarea,select');
  for (const [i, k] of [
    ['entregadora', 'entregadora'],
    ['p_empresa', 'empresa'],
  ])
    if (f != $(i)) $(i).value = D[k];
  if (!$('clientes_aba').hidden) telaClientes();
  else if (!$('ajustes_aba').hidden) {
    if (!em('ajustes_aba')) ajustes();
  } else if (!$('portador_aba').hidden) {
    if (!em('linhas')) linhasPortador();
  } else desenhar();
  $('inicio').hidden = temRemetente();
}
function estadoRede() {
  const t = !M
    ? ''
    : situ == 'ok'
      ? falta
        ? 'Gravando na pasta da rede…'
        : `Cadastro compartilhado: ${pcs} ${pcs == 1 ? 'computador' : 'computadores'}`
      : situ == 'permissao'
        ? 'Pasta da rede desconectada'
        : situ == 'fora'
          ? 'Sem acesso à pasta da rede. O que você salvar vai depois.'
          : 'Abrindo a pasta da rede…';
  if ($('sinc').textContent != t) $('sinc').textContent = t;
  $('sinc').hidden = !M;
  $('sinc').classList.toggle('ok', situ == 'ok' && !falta);
  $('religar').hidden = !M || situ != 'permissao';
  $('r_estado').textContent = !temPasta
    ? 'Este navegador não permite usar pastas. Abra o sistema no Chrome ou no Edge.'
    : M
      ? `${t}.`.replace('..', '.')
      : 'Este computador ainda usa só os próprios cadastros.';
  $('r_escolher').hidden = !temPasta;
  $('r_escolher').textContent = M ? 'Trocar de pasta' : 'Escolher pasta da rede';
  $('r_parar').hidden = !M;
  $('iniciopasta').hidden = !temPasta || !!M;
}
// O navegador guarda a pasta escolhida para a próxima vez.
const caixa = (modo, fn) =>
  new Promise((ok, erro) => {
    const q = indexedDB.open('etiquetas-il', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('k');
    q.onerror = () => erro(q.error);
    q.onsuccess = () => {
      const b = q.result;
      let r;
      try {
        const t = b.transaction('k', modo);
        r = fn(t.objectStore('k'));
        t.oncomplete = () => {
          b.close();
          ok(r.result);
        };
        t.onerror = t.onabort = () => {
          b.close();
          erro(t.error);
        };
      } catch (e) {
        b.close();
        erro(e);
      }
    };
  });
async function escolherPasta() {
  let p;
  try {
    p = await showDirectoryPicker({ id: 'etiquetas', mode: 'readwrite' });
  } catch (e) {
    if (e.name != 'AbortError')
      $('erro').textContent =
        'Não foi possível abrir essa pasta. Escolha uma pasta comum da rede, em que você possa gravar arquivos.';
    return;
  }
  await vez;
  const era = pasta;
  pasta = p;
  lidos.clear();
  try {
    const { r, meu } = await ler(true);
    if (M && meu) {
      anotarMudancas();
      mesclar(r);
    } else {
      const antigo = JSON.parse(JSON.stringify(D)),
        novo = { pc: M?.pc || novoId(), em: {}, fora: {}, t: 0 };
      M = novo;
      apagados.clear();
      sombra = new Map();
      if (r.length) {
        for (const t in FORMA) D[t].splice(0);
        mesclar(r);
        juntarCadastros(antigo, false);
        for (const b of D.portador) b.qtd = antigo.portador.find((x) => mesmo(x.nome, b.nome))?.qtd || 0;
      } else for (const t in FORMA) for (const x of D[t]) delete x.id;
    }
    anotarMudancas();
    await gravar();
  } catch {
    pasta = era;
    $('erro').textContent =
      'Não consegui gravar nessa pasta. Confira se ela está acessível e se você tem permissão para criar arquivos nela.';
    if (!era && M && !localStorage.getItem(CREDE)) M = null;
    estadoRede();
    return;
  }
  falta = false;
  situ = 'ok';
  salvarLocal();
  caixa('readwrite', (s) => s.put(p, 'pasta')).catch(() => {});
  $('erro').textContent = '';
  pcs = Math.max(pcs, 1);
  estadoRede();
  estadoCopia();
  atualizarTela();
  avisar(`Cadastro compartilhado ligado: ${D.clientes.length} clientes.`);
}
async function religar() {
  if (!pasta) {
    escolherPasta();
    return;
  }
  try {
    if ((await pasta.requestPermission({ mode: 'readwrite' })) != 'granted') return;
  } catch {
    escolherPasta();
    return;
  }
  situ = '';
  estadoRede();
  sincronizar(true);
}
$('r_escolher').onclick = $('iniciopasta').onclick = escolherPasta;
$('religarbt').onclick = religar;
$('r_parar').onclick = async () => {
  if (
    !(await perguntar({
      titulo: 'Parar de compartilhar?',
      texto:
        'Este computador fica com uma cópia dos cadastros, mas as mudanças não vão mais para os outros. Os arquivos da pasta não são apagados.',
      sim: 'Parar',
      nao: 'Cancelar',
    }))
  )
    return;
  await vez;
  clearTimeout(relogio);
  pasta = null;
  M = null;
  situ = '';
  try {
    localStorage.removeItem(CREDE);
  } catch {}
  caixa('readwrite', (s) => s.delete('pasta')).catch(() => {});
  estadoRede();
};
async function iniciarRede() {
  if (M) {
    tirarSombra();
    try {
      pasta = (await caixa('readonly', (s) => s.get('pasta'))) || null;
    } catch {}
    situ = pasta ? '' : 'permissao';
    if (pasta)
      try {
        if ((await pasta.queryPermission({ mode: 'readwrite' })) != 'granted') situ = 'permissao';
      } catch {
        situ = 'permissao';
      }
    if (situ != 'permissao') sincronizar(true);
  }
  estadoRede();
}
setInterval(() => {
  if (pasta && situ != 'permissao' && !document.hidden) sincronizar();
}, 4000);
addEventListener('visibilitychange', () => {
  if (pasta && situ != 'permissao') sincronizar();
});
