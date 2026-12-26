// Tela de ajustes: filiais, transportadoras, remetentes e cópia de segurança.

function ajustes() {
  $('c_filiais').replaceChildren(
    ...dados.filiais.map((f) =>
      item(
        `${f.filial} · ${f.nome || 'falta o nome'} · ${f.envio || 'falta o envio'}`,
        botao('Editar', () => {
          trocarAba('envio');
          incluir([deFilial(f)]);
        }),
        botao('Excluir', () => excluir(dados.filiais, f, 'Filial ' + f.filial, ajustes)),
      ),
    ),
  );
  $('c_transp').replaceChildren(
    ...dados.transp.map((n, i) =>
      item(
        n,
        botao('Subir', () => {
          if (i) {
            dados.transp.splice(i - 1, 0, ...dados.transp.splice(i, 1));
            guardar();
            ajustes();
          }
        }),
        botao('Excluir', () => excluir(dados.transp, n, n, ajustes)),
      ),
    ),
  );
  $('c_rems').replaceChildren(
    ...Object.entries(dados.rems).map(([k, r]) => {
      const g = el('div', null, 'grade');
      g.style.marginBottom = '20px';
      g.append(el('b', k == 'pf' ? 'Envios para clientes' : 'Envios para filiais'));
      for (const [c, n, w] of [
        ['nome', 'Nome', ''],
        ['doc', 'CPF ou CNPJ', 'm'],
        ['cep', 'CEP', 'm'],
        ['end', 'Endereço', ''],
        ['bairro', 'Bairro', 'm'],
        ['cid', 'Cidade - UF', 'm'],
      ]) {
        const l = el('label', n, w),
          i = el('input');
        i.id = `r_${k}_${c}`;
        i.value = r[c];
        i.oninput = () => {
          r[c] = i.value;
          guardar();
        };
        i.onchange = () => ($('inicio').hidden = temRemetente());
        l.append(i);
        g.append(l);
      }
      return g;
    }),
  );
}

$('c_novat').onsubmit = (e) => {
  e.preventDefault();
  const n = $('c_nomet').value.trim().toUpperCase();
  if (n && !dados.transp.some((t) => simples(t) == simples(n))) dados.transp.push(n);
  $('c_nomet').value = '';
  guardar();
  ajustes();
  $('c_nomet').focus();
};
$('copia').onclick = () => {
  const d = new Date(),
    a = el('a'),
    { clientes, filiais, portador } = dados,
    semId = (l) => l.map(({ id, em, o, ...x }) => x);
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            tipo: CHAVE,
            ...dados,
            clientes: semId(clientes),
            filiais: semId(filiais),
            portador: semId(portador),
          },
          null,
          1,
        ),
      ],
      { type: 'application/json' },
    ),
  );
  a.download = `cadastros-etiquetas-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  try {
    localStorage.setItem(CHAVE + '-copia', Date.now());
  } catch {}
  estadoCopia();
  avisar('Cópia salva na pasta de downloads.');
};
// Mostra há quantos dias a última cópia foi salva neste navegador.
function estadoCopia() {
  let q = 0;
  try {
    q = +localStorage.getItem(CHAVE + '-copia') || 0;
  } catch {}
  const d = q ? Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(q).setHours(0, 0, 0, 0)) / 864e5) : -1,
    tem = dados.clientes.length + dados.filiais.length > 0;
  $('copiastatus').textContent =
    d < 0
      ? 'Nenhuma cópia de segurança salva. Clique para salvar.'
      : `Última cópia: ${d < 1 ? 'hoje' : d == 1 ? 'ontem' : `há ${d} dias`}. Clique para salvar outra.`;
  $('copiastatus').classList.toggle('velha', tem && (controle ? d > 45 : d < 0 || d > 7));
}
$('copiastatus').onclick = () => $('copia').click();

$('arqcopia').onchange = async (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  try {
    const n = JSON.parse(await f.text());
    if (n.tipo != CHAVE) throw 0;
    juntarCadastros(n, true);
    if (guardar())
      avisar(`Cadastros carregados: ${dados.clientes.length} clientes e ${dados.filiais.length} filiais.`);
    $('erro').textContent = '';
    ajustes();
    desenhar();
    $('inicio').hidden = temRemetente();
    estadoCopia();
  } catch {
    $('erro').textContent = `${f.name}: este arquivo não é uma cópia dos cadastros.`;
  }
  ev.target.value = '';
};
