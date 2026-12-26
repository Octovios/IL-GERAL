// Leitura do PDF da DC-e e preenchimento a partir do cadastro.

function extrair(texto) {
  const t = texto.replace(/\s+/g, ' ');
  const entre = (s, a, b) => {
    const i = s.indexOf(a);
    if (i < 0) return '';
    const r = s.slice(i + a.length),
      j = b ? r.indexOf(b) : -1;
    return (j < 0 ? r : r.slice(0, j)).trim().replace(/\s*\.$/, '');
  };
  const r = entre(t, 'IDENTIFICAÇÃO DO REMETENTE', 'IDENTIFICAÇÃO DO DESTINATÁRIO');
  const d = entre(t, 'IDENTIFICAÇÃO DO DESTINATÁRIO', 'IDENTIFICAÇÃO DOS CORREIOS');
  const doc = entre(d, 'IDOUTROS DEST.', 'NOME DESTINATÁRIO').replace(/\s/g, ''),
    nome = entre(d, 'NOME DESTINATÁRIO', 'CIDADE-UF DESTINATÁRIO');
  const cid = cidade(entre(d, 'CIDADE-UF DESTINATÁRIO', 'ENDEREÇO DESTINATÁRIO'));
  const bruto = entre(d, 'ENDEREÇO DESTINATÁRIO');
  if (!nome || !bruto) return null;
  // O PDF pode quebrar a linha no meio do CEP, por isso os espaços são aceitos.
  const RE = /[\s,-]*\bCEP\s*:?\s*((?:\d[\s.-]*){8})/i;
  const cep = (bruto.match(RE) || [])[1] || '';
  const end = bruto
    .replace(RE, '')
    .replace(/[\s,.-]+$/, '')
    .replace(/\bS\s*\/\s*N\b/gi, 'S/N')
    .replace(/,\s*([^,]+)$/, (m, b) => (/^(\d|S\/N)/i.test(b) ? m : ' - ' + b));
  const prot = (t.match(/PROTOCOLO DE AUTORIZAÇÃO\D*(\d{10,})/) || [])[1] || '';
  const remDoc = entre(r, 'IDOUTROS REMETENTE', 'NOME REMETENTE').replace(/\s/g, '');
  const rem = Object.keys(dados.rems).find((k) => combina(dados.rems[k].doc, remDoc)) || 'pf';
  const oculto = doc.includes('*');
  return {
    nome,
    end,
    cep: cepFormatado(cep),
    cid,
    rem,
    doc: oculto ? '' : docFormatado(doc),
    mascara: oculto ? doc : '',
    prot,
  };
}
// Completa com o cadastro quando os dígitos visíveis e o nome (ou o primeiro e o último nome) batem.
function completar(e) {
  const alvo = e.mascara || e.doc,
    p = (s) =>
      simples(s)
        .split(' ')
        .filter((x, i, a) => !i || i == a.length - 1)
        .join(' ');
  const acha = (l) => {
    let a = l.filter((c) => combina(c.doc, alvo) && p(c.nome) == p(e.nome));
    const x = a.filter((c) => simples(c.nome) == simples(e.nome));
    if (x.length) a = x;
    return a.length == 1 ? a[0] : null;
  };
  const f = acha(dados.filiais);
  if (f) return { ...deFilial(f), mascara: e.mascara, prot: e.prot };
  const c = acha(dados.clientes);
  return nova(c ? { ...e, doc: c.doc, envio: c.envio, tel: c.tel || '', salvo: true } : e);
}
async function lerPdf(f) {
  const tarefa = pdfjsLib.getDocument({
    data: new Uint8Array(await f.arrayBuffer()),
    isEvalSupported: false,
    verbosity: 0,
  });
  try {
    const c = await (await (await tarefa.promise).getPage(1)).getTextContent();
    return extrair(c.items.map((i) => i.str).join(' '));
  } finally {
    tarefa.destroy();
  }
}
async function receber(arqs) {
  const erros = [],
    novas = [];
  for (const f of arqs) {
    try {
      const e = await lerPdf(f);
      if (!e) erros.push(`${f.name}: não encontrei os dados do destinatário. É o PDF da DC-e?`);
      else if (e.prot && [...lista, ...novas].some((x) => x.prot == e.prot))
        erros.push(`${f.name}: esta DC-e já está na lista de etiquetas.`);
      else novas.push(completar(e));
    } catch {
      erros.push(`${f.name}: não consegui abrir este PDF.`);
    }
  }
  trocarAba('envio');
  if (novas.length) incluir(novas);
  $('erro').textContent = erros.join('\n');
}
