// Tela de clientes: lista, busca e formulário.

let filtro = '',
  mostrar = 60;
function telaClientes() {
  const l = buscar($('c_busca').value, 1e9, filtro).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  $('c_filtros').replaceChildren(
    ...[['', 'Todos'], ...Object.entries(NOMES)].map(([k, n]) =>
      botao(
        n,
        () => {
          filtro = k;
          mostrar = 60;
          telaClientes();
        },
        filtro == k,
      ),
    ),
  );
  $('c_total').textContent = l.length ? `${l.length} ${l.length == 1 ? 'cliente' : 'clientes'}` : '';
  $('c_clientes').replaceChildren(
    ...l.slice(0, mostrar).map((c) => {
      const t = pessoa(c).tipo,
        x = el('article', null, 'ficha'),
        b = el('div');
      x.append(el('span', NOMES[t], 'selo ' + t), el('h3', c.nome));
      for (const s of [
        c.doc && `${rotulo(c.doc)}: ${c.doc}`,
        c.tel,
        c.end,
        [c.cep && 'CEP ' + c.cep, cidade(c.cid)].filter(Boolean).join(' · '),
        t != 'apoio' && c.envio && 'Envio: ' + c.envio,
      ])
        if (s) x.append(el('p', s));
      b.append(
        botao('Fazer etiqueta', () => {
          trocarAba(t);
          incluir([deCliente(c)]);
        }),
        botao('Editar', () => editarCliente(c)),
        botao('Excluir', () => excluir(dados.clientes, c, c.nome, telaClientes)),
      );
      for (const k of b.children) k.setAttribute('aria-label', `${k.textContent}: ${c.nome}`);
      x.append(b);
      return x;
    }),
  );
  if (!l.length)
    $('c_clientes').append(
      el(
        'p',
        dados.clientes.length
          ? 'Nenhum cliente encontrado. Tente outro nome ou filtro.'
          : 'Nenhum cliente salvo ainda. Cadastre um, importe a lista do site da DC-e ou imprima uma etiqueta: o cliente é salvo sozinho.',
        'vazio',
      ),
    );
  $('c_mais').hidden = l.length <= mostrar;
}
const CAMPOS_CLIENTE = ['tipo', 'nome', 'tel', 'doc', 'cid', 'cep', 'end', 'envio'];
let editando = null;
function editarCliente(c) {
  editando = c;
  const o = c ? pessoa(c) : pessoa({ tipo: filtro });
  $('k_t').textContent = c ? 'Editar cliente' : 'Novo cliente';
  $('k_erro').textContent = '';
  $('k_envios').replaceChildren(
    ...dados.transp.map((t) => {
      const x = el('option');
      x.value = t;
      return x;
    }),
  );
  for (const k of CAMPOS_CLIENTE) $('k_' + k).value = o[k];
  $('dlgcli').showModal();
  $('k_nome').focus();
}
$('k_form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const v = Object.fromEntries(CAMPOS_CLIENTE.map((k) => [k, $('k_' + k).value.trim()])),
    falha = (k, t) => {
      $('k_erro').textContent = t;
      $('k_' + k).focus();
    };
  v.doc = docFormatado(v.doc);
  v.tel = telFormatado(v.tel);
  v.cid = cidade(v.cid);
  v.cep = cepFormatado(v.cep);
  if (!v.nome) return falha('nome', 'Preencha o nome.');
  if (v.tel && !/^\(/.test(v.tel)) return falha('tel', 'O telefone precisa ter DDD e 8 ou 9 números.');
  if (v.doc && !docValido(v.doc)) return falha('doc', 'CPF ou CNPJ inválido. Confira os números.');
  if (v.cep && !/^\d{5}-\d{3}$/.test(v.cep)) return falha('cep', 'O CEP precisa ter 8 números.');
  if (v.tipo == 'apoio' && !v.tel)
    return falha('tel', 'Para casa de apoio, preencha o telefone: é por ele que ligam para o cliente.');
  if (v.tipo == 'apoio' && !v.cid) return falha('cid', 'Para casa de apoio, preencha a cidade.');
  const igual = dados.clientes.find(
    (x) =>
      x != editando &&
      (v.doc ? limpo(x.doc) == limpo(v.doc) : !x.doc && mesmo(x.nome, v.nome) && mesmo(cidade(x.cid), v.cid)),
  );
  if (igual) return falha(v.doc ? 'doc' : 'nome', `Já existe um cadastro igual: ${igual.nome}.`);
  if (editando && dados.clientes.includes(editando)) Object.assign(editando, v);
  else dados.clientes.unshift(pessoa(v));
  const ok = guardar();
  $('dlgcli').close();
  telaClientes();
  if (ok) avisar(editando ? 'Cadastro atualizado.' : 'Cliente salvo.');
});
$('k_cancelar').onclick = () => $('dlgcli').close();
$('c_novo').onclick = () => editarCliente(null);
$('c_mais').onclick = () => {
  mostrar += 60;
  telaClientes();
};
$('c_site').onclick = () => {
  $('c_res').textContent = '';
  $('c_cola').value = '';
  $('dlgsite').showModal();
  $('c_cola').focus();
};
$('s_fechar').onclick = () => $('dlgsite').close();

$('c_busca').oninput = () => {
  mostrar = 60;
  telaClientes();
};
