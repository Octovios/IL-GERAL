// Desenho do comprovante de entrega.

function comprovante(e, via) {
  const a4 = dados.formato != 'et',
    f = el('article', null, 'comp ' + (a4 ? 'a4' : 'et')),
    c = el('div', null, 'cc'),
    r = dados.rems[e.rem] || dados.rems.pf,
    d = new Date(),
    n = inteiro(e.vol, 1);
  const campo = (rot, val) => {
    const p = el('p', null, 'campo');
    p.append(el('b', rot + ':'), val ? el('span', val) : el('i'));
    return p;
  };
  const cx = (s) => {
    const x = el('span');
    x.append(el('span', null, 'cx'), s);
    return x;
  };
  const topo = el('div', null, 'topo'),
    tt = el('div');
  tt.append(
    el('h3', 'Comprovante de entrega'),
    el(
      'p',
      (vazia(e) ? 'Emitido em ____/____/______' : `Emitido em ${d.toLocaleDateString('pt-BR')}`) +
        (a4 ? ` · ${via}` : ''),
    ),
  );
  if (e.ref.trim()) tt.append(el('p', 'Pedido ou nota: ' + e.ref));
  if (e.prot) tt.append(el('p', 'Protocolo da DC-e: ' + e.prot));
  topo.append(tt, logo());
  const parte = (t, o) => {
    const x = el('div');
    x.append(el('h4', t));
    if (!o.nome.trim()) {
      x.append(campo('Nome'), campo('CPF ou CNPJ'), campo('Endereço'), campo('Cidade'));
      return x;
    }
    x.append(el('p', o.nome, 'n'), el('p', `${rotulo(o.doc)}: ${docFormatado(o.doc) || o.mascara || ''}`));
    if (o.end.trim()) x.append(el('p', o.end));
    else x.append(campo('Endereço'));
    x.append(
      el('p', [o.cep.trim() && 'CEP ' + cepFormatado(o.cep), cidade(o.cid)].filter(Boolean).join(' · ')),
    );
    return x;
  };
  const partes = el('div', null, 'partes');
  partes.append(
    parte('Remetente', { ...r, end: [r.end, r.bairro].filter(Boolean).join(' - ') }),
    parte('Destinatário', e),
  );
  const g = el('div', null, 'par');
  g.append(campo('Volumes', vazia(e) ? '' : String(n)));
  if (dados.entregadora.trim()) g.append(campo('Empresa de entregas', dados.entregadora.trim()));
  const q = el('div', null, 'receb');
  q.append(
    el('h4', 'Recebimento'),
    el(
      'p',
      `Declaro que recebi ${vazia(e) || n > 1 ? 'os volumes indicados' : 'o volume indicado'} acima, com embalagem fechada e sem avaria aparente, salvo o que estiver anotado neste comprovante.`,
    ),
  );
  q.append(campo('Nome legível'));
  const doc = el('p', null, 'campo');
  doc.append(el('b', 'Documento (obrigatório):'), cx('RG'), cx('CPF'));
  if (a4) {
    doc.append(el('span', 'Nº'), el('i'));
    q.append(doc);
  } else q.append(doc, campo('Nº do documento'));
  const fim = el('div', null, 'assin');
  fim.append(el('p', 'Data'), el('p', 'Assinatura de quem recebeu'));
  q.append(fim);
  c.append(topo, partes, g, q);
  f.append(c);
  return f;
}
