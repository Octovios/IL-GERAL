// Tela das etiquetas: envio, casa de apoio e retirada.

// Na etiqueta de envio, confere o remetente dela; nas outras telas, se há algum cadastrado.
function temRemetente() {
  const e = lista[atual];
  if (!$('envio_aba').hidden && e?.tipo == 'envio') return !!(dados.rems[e.rem] || dados.rems.pf).nome.trim();
  return Object.values(dados.rems).some((r) => r.nome.trim());
}
function desenhar() {
  if (!lista.length) return;
  $('inicio').hidden = temRemetente();
  const e = lista[atual];
  if (e.tipo != 'envio') modo = 'etq';
  const f = modo == 'comp' ? comprovante(e, '1ª via: remetente') : folha(e, volumes(e)[0] || 1);
  for (const b of $('modos').children) b.setAttribute('aria-pressed', b.dataset.modo == modo);
  $('op_comp').hidden = modo != 'comp';
  $('previa').replaceChildren(f);
  if (!$('envio_aba').hidden) ajustar(f);
  $('filiais').replaceChildren(
    ...dados.filiais.map((x) => botao(x.filial, () => incluir([deFilial(x)]), e.filial == x.filial)),
  );
  $('salvarcliente').hidden = !!e.filial;
  $('envios').replaceChildren(
    ...dados.transp.map((n) => botao(n, () => definir('envio', n), simples(n) == simples(e.envio))),
  );
  if (e.envio.trim() && !dados.transp.some((n) => simples(n) == simples(e.envio)))
    $('envios').append(
      botao(`Salvar "${e.envio.trim()}" como atalho`, () => {
        dados.transp.push(e.envio.trim().toUpperCase());
        guardar();
        desenhar();
      }),
    );
  $('fila').replaceChildren(
    ...(lista.length < 2
      ? []
      : lista.map((x, i) =>
          botao(
            (x.impressa ? '✓ ' : pendencias(x).length ? '! ' : '') +
              (x.filial || x.nome || 'Em branco') +
              (inteiro(x.vol, 1) > 1 ? ` (${inteiro(x.vol, 1)})` : ''),
            () => abrir(i),
            i == atual,
          ),
        )),
  );
  const [c, m] = situacao(e);
  $('aviso').textContent = m;
  $('aviso').className = c;
  const n = aImprimir().reduce((t, x) => t + volumes(x).length, 0);
  $('imprimir').textContent =
    e.impressa && aImprimir()[0] == e ? 'Imprimir de novo' : n == 1 ? 'Imprimir' : `Imprimir ${n} etiquetas`;
  $('soesta').hidden = aImprimir().length < 2 && aImprimir()[0] == e;
  $('soesta').textContent = 'Só esta';
  if (modo == 'comp') {
    const t = lista.filter((x) => x.tipo == 'envio' && !vazia(x)).length;
    $('imprimir').textContent = 'Imprimir comprovante';
    $('soesta').hidden = t < 2;
    $('soesta').textContent = `Todos da lista (${t})`;
  }
}
function definir(c, v) {
  lista[atual][c] = v;
  $(c).value = v;
  lista[atual].impressa = false;
  desenhar();
}
function abrir(i) {
  if (!lista.length) lista = [nova()];
  atual = Math.max(0, Math.min(i, lista.length - 1));
  const e = lista[atual];
  $('sug').replaceChildren();
  // Mostra só os campos deste tipo; sem CPF, Volumes vai para o fim do formulário.
  for (const x of $('envio_aba').querySelectorAll('[data-t]'))
    x.hidden = !x.dataset.t.split(' ').includes(e.tipo);
  $(e.tipo == 'envio' ? 'aviso' : 'faixa')
    .closest('#aviso,label')
    .before($('vol').parentNode);
  if (!$('envio_aba').hidden) marcarAba(e.tipo);
  $('rem').replaceChildren(
    ...Object.entries(dados.rems).map(([k, r]) => {
      const o = el('option', r.nome);
      o.value = k;
      return o;
    }),
  );
  for (const c of CAMPOS) $(c).value = e[c];
  desenhar();
  const foco =
    e.tipo != 'envio'
      ? $(e.nome ? 'vol' : 'nome')
      : situacao(e)[0] == 'bom'
        ? $('vol')
        : e.filial && !e.nome
          ? $('nome')
          : $('doc');
  if (!$('envio_aba').hidden) {
    foco.focus();
    foco.select();
  }
}
for (const c of CAMPOS)
  $(c).addEventListener('input', () => {
    const e = lista[atual];
    e[c] = $(c).value;
    if (c != 'ref') e.impressa = false;
    if (c == 'doc' && !e.filial) e.salvo = false;
    desenhar();
    if (c == 'nome') sugerir();
  });
$('doc').addEventListener('change', () => {
  $('doc').value = lista[atual].doc = docFormatado($('doc').value);
});
$('cid').addEventListener('change', () => {
  $('cid').value = lista[atual].cid = cidade($('cid').value);
});
$('cep').addEventListener('change', () => {
  $('cep').value = lista[atual].cep = cepFormatado($('cep').value);
});
// Nos eventos "change" não se redesenha a tela: trocar os botões no meio de um clique faria o clique se perder.
$('tel').addEventListener('change', () => {
  $('tel').value = lista[atual].tel = telFormatado($('tel').value);
});
$('vol').addEventListener('change', () => {
  $('vol').value = lista[atual].vol = inteiro($('vol').value, 1);
});
$('dados').addEventListener('submit', (e) => e.preventDefault());
// Enter: do CPF vai para Volumes; nos outros campos, abre a próxima incompleta ou imprime.
$('dados').addEventListener('keydown', (e) => {
  if (e.key != 'Enter' || e.target.tagName == 'BUTTON') return;
  e.preventDefault();
  const tipo = lista[atual].tipo;
  if (tipo != 'envio') {
    const o = tipo == 'apoio' ? ['nome', 'cid', 'tel', 'vol'] : ['nome', 'vol'],
      i = o.indexOf(e.target.id);
    if (i >= 0 && i < o.length - 1) {
      $(o[i + 1]).focus();
      $(o[i + 1]).select();
      return;
    }
  }
  if (e.target.id == 'doc') {
    $('vol').focus();
    $('vol').select();
    return;
  }
  const falta = aImprimir().find((x) => x != lista[atual] && pendencias(x).length);
  !pendencias(lista[atual]).length && falta ? abrir(lista.indexOf(falta)) : imprimir(aImprimir());
});
function buscar(q, max, tipo) {
  const s = simples(q),
    n = String(q).replace(/[^\dA-Za-z]/g, ''),
    num = /^\d{3,}$/.test(n),
    r = [];
  for (const c of dados.clientes) {
    if (tipo && pessoa(c).tipo != tipo) continue;
    if (
      !s ||
      simples(c.nome + ' ' + c.cid).includes(s) ||
      (num &&
        (limpo(c.doc).includes(n) ||
          String(c.tel || '')
            .replace(/\D/g, '')
            .includes(n)))
    )
      r.push(c);
    if (r.length >= max) break;
  }
  return r;
}
const resumo = (c) => [c.nome, cidade(c.cid), c.tel].filter(Boolean).join(' · ');
function acharCliente() {
  const q = $('busca').value.trim();
  $('achados').replaceChildren(
    ...(q
      ? buscar(q, 8).map((c) =>
          botao(resumo(c), () => {
            $('busca').value = '';
            acharCliente();
            incluir([deCliente(c, lista[atual].tipo)]);
          }),
        )
      : []),
  );
  if (q && !$('achados').children.length)
    $('achados').append(el('span', 'Nenhum cliente salvo com esse texto.'));
}
// Na casa de apoio e na retirada, sugere clientes salvos enquanto o nome é digitado.
function sugerir() {
  const e = lista[atual],
    q = e.nome.trim();
  $('sug').replaceChildren(
    ...(e.tipo == 'envio' || q.length < 2
      ? []
      : buscar(q, 4)
          .filter((c) => simples(c.nome).includes(simples(q)))
          .map((c) =>
            botao(resumo(c), () => {
              lista[atual] = { ...deCliente(c, e.tipo), vol: e.vol, faixa: e.faixa };
              abrir(atual);
            }),
          )),
  );
}
$('busca').addEventListener('input', acharCliente);
$('busca').addEventListener('keydown', (e) => {
  if (e.key == 'Enter') $('achados').querySelector('button')?.click();
});
$('imprimir').onclick = () => imprimir(aImprimir());
$('irinicio').onclick = () => $('arqcopia').click();
$('digitarrem').onclick = () => {
  const k = dados.rems[lista[atual]?.rem] ? lista[atual].rem : 'pf';
  trocarAba('ajustes');
  $(`r_${k}_nome`).focus();
};
$('soesta').onclick = () =>
  imprimir(modo == 'comp' ? lista.filter((x) => x.tipo == 'envio' && !vazia(x)) : [lista[atual]]);
for (const b of $('modos').children)
  b.onclick = () => {
    modo = b.dataset.modo;
    desenhar();
  };
for (const k of ['entregadora', 'formato']) {
  $(k).value = dados[k];
  $(k).addEventListener('input', () => {
    dados[k] = $(k).value;
    guardar();
    desenhar();
  });
}
$('nova').onclick = () => incluir([nova({ tipo: lista[atual].tipo })]);
$('tirar').onclick = () => {
  lista.splice(atual, 1);
  abrir(atual);
};
$('salvarcliente').onclick = () => {
  const e = lista[atual];
  if (!e.nome.trim()) {
    avisar('Preencha o nome antes de salvar.');
    $('nome').focus();
    return;
  }
  if ((limpo(e.doc) && !docValido(e.doc)) || (e.mascara && e.doc && !combina(e.doc, e.mascara))) {
    avisar('Confira o CPF antes de salvar.');
    $('doc').focus();
    return;
  }
  const s = salvarCliente(e);
  if (guardar()) avisar(s == 'novo' ? 'Cliente salvo.' : 'Cadastro do cliente atualizado.');
};
$('salvarfilial').onclick = async () => {
  const e = lista[atual],
    n = await perguntar({
      titulo: 'Nome do botão da filial',
      sim: 'Salvar filial',
      nao: 'Cancelar',
      campo: e.filial || e.cid.replace(/\s*-\s*\w\w$/, ''),
    });
  if (!n) return;
  const i = dados.filiais.findIndex((f) => mesmo(f.filial, n)),
    f = { filial: n, ...ficha({ ...e, doc: docFormatado(e.doc), cep: cepFormatado(e.cep) }) };
  if (
    i >= 0 &&
    !mesmo(n, e.filial) &&
    !(await perguntar({
      titulo: `Já existe a filial ${n}`,
      texto: 'Quer substituir os dados dela por estes?',
      sim: 'Substituir',
      nao: 'Cancelar',
    }))
  )
    return;
  i < 0 ? dados.filiais.push(f) : Object.assign(dados.filiais[i], f);
  e.filial = n;
  e.salvo = true;
  if (guardar()) avisar(`Filial ${n} salva.`);
  desenhar();
};
$('arquivo').onchange = async (e) => {
  const a = [...e.target.files];
  e.target.value = '';
  await receber(a);
};
addEventListener('dragover', (e) => {
  e.preventDefault();
  $('solte').classList.add('sobre');
});
addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('solte').classList.remove('sobre');
});
addEventListener('drop', (e) => {
  e.preventDefault();
  $('solte').classList.remove('sobre');
  if (e.dataTransfer.files.length) receber([...e.dataTransfer.files]);
});
