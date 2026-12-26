// Importação da lista "Destinatários" copiada do site da DC-e.

// Lê o texto copiado da tela "Destinatários" do site. Só entra quem tem CPF/CNPJ seguido de CEP e cidade.
function lerDestinatarios(texto) {
  const icone =
    /^(search|phone|call|smartphone|mail|email|edit|delete|close|add|home|place|person|group|editar|excluir|brasil|\w+_\w+)$/i;
  const t = texto.replace(/\r/g, '').replace(/[\u00a0\t]+/g, ' '),
    ms = [...t.matchAll(/\b(?:CPF|CNPJ)\s*:\s*([\dA-Z./*-]+)/g)],
    bons = [],
    ruins = [];
  ms.forEach((m, i) => {
    const linhas = (s) =>
      s
        .split('\n')
        .map((x) => x.trim())
        .filter((x) => x && !icone.test(x));
    const nome = (
      linhas(t.slice(i ? ms[i - 1].index + ms[i - 1][0].length : 0, m.index)).pop() || ''
    ).replace(/\s+/g, ' ');
    const b = t
      .slice(m.index + m[0].length, ms[i + 1]?.index)
      .match(/CEP\s*:?\s*(\d{5}-?\d{3})([\s\S]*?)\/\s*([A-Z]{2})[ ]*(?:\n|$)/);
    if (!b) return;
    const resto = t.slice(m.index + m[0].length + b.index + b[0].length, ms[i + 1]?.index),
      tel = (resto.match(/\(\d{2}\)\s*\d{4,5}-?\d{4}/) || [''])[0];
    if (!nome || !docValido(m[1])) {
      ruins.push(nome || m[1]);
      return;
    }
    const l = linhas(b[2]);
    let c = l.pop() || '';
    while (!/ - /.test(c) && l.length) c = l.pop() + ' ' + c;
    const k = c.lastIndexOf(' - '),
      bairro = k < 0 ? '' : c.slice(0, k).trim(),
      cidade = c.slice(k < 0 ? 0 : k + 3).trim();
    const rua = l
      .join(', ')
      .replace(/,\s*,/g, ',')
      .replace(/\bsem n[úu]mero\b/i, 'S/N')
      .replace(/\s+/g, ' ');
    bons.push(
      ficha({
        nome,
        doc: docFormatado(m[1]),
        cep: cepFormatado(b[1]),
        end: rua + (bairro ? ' - ' + bairro : ''),
        cid: `${cidade} - ${b[3]}`,
        rem: 'pf',
        tel: telFormatado(tel),
      }),
    );
  });
  return { bons, ruins };
}
function importar(texto) {
  const { bons, ruins } = lerDestinatarios(texto),
    porDoc = new Map(dados.clientes.filter((c) => c.doc).map((c) => [limpo(c.doc), c])),
    semDoc = new Map(
      dados.clientes.filter((c) => !c.doc).map((c) => [simples(c.nome + '|' + cidade(c.cid)), c]),
    );
  const fixos = new Set([...dados.filiais, ...Object.values(dados.rems)].map((x) => limpo(x.doc))),
    novos = new Map();
  let ja = 0,
    rep = 0,
    fil = 0,
    tels = 0;
  for (const c of bons) {
    const d = limpo(c.doc);
    if (fixos.has(d)) fil++;
    else if (porDoc.has(d)) {
      ja++;
      const x = porDoc.get(d);
      if (!x.tel && c.tel) {
        x.tel = c.tel;
        tels++;
      }
    } else if (novos.has(d)) {
      rep++;
      const x = novos.get(d),
        y = c.end.length > x.end.length ? c : x;
      y.tel = y.tel || x.tel || c.tel;
      novos.set(d, y);
    } else if (semDoc.has(simples(c.nome + '|' + cidade(c.cid)))) {
      // Já estava salvo sem CPF (casa de apoio ou retirada): completa o que falta.
      const x = semDoc.get(simples(c.nome + '|' + cidade(c.cid)));
      ja++;
      for (const k of CAMPOS_CADASTRO) if (!x[k] && c[k]) x[k] = c[k];
      porDoc.set(d, x);
    } else novos.set(d, c);
  }
  dados.clientes.push(...[...novos.values()].map(pessoa));
  guardar();
  telaClientes();
  const r = [];
  if (!bons.length && !ruins.length)
    r.push('Não encontrei destinatários nesse texto. Copie a tela Destinatários do site da DC-e.');
  else {
    r.push(`Clientes novos: ${novos.size}.`);
    if (ja) r.push(`Já estavam salvos: ${ja}.` + (tels ? ` Telefones acrescentados: ${tels}.` : ''));
    if (rep) r.push(`Cadastros repetidos no site: ${rep}. Ficou o endereço mais completo.`);
    if (fil) r.push(`Já são filiais ou remetentes: ${fil}.`);
    if (ruins.length) r.push(`Não importados, com CPF ou CNPJ inválido: ${ruins.join(', ')}.`);
    $('c_cola').value = '';
  }
  $('c_res').textContent = r.join('\n');
}
$('c_importar').onclick = () => importar($('c_cola').value);
// Ao colar, importa direto, sem desenhar milhares de linhas no quadro.
$('c_cola').addEventListener('paste', (e) => {
  const t = e.clipboardData?.getData('text/plain');
  if (t) {
    e.preventDefault();
    importar(t);
  }
});
