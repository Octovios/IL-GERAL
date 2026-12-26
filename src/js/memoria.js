// Cadastros guardados no navegador: leitura, gravação e troca entre janelas abertas.

let dados = structuredClone(PADRAO);
function lerControle() {
  try {
    const m = JSON.parse(localStorage.getItem(CHAVE + '-rede'));
    controle = m?.pc && m.em && m.fora ? m : null;
  } catch {
    controle = null;
  }
}
function carregar(bruto) {
  const s = JSON.parse(bruto);
  if (!s || typeof s != 'object') throw 0;
  const n = { ...structuredClone(PADRAO), ...s };
  for (const k of ['filiais', 'clientes', 'transp', 'portador', 'apoio']) if (!Array.isArray(n[k])) n[k] = [];
  // Dados antigos podem não ter todos os remetentes ou campos.
  n.rems = Object.fromEntries(Object.entries(PADRAO.rems).map(([k, v]) => [k, { ...v, ...s.rems?.[k] }]));
  dados = n;
}
{
  let s = null;
  try {
    s = localStorage.getItem(CHAVE);
    if (s) carregar(s);
  } catch {
    // Se o conteúdo estiver danificado, guarda uma cópia em vez de gravar por cima.
    try {
      if (s) localStorage.setItem(CHAVE + '-danificado', s);
    } catch {}
  }
  lerControle();
}
let pediuPersistencia = false;
function guardar() {
  if (controle) {
    anotarMudancas();
    if (!salvarLocal()) return false;
    agendarRede();
    return true;
  }
  try {
    localStorage.setItem(CHAVE, JSON.stringify(dados));
  } catch {
    $('erro').textContent =
      'Este navegador não está deixando salvar os cadastros. Use "Salvar cópia" em Ajustes.';
    return false;
  }
  // Pede ao navegador para não apagar estes dados quando faltar espaço.
  if (!pediuPersistencia) {
    pediuPersistencia = true;
    navigator.storage
      ?.persisted?.()
      .then((p) => p || navigator.storage.persist())
      .catch(() => {});
  }
  return true;
}
// Outra janela do sistema salvou algo: recarrega para uma não apagar o que a outra gravou.
addEventListener('storage', (e) => {
  if (e.key != CHAVE || !e.newValue) return;
  try {
    carregar(e.newValue);
  } catch {
    return;
  }
  lerControle();
  if (controle) tirarSombra();
  juntarApoio();
  if (!$('clientes_aba').hidden) telaClientes();
  else if (!$('ajustes_aba').hidden) ajustes();
  else if (!$('portador_aba').hidden) linhasPortador();
  else desenhar();
});
