// Tela do portador das filiais.

function portador() {
  const { fs, total } = folhasPortador();
  $('p_previa').replaceChildren(...fs.slice(0, 6));
  if (!total) $('p_previa').append(el('p', 'Informe a quantidade de alguma filial para ver as etiquetas.'));
  if (fs.length > 6) $('p_previa').append(el('p', `E mais ${fs.length - 6} folhas.`));
  $('p_imprimir').textContent = total
    ? `Imprimir ${total} ${total == 1 ? 'volume' : 'volumes'} (${fs.length} ${fs.length == 1 ? 'folha' : 'folhas'})`
    : 'Imprimir';
  $('p_imprimir').disabled = !total;
}
function linhasPortador() {
  $('linhas').replaceChildren(
    ...dados.portador.map((b, i) => {
      const d = el('div', null, 'linha'),
        n = el('input'),
        q = el('input');
      n.id = 'p_n' + i;
      n.value = b.nome;
      n.placeholder = 'Nome da filial';
      n.setAttribute('aria-label', 'Nome da filial');
      n.oninput = () => {
        b.nome = n.value;
        guardar();
        portador();
      };
      q.id = 'p_q' + i;
      q.type = 'number';
      q.min = 0;
      q.max = 999;
      q.value = b.qtd;
      q.setAttribute('aria-label', 'Volumes para ' + b.nome);
      q.onfocus = () => q.select();
      q.oninput = () => {
        b.qtd = inteiro(q.value, 0);
        guardar();
        portador();
      };
      q.onkeydown = (e) => {
        if (e.key == 'Enter') {
          const p = $('p_q' + (i + 1));
          p ? p.focus() : $('p_imprimir').focus();
          e.preventDefault();
        }
      };
      d.append(
        n,
        q,
        botao('Remover', () => excluir(dados.portador, b, b.nome || 'Filial sem nome', linhasPortador)),
      );
      return d;
    }),
  );
  portador();
}
$('p_add').onclick = () => {
  dados.portador.push({ nome: '', qtd: 0 });
  guardar();
  linhasPortador();
  $('p_n' + (dados.portador.length - 1)).focus();
};
const todas = (q) => {
  dados.portador.forEach((b) => (b.qtd = q));
  guardar();
  linhasPortador();
};
$('p_zerar').onclick = () => todas(0);
$('p_aplicar').onclick = () => todas(inteiro($('p_todas').value, 0));
$('p_empresa').value = dados.empresa;
$('p_empresa').oninput = () => {
  dados.empresa = $('p_empresa').value;
  guardar();
  portador();
};
async function imprimirPortador() {
  const { fs } = folhasPortador();
  if (!fs.length) return;
  if (
    dados.portador.some((b) => b.qtd > 0 && !b.nome.trim()) &&
    !(await perguntar({
      titulo: 'Há uma filial sem nome',
      texto: 'A etiqueta dela sairá sem identificação.',
      sim: 'Imprimir mesmo assim',
      nao: 'Voltar e corrigir',
    }))
  )
    return;
  if (await mandar(fs)) avisar('Enviado para a impressão.');
}
$('p_imprimir').onclick = imprimirPortador;
