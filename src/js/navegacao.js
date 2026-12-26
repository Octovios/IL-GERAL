// Troca de telas, atalhos do teclado e resposta visual ao clique.

const TITULOS = {
  envio: [
    'Rodoviária, avião e Correios',
    'Solte a DC-e, escolha uma filial ou busque um cliente. O resto se preenche sozinho.',
  ],
  apoio: [
    'Casa de apoio',
    'Sem DC-e e sem CPF. O telefone sai na etiqueta para ligarem para o cliente na cidade.',
  ],
  retirada: ['Retirada', 'Para quem vem buscar aqui. Basta o nome do cliente.'],
  portador: ['Portador das filiais', 'Informe as quantidades do dia e imprima tudo de uma vez.'],
  clientes: [
    'Clientes',
    'Todos os clientes salvos, de qualquer tipo de envio. Quem você imprime entra aqui sozinho.',
  ],
  ajustes: ['Ajustes', 'Cópia de segurança, filiais, transportadoras e remetentes.'],
};
function marcarAba(a) {
  for (const b of $('abas').children) b.setAttribute('aria-pressed', b.dataset.aba == a);
  $('titulo').textContent = TITULOS[a][0];
  $('sub').textContent = TITULOS[a][1];
}
function trocarAba(a) {
  const etq = TIPOS.includes(a),
    telas = {
      envio_aba: etq,
      portador_aba: a == 'portador',
      clientes_aba: a == 'clientes',
      ajustes_aba: a == 'ajustes',
    };
  for (const [k, v] of Object.entries(telas)) {
    $(k).hidden = !v;
    $(k).classList.remove('entra');
    if (v) {
      void $(k).offsetWidth;
      $(k).classList.add('entra');
    }
  }
  $('erro').textContent = '';
  $('busca').value = '';
  $('achados').replaceChildren();
  marcarAba(a);
  $('inicio').hidden = temRemetente();
  if (etq) {
    // Volta à última etiqueta deste tipo que ainda não foi impressa; se não houver, abre uma nova.
    const i = lista[atual]?.tipo == a ? atual : lista.findLastIndex((e) => e.tipo == a && !e.impressa);
    i >= 0 ? abrir(i) : incluir([nova({ tipo: a })]);
  } else if (a == 'portador') {
    linhasPortador();
    $('p_q0')?.focus();
  } else if (a == 'clientes') {
    mostrar = 60;
    telaClientes();
  } else ajustes();
}
for (const b of $('abas').children) b.onclick = () => trocarAba(b.dataset.aba);
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() == 'p') {
    e.preventDefault();
    if (document.querySelector('dialog[open]')) return;
    if (!$('envio_aba').hidden) imprimir(aImprimir());
    else if (!$('portador_aba').hidden) imprimirPortador();
  }
});
// Onda no ponto do clique. Fica fora quando a pessoa pede menos movimento no sistema.
addEventListener('pointerdown', (e) => {
  const b = e.target.closest?.('button,.botao');
  if (!b || b.disabled || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const q = b.getBoundingClientRect(),
    t = 2 * Math.hypot(q.width, q.height),
    o = el('span', null, 'onda');
  o.style.cssText = `width:${t}px;height:${t}px;left:${e.clientX - q.left - t / 2}px;top:${e.clientY - q.top - t / 2}px`;
  b.append(o);
  setTimeout(() => o.remove(), 450);
});
