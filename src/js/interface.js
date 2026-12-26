// Peças da interface: elementos, botões, avisos e janelas de pergunta.

function el(tag, texto, classe) {
  const x = document.createElement(tag);
  if (texto != null) x.textContent = texto;
  if (classe) x.className = classe;
  return x;
}
function botao(texto, fn, apertado) {
  const b = el('button', texto);
  b.type = 'button';
  if (apertado != null) b.setAttribute('aria-pressed', apertado);
  b.onclick = fn;
  return b;
}
function logo() {
  const i = el('img');
  i.src = LOGO;
  i.alt = '';
  return i;
}
// Aviso curto no canto da tela, com ação opcional (por exemplo, desfazer).
function avisar(texto, acao, fn) {
  const t = el('div', null, 'toast');
  t.append(el('span', texto));
  const some = () => t.remove();
  if (acao)
    t.append(
      botao(acao, () => {
        some();
        fn();
      }),
    );
  $('avisos').append(t);
  while ($('avisos').children.length > 3) $('avisos').firstChild.remove();
  setTimeout(some, acao ? 9000 : 4500);
}
function excluir(l, x, nome, depois) {
  const i = l.indexOf(x);
  if (i < 0) return;
  if (controle) marcarExcluido(l, x);
  l.splice(i, 1);
  guardar();
  depois();
  avisar(`${nome} foi excluído.`, 'Desfazer', () => {
    l.splice(Math.min(i, l.length), 0, x);
    guardar();
    depois();
  });
}
// Pergunta em uma janela própria. Devolve true/false ou, com "campo", o texto digitado (null se desistir).
let perguntando = false;
function perguntar({ titulo, itens = [], texto, sim, nao = 'Voltar', campo }) {
  if (perguntando) return Promise.resolve(campo != null ? null : false);
  perguntando = true;
  $('dlg_t').textContent = titulo;
  $('dlg_sim').textContent = sim;
  $('dlg_nao').textContent = nao;
  const c = [];
  let inp;
  if (texto) c.push(el('p', texto));
  if (itens.length) {
    const u = el('ul');
    u.append(...itens.map((x) => el('li', x)));
    c.push(u);
  }
  if (campo != null) {
    const l = el('label', texto ? '' : titulo);
    inp = el('input');
    inp.id = 'dlg_i';
    inp.value = campo;
    l.append(inp);
    c.length = 0;
    c.push(l);
  }
  $('dlg_c').replaceChildren(...c);
  const d = $('dlg');
  d.returnValue = 'nao';
  d.showModal();
  (inp || $('dlg_nao')).focus();
  inp?.select();
  return new Promise((ok) =>
    d.addEventListener(
      'close',
      () => {
        perguntando = false;
        const s = d.returnValue == 'sim';
        ok(inp ? (s ? inp.value.trim() : null) : s);
      },
      { once: true },
    ),
  );
}
// Enter no campo confirma, em vez de acionar o primeiro botão.
$('dlg').addEventListener('keydown', (e) => {
  if (e.key == 'Enter' && e.target.id == 'dlg_i') {
    e.preventDefault();
    $('dlg').close('sim');
  }
});

function item(texto, ...bs) {
  const d = el('div', null, 'linha');
  d.append(el('span', texto), ...bs);
  return d;
}
