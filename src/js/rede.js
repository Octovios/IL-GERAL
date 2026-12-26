// Cadastro compartilhado: leitura e gravação na pasta da rede, e a tela que controla isso.

function agendarRede() {
  if (!pasta) return;
  faltaGravar = true;
  estadoRede();
  clearTimeout(esperaGravacao);
  esperaGravacao = setTimeout(() => sincronizar(true), 300);
}

const conteudoArquivo = () => {
  const itens = {};
  for (const [k, x] of plano()) itens[k] = { ...x, em: controle.em[k] || 1 };
  return JSON.stringify({ tipo: 'etiquetas-rede', pc: controle.pc, itens, fora: controle.fora });
};
async function gravarPasta() {
  const f = await pasta.getFileHandle(PREFIXO + controle.pc + '.json', { create: true }),
    w = await f.createWritable();
  try {
    await w.write(conteudoArquivo());
    await w.close();
  } catch (e) {
    try {
      await w.abort();
    } catch {}
    throw e;
  }
}
// Lê os arquivos que mudaram desde a última vez.
async function lerPasta(tudo) {
  const r = [],
    marcas = [];
  let n = 0,
    meu = false;
  for await (const [nome, h] of pasta.entries()) {
    if (h.kind != 'file' || !nome.startsWith(PREFIXO) || !nome.endsWith('.json')) continue;
    n++;
    const eu = nome == PREFIXO + controle?.pc + '.json';
    if (eu) meu = true;
    if (eu && !tudo) continue;
    const f = await h.getFile(),
      marca = f.lastModified + '/' + f.size;
    if (!tudo && arquivosLidos.get(nome) == marca) continue;
    // Arquivo pela metade (outro computador ainda gravando): tenta de novo na próxima leitura.
    try {
      const j = JSON.parse(await f.text());
      if (j.tipo == 'etiquetas-rede' && j.itens && typeof j.itens == 'object') {
        r.push(j);
        marcas.push([nome, marca]);
      }
    } catch {}
  }
  totalComputadores = n + (meu ? 0 : 1);
  return { r, meu, lidas: () => marcas.forEach((m) => arquivosLidos.set(...m)) };
}
// Uma sincronização de cada vez: lê os outros, junta e grava se algo mudou aqui.
function sincronizar(grava) {
  return (filaSincronizacao = filaSincronizacao.then(async () => {
    if (!pasta) return;
    try {
      const { r, meu, lidas } = await lerPasta();
      if (r.length) {
        anotarMudancas();
        if (!salvarLocal()) throw 0;
        let mudou;
        try {
          mudou = mesclar(r);
        } catch (e) {
          // Se a junção falhar no meio, volta ao que estava salvo; os arquivos serão lidos de novo.
          apagados.clear();
          carregar(localStorage.getItem(CHAVE));
          lerControle();
          tirarSombra();
          throw e;
        }
        if (mudou) {
          const n = apagados.size;
          anotarMudancas();
          if (n) grava = true;
        }
        if (!salvarLocal()) throw 0;
        lidas();
        if (mudou) atualizarTela();
      }
      if (grava || faltaGravar || !meu) {
        faltaGravar = false;
        try {
          await gravarPasta();
        } catch (e) {
          faltaGravar = true;
          throw e;
        }
      }
      situacaoRede = 'ok';
    } catch (e) {
      situacaoRede = e?.name == 'NotAllowedError' || e?.name == 'SecurityError' ? 'permissao' : 'fora';
    }
    estadoRede();
  }));
}
function salvarLocal() {
  try {
    salvarControle();
    localStorage.setItem(CHAVE, JSON.stringify(dados));
    return true;
  } catch {
    $('erro').textContent =
      'Este navegador não está deixando salvar os cadastros. Use "Salvar cópia" em Ajustes.';
    return false;
  }
}

// Outra pessoa mudou algo: atualiza a tela, menos a parte em que alguém está digitando.
function atualizarTela() {
  const f = document.activeElement,
    em = (i) => $(i).contains(f) && f.matches('input,textarea,select');
  for (const [i, k] of [
    ['entregadora', 'entregadora'],
    ['p_empresa', 'empresa'],
  ])
    if (f != $(i)) $(i).value = dados[k];
  if (!$('clientes_aba').hidden) telaClientes();
  else if (!$('ajustes_aba').hidden) {
    if (!em('ajustes_aba')) ajustes();
  } else if (!$('portador_aba').hidden) {
    if (!em('linhas')) linhasPortador();
  } else desenhar();
  $('inicio').hidden = temRemetente();
}
function estadoRede() {
  const t = !controle
    ? ''
    : situacaoRede == 'ok'
      ? faltaGravar
        ? 'Gravando na pasta da rede…'
        : `Cadastro compartilhado: ${totalComputadores} ${totalComputadores == 1 ? 'computador' : 'computadores'}`
      : situacaoRede == 'permissao'
        ? 'Pasta da rede desconectada'
        : situacaoRede == 'fora'
          ? 'Sem acesso à pasta da rede. O que você salvar vai depois.'
          : 'Abrindo a pasta da rede…';
  if ($('sinc').textContent != t) $('sinc').textContent = t;
  $('sinc').hidden = !controle;
  $('sinc').classList.toggle('ok', situacaoRede == 'ok' && !faltaGravar);
  $('religar').hidden = !controle || situacaoRede != 'permissao';
  $('r_estado').textContent = !temPasta
    ? 'Este navegador não permite usar pastas. Abra o sistema no Chrome ou no Edge.'
    : controle
      ? `${t}.`.replace('..', '.')
      : 'Este computador ainda usa só os próprios cadastros.';
  $('r_escolher').hidden = !temPasta;
  $('r_escolher').textContent = controle ? 'Trocar de pasta' : 'Escolher pasta da rede';
  $('r_parar').hidden = !controle;
  $('iniciopasta').hidden = !temPasta || !!controle;
}
// O navegador guarda a pasta escolhida para a próxima vez.
const guardaNavegador = (modo, fn) =>
  new Promise((ok, erro) => {
    const q = indexedDB.open('etiquetas-il', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('k');
    q.onerror = () => erro(q.error);
    q.onsuccess = () => {
      const b = q.result;
      let r;
      try {
        const t = b.transaction('k', modo);
        r = fn(t.objectStore('k'));
        t.oncomplete = () => {
          b.close();
          ok(r.result);
        };
        t.onerror = t.onabort = () => {
          b.close();
          erro(t.error);
        };
      } catch (e) {
        b.close();
        erro(e);
      }
    };
  });
async function escolherPasta() {
  let p;
  try {
    p = await showDirectoryPicker({ id: 'etiquetas', mode: 'readwrite' });
  } catch (e) {
    if (e.name != 'AbortError')
      $('erro').textContent =
        'Não foi possível abrir essa pasta. Escolha uma pasta comum da rede, em que você possa gravar arquivos.';
    return;
  }
  await filaSincronizacao;
  const era = pasta;
  pasta = p;
  arquivosLidos.clear();
  try {
    const { r, meu } = await lerPasta(true);
    if (controle && meu) {
      anotarMudancas();
      mesclar(r);
    } else {
      const antigo = JSON.parse(JSON.stringify(dados)),
        novo = { pc: controle?.pc || novoId(), em: {}, fora: {}, t: 0 };
      controle = novo;
      apagados.clear();
      sombra = new Map();
      if (r.length) {
        for (const t in FORMATO_ITEM) dados[t].splice(0);
        mesclar(r);
        juntarCadastros(antigo, false);
        for (const b of dados.portador) b.qtd = antigo.portador.find((x) => mesmo(x.nome, b.nome))?.qtd || 0;
      } else for (const t in FORMATO_ITEM) for (const x of dados[t]) delete x.id;
    }
    anotarMudancas();
    await gravarPasta();
  } catch {
    pasta = era;
    $('erro').textContent =
      'Não consegui gravar nessa pasta. Confira se ela está acessível e se você tem permissão para criar arquivos nela.';
    if (!era && controle && !localStorage.getItem(CHAVE_REDE)) controle = null;
    estadoRede();
    return;
  }
  faltaGravar = false;
  situacaoRede = 'ok';
  salvarLocal();
  guardaNavegador('readwrite', (s) => s.put(p, 'pasta')).catch(() => {});
  $('erro').textContent = '';
  totalComputadores = Math.max(totalComputadores, 1);
  estadoRede();
  estadoCopia();
  atualizarTela();
  avisar(`Cadastro compartilhado ligado: ${dados.clientes.length} clientes.`);
}
async function religar() {
  if (!pasta) {
    escolherPasta();
    return;
  }
  try {
    if ((await pasta.requestPermission({ mode: 'readwrite' })) != 'granted') return;
  } catch {
    escolherPasta();
    return;
  }
  situacaoRede = '';
  estadoRede();
  sincronizar(true);
}
$('r_escolher').onclick = $('iniciopasta').onclick = escolherPasta;
$('religarbt').onclick = religar;
$('r_parar').onclick = async () => {
  if (
    !(await perguntar({
      titulo: 'Parar de compartilhar?',
      texto:
        'Este computador fica com uma cópia dos cadastros, mas as mudanças não vão mais para os outros. Os arquivos da pasta não são apagados.',
      sim: 'Parar',
      nao: 'Cancelar',
    }))
  )
    return;
  await filaSincronizacao;
  clearTimeout(esperaGravacao);
  pasta = null;
  controle = null;
  situacaoRede = '';
  try {
    localStorage.removeItem(CHAVE_REDE);
  } catch {}
  guardaNavegador('readwrite', (s) => s.delete('pasta')).catch(() => {});
  estadoRede();
};
async function iniciarRede() {
  if (controle) {
    tirarSombra();
    try {
      pasta = (await guardaNavegador('readonly', (s) => s.get('pasta'))) || null;
    } catch {}
    situacaoRede = pasta ? '' : 'permissao';
    if (pasta)
      try {
        if ((await pasta.queryPermission({ mode: 'readwrite' })) != 'granted') situacaoRede = 'permissao';
      } catch {
        situacaoRede = 'permissao';
      }
    if (situacaoRede != 'permissao') sincronizar(true);
  }
  estadoRede();
}
setInterval(() => {
  if (pasta && situacaoRede != 'permissao' && !document.hidden) sincronizar();
}, 4000);
addEventListener('visibilitychange', () => {
  if (pasta && situacaoRede != 'permissao') sincronizar();
});
