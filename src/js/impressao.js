// Conferência e envio para a impressora.

let ocupado = false;
async function mandar(fs, papel = '100mm 150mm') {
  if (ocupado) return false;
  ocupado = true;
  try {
    $('papel').textContent = `@page{size:${papel};margin:0}`;
    $('impressao').replaceChildren(...fs);
    await Promise.all([...$('impressao').querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    window.print();
    return true;
  } finally {
    ocupado = false;
  }
}
const aImprimir = () => {
  if (modo == 'comp') return [lista[atual]];
  const p = lista.filter((e) => !e.impressa && !vazia(e));
  return p.length ? p : [lista[atual]];
};
async function imprimir(quais) {
  const p = quais.flatMap((e) => pendencias(e).map((t) => [e, `${e.nome || 'Etiqueta sem nome'}: ${t}`]));
  if (
    p.length &&
    !(await perguntar({
      titulo: 'Confira antes de imprimir',
      itens: p.map((x) => x[1]),
      sim: 'Imprimir mesmo assim',
      nao: 'Voltar e corrigir',
    }))
  ) {
    abrir(lista.indexOf(p[0][0]));
    return;
  }
  const fs = [];
  for (const e of quais) {
    if (modo == 'comp') {
      for (const v of dados.formato == 'et' ? [''] : ['1ª via: remetente', '2ª via: destinatário']) {
        const a = comprovante(e, v);
        $('previa').replaceChildren(a);
        ajustar(a);
        fs.push(a);
      }
      continue;
    }
    const a = folha(e, 1);
    $('previa').replaceChildren(a);
    ajustar(a);
    for (const v of volumes(e)) {
      const f = a.cloneNode(true),
        x = f.querySelector('.vol');
      if (x) x.textContent = `VOL ${v}/${inteiro(e.vol, 1)}`;
      fs.push(f);
    }
  }
  if (!fs.length) {
    desenhar();
    return;
  }
  if (!(await mandar(fs, modo == 'comp' && dados.formato != 'et' ? 'A4 portrait' : '100mm 150mm'))) return;
  let salvos = 0;
  for (const e of quais) {
    if (modo == 'etq') e.impressa = true;
    if (lembrar(e) == 'novo') salvos++;
  }
  guardar();
  desenhar();
  $('previa').classList.remove('saiu');
  void $('previa').offsetWidth;
  $('previa').classList.add('saiu');
  avisar(
    'Enviado para a impressão.' +
      (salvos == 1 ? ' Cliente salvo.' : salvos ? ` ${salvos} clientes salvos.` : ''),
  );
}
// Salva o cliente ao imprimir, desde que os dados estejam consistentes.
function lembrar(e) {
  if (e.filial || !e.nome.trim()) return;
  if (
    e.tipo == 'envio' &&
    (!docValido(e.doc) ||
      (e.mascara && !combina(e.doc, e.mascara)) ||
      dados.filiais.some((f) => limpo(f.doc) == limpo(e.doc)))
  )
    return;
  return salvarCliente(e);
}
