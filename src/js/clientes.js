// Clientes salvos: busca de repetidos e junção de cadastros.

const mesmo = (a, b) => simples(a) == simples(b);
function acharSalvo(c) {
  const d = limpo(c.doc);
  if (d) {
    const x = dados.clientes.find((x) => limpo(x.doc) == d);
    if (x) return x;
  }
  const l = dados.clientes.filter(
    (x) =>
      mesmo(x.nome, c.nome) && !(d && x.doc) && (!c.cid || !x.cid || mesmo(cidade(x.cid), cidade(c.cid))),
  );
  return l.length == 1 ? l[0] : l.find((x) => mesmo(x.cid, c.cid)) || null;
}
// Junta os dados novos ao cadastro que já existe; campo vazio não apaga o que estava salvo.
function salvarCliente(c) {
  c = pessoa({
    ...c,
    nome: c.nome.trim(),
    doc: docFormatado(c.doc),
    cid: cidade(c.cid),
    cep: cepFormatado(c.cep),
    tel: telFormatado(c.tel),
  });
  const x = acharSalvo(c);
  if (!x) {
    dados.clientes.unshift(c);
    return 'novo';
  }
  for (const k in c) if (c[k]) x[k] = c[k];
  dados.clientes.splice(dados.clientes.indexOf(x), 1);
  dados.clientes.unshift(x);
  return 'atualizado';
}
// Versões anteriores guardavam os clientes de casa de apoio em uma lista separada.
function juntarApoio() {
  if (!dados.apoio.length) return;
  for (const c of [...dados.apoio].reverse())
    if (c && c.nome) salvarCliente({ ...nova(), ...c, tipo: 'apoio' });
  dados.apoio = [];
  guardar();
}

// Junta outros cadastros aos atuais sem apagar nada. Quando os dois têm o mesmo campo, "vale" diz se fica o que chega.
function juntarCadastros(n, vale) {
  const txt = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, String(v ?? '')])),
    arr = (x) => (Array.isArray(x) ? x : []);
  const por = (x, y) => {
    for (const k in y) if (y[k] && (vale || !x[k])) x[k] = y[k];
  };
  const nc = (c) => simples(c.nome + '|' + cidade(c.cid)),
    docs = new Map(),
    nomes = new Map(),
    novos = [];
  const anotar = (c) => {
    if (limpo(c.doc)) docs.set(limpo(c.doc), c);
    const x = nomes.get(nc(c));
    if (!x || x.doc) nomes.set(nc(c), c);
  };
  dados.clientes.forEach(anotar);
  const apoio = arr(n.apoio)
    .map(txt)
    .map((c) => ({ ...c, tipo: 'apoio' }));
  for (const o of [...arr(n.clientes).map(txt), ...apoio]) {
    if (!o.nome) continue;
    const c = pessoa(o),
      m = nomes.get(nc(c)),
      x = docs.get(limpo(c.doc)) || (m && !(limpo(m.doc) && limpo(c.doc)) ? m : null);
    if (x) por(x, c);
    else {
      novos.push(c);
      anotar(c);
    }
  }
  dados.clientes.unshift(...novos);
  for (const o of arr(n.filiais).map(txt)) {
    const f = { filial: o.filial || o.cid || 'Filial', ...ficha(o) },
      x = dados.filiais.find((y) => mesmo(y.filial, f.filial));
    x ? por(x, f) : dados.filiais.push(f);
  }
  for (const t of arr(n.transp).map(String)) if (!dados.transp.some((x) => mesmo(x, t))) dados.transp.push(t);
  for (const b of arr(n.portador).map(txt))
    if (!dados.portador.some((x) => mesmo(x.nome, b.nome)))
      dados.portador.push({ nome: b.nome || '', qtd: 0 });
  for (const k in dados.rems)
    if (n.rems?.[k])
      por(
        dados.rems[k],
        Object.fromEntries(Object.keys(dados.rems[k]).map((c) => [c, txt(n.rems[k])[c] || ''])),
      );
  if (typeof n.entregadora == 'string' && n.entregadora && (vale || !dados.entregadora))
    $('entregadora').value = dados.entregadora = n.entregadora;
}
