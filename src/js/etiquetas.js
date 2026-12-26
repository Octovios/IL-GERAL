// Desenho das etiquetas de 100×150 mm.

// min: até quanto a letra desta linha pode diminuir antes de o texto quebrar.
function linha(rot, val, min = 0.5) {
  const p = el('p', null, 'cp um');
  p.dataset.min = min;
  p.append(el('u', rot + ':'), el('span', val));
  return p;
}
function folhaSimples(e, v) {
  const f = el('article', null, 'folha'),
    t = el('div', null, 'txt simp'),
    n = inteiro(e.vol, 1);
  const um = (s) => {
    const p = el('p', null, 'um');
    p.dataset.min = 0.5;
    p.append(el('span', s));
    return p;
  };
  t.append(logo(), um(dados.empresa), el('p', 'Cliente: ' + e.nome));
  if (e.tipo == 'apoio') {
    const tel = um(telFormatado(e.tel));
    tel.classList.add('tel');
    t.append(um('Cidade: ' + cidade(e.cid)), tel, el('p', 'Envio: casa de apoio'));
  } else t.append(um('Envio: retirada'));
  if (n > 1) t.append(el('p', `VOL ${v}/${n}`, 'vol'));
  f.append(t);
  return f;
}
function folha(e, v) {
  if (e.tipo != 'envio') return folhaSimples(e, v);
  const f = el('article', null, 'folha'),
    t = el('div', null, 'txt'),
    r = dados.rems[e.rem] || dados.rems.pf,
    cab = el('div', null, 'rem'),
    n = inteiro(e.vol, 1);
  cab.append(
    el('h3', 'Remetente:'),
    linha('Nome', r.nome),
    linha(rotulo(r.doc), docFormatado(r.doc)),
    linha('CEP', r.cep),
    linha('End.', r.end),
    linha('Bairro', r.bairro),
    linha('Cidade', cidade(r.cid)),
  );
  t.append(
    cab,
    el('h3', 'Destinatário:'),
    linha('Nome', e.nome, 0.72),
    linha(rotulo(e.doc), docFormatado(e.doc) || e.mascara),
  );
  if (e.end.trim()) t.append(linha('End.', e.end, 0.8));
  if (e.cep.trim()) t.append(linha('CEP', cepFormatado(e.cep)));
  t.append(linha('Cidade', cidade(e.cid)), linha('Envio', e.envio));
  if (n > 1) t.append(el('p', `VOL ${v}/${n}`, 'vol'));
  f.append(logo(), t);
  return f;
}
// Ajusta a letra para cada campo caber em uma linha e tudo caber na folha. Precisa estar visível na tela.
function ajustar(f) {
  const t = f.querySelector('.txt,.cc'),
    passa = (p) => {
      const s = p.lastChild;
      return s.scrollWidth > s.clientWidth;
    };
  let k = 1;
  const por = (v) => f.style.setProperty('--k', (k = v));
  const ls = [...t.querySelectorAll('.um')],
    iguais = ls.filter((p) => !p.closest('.rem') && p.dataset.min != '0.8');
  while (k > 0.82 && iguais.some(passa)) por(k - 0.02);
  for (const p of ls) {
    let s = 1;
    while (passa(p) && s > +p.dataset.min) p.style.fontSize = (s -= 0.02) + 'em';
    if (passa(p)) {
      p.classList.remove('um');
      p.style.fontSize = Math.max(0.85, +p.dataset.min) + 'em';
    }
  }
  while (
    (t.scrollHeight > t.clientHeight ||
      (t.matches('.cc') && [...t.children].some((c) => c.scrollHeight > c.clientHeight + 2))) &&
    k > 0.45
  )
    por(k - 0.02);
}

function folhasPortador() {
  const m = [];
  for (const b of dados.portador) {
    const n = inteiro(b.qtd, 0);
    for (let i = 1; i <= n; i++) {
      const d = el('div', null, 'meia');
      const nb = el('b', 'Filial ' + b.nome);
      nb.style.fontSize = Math.min(8, 150 / (b.nome.length + 7)) + 'cqw';
      d.append(logo(), nb, el('span', dados.empresa), el('i', `VOL ${i}/${n}`));
      m.push(d);
    }
  }
  const fs = [];
  for (let i = 0; i < m.length; i += 2) {
    const f = el('article', null, 'folha');
    f.append(...m.slice(i, i + 2));
    fs.push(f);
  }
  return { fs, total: m.length };
}
