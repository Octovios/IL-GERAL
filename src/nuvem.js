// ---------- conta e sincronização ----------
// Só é usado quando há configuração do Firebase. Os dados ficam em "cadastros":
// clientes-0 a clientes-15, filiais, portador e geral; cada um guarda vários itens, para gastar poucas leituras.
const DOCS=['filiais','portador','geral'];
const novoId=()=>[...crypto.getRandomValues(new Uint8Array(9))].map(b=>b.toString(16).padStart(2,'0')).join('');
const balde=id=>{let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;return'clientes-'+h%16};
const campos=(o,l)=>Object.fromEntries(l.map(k=>[k,String(o[k]??'')]));
const FORMA={
  clientes:c=>({tipo:pessoa(c).tipo,...campos(c,CADASTRO)}),
  filiais:f=>campos(f,['filial',...CADASTRO]),
  portador:b=>campos(b,['nome'])};
const CREM=['nome','doc','cep','end','bairro','cid'];
let fb,auth,banco,usuario=null,pronto=false,relogio=0,parar=[],apagados=new Map,sombra=new Map,pendente=false,gestor=false;

// Estado atual em uma lista plana: "documento/item" → conteúdo.
function plano(){
  const p=new Map,base=Date.now();
  for(const t in FORMA)D[t].forEach((x,i)=>{
    if(!x.id){x.id=novoId();x.o=base+i}
    p.set((t=='clientes'?balde(x.id):t)+'/'+x.id,{v:FORMA[t](x),x,t});
  });
  for(const k in D.rems)p.set('geral/rem-'+k,{v:campos(D.rems[k],CREM)});
  p.set('geral/transp',{v:{l:D.transp.map(String)}});
  for(const k of['empresa','entregadora'])p.set('geral/'+k,{v:{v:String(D[k]||'')}});
  return p;
}
// Envia só o que mudou. Exclusão só acontece quando alguém clicou em Excluir.
function enviar(){
  clearTimeout(relogio);relogio=0;
  if(!pronto)return false;
  const p=plano(),docs=new Map,agora=Date.now(),por=(c,v)=>{const[d,i]=c.split('/');if(!docs.has(d))docs.set(d,{});docs.get(d)[i]=v};
  for(const[c,{v,x,t}]of p){
    const s=JSON.stringify(v);if(sombra.get(c)===s)continue;
    sombra.set(c,s);if(t=='clientes')x.em=agora;
    por(c,t=='clientes'?{...v,em:x.em}:t?{...v,o:x.o||0}:v);
  }
  for(const c of apagados.keys())if(!p.has(c)&&sombra.has(c)){sombra.delete(c);por(c,fb.deleteField())}
  apagados.clear();
  for(const[d,itens]of docs)fb.setDoc(fb.doc(banco,'cadastros',d),{itens},{mergeFields:Object.keys(itens).map(i=>new fb.FieldPath('itens',i))}).catch(falhou);
  return docs.size>0;
}
function falhou(e){
  $('erro').textContent=e.code=='permission-denied'?'Sua conta não tem mais autorização para salvar. Fale com quem administra o sistema.'
    :e.code=='resource-exhausted'?'O limite diário do serviço gratuito foi atingido. O que você salvou será enviado depois.'
    :'Não foi possível salvar na conta. Clique em "Salvar cópia" em Ajustes para não perder nada.';
}
function guardarNaConta(){
  try{localStorage.setItem(CHAVE+'-local',JSON.stringify({formato:D.formato,qtd:Object.fromEntries(D.portador.filter(b=>b.id&&b.qtd>0).map(b=>[b.id,b.qtd]))}))}catch{}
  if(pronto){clearTimeout(relogio);relogio=setTimeout(enviar,250)}
  return true;
}
const marcarExcluido=(l,x)=>{for(const t in FORMA)if(l===D[t]&&x.id)apagados.set((t=='clientes'?balde(x.id):t)+'/'+x.id,1)};
addEventListener('pagehide',()=>{if(relogio)enviar()});
addEventListener('visibilitychange',()=>{if(document.hidden&&relogio)enviar()});

// Recebe o estado da conta. Os objetos já existentes são atualizados no lugar, para não perder uma edição aberta.
function aplicar(snap){
  if(relogio&&enviar())return false;
  const itens={clientes:[],filiais:[],portador:[]},geral={},nova_=new Map;
  let loc={};try{loc=JSON.parse(localStorage.getItem(CHAVE+'-local'))||{}}catch{}
  snap.forEach(d=>{
    const t=d.id.startsWith('clientes-')?'clientes':d.id,m=d.data().itens||{};
    for(const id in m){
      if(t=='geral'){geral[id]=m[id];continue}
      if(!itens[t])continue;
      const v=FORMA[t](m[id]);nova_.set(d.id+'/'+id,JSON.stringify(v));itens[t].push({...v,id,em:+m[id].em||0,o:+m[id].o||0});
    }
  });
  const antes=JSON.stringify([D.clientes,D.filiais,D.portador,D.rems,D.transp,D.empresa,D.entregadora]);
  for(const t in itens){
    const ja=new Map(D[t].filter(x=>x.id).map(x=>[x.id,x]));
    itens[t].sort(t=='clientes'?(a,b)=>b.em-a.em:(a,b)=>a.o-b.o);
    D[t].splice(0,D[t].length,...itens[t].map(x=>{const y=ja.get(x.id);if(y)return Object.assign(y,x);if(t=='portador')x.qtd=inteiro(loc.qtd?.[x.id],0);return x}));
  }
  for(const k in D.rems)if(geral['rem-'+k]){Object.assign(D.rems[k],campos(geral['rem-'+k],CREM));nova_.set('geral/rem-'+k,JSON.stringify(campos(D.rems[k],CREM)))}
  if(Array.isArray(geral.transp?.l)){D.transp.splice(0,D.transp.length,...geral.transp.l.map(String));nova_.set('geral/transp',JSON.stringify({l:D.transp}))}
  for(const k of['empresa','entregadora'])if(geral[k]){D[k]=String(geral[k].v??'');nova_.set('geral/'+k,JSON.stringify({v:D[k]}))}
  sombra=nova_;if(['a4','et'].includes(loc.formato))D.formato=loc.formato;
  return antes!=JSON.stringify([D.clientes,D.filiais,D.portador,D.rems,D.transp,D.empresa,D.entregadora]);
}
// Outra pessoa mudou algo: atualiza a tela, menos a parte em que alguém está digitando.
function atualizarTela(){
  const f=document.activeElement,em=i=>$(i).contains(f)&&f.matches('input,textarea,select');
  for(const[i,k]of[['entregadora','entregadora'],['p_empresa','empresa']])if(f!=$(i))$(i).value=D[k];
  if(!$('clientes_aba').hidden)telaClientes();
  else if(!$('ajustes_aba').hidden){if(!em('ajustes_aba'))ajustes()}
  else if(!$('portador_aba').hidden){if(!em('linhas'))linhasPortador()}
  else desenhar();
}
function estadoConta(){
  $('sinc').textContent=pendente?(navigator.onLine?'Enviando para a conta…':'Sem internet. O que você salvar será enviado depois.'):navigator.onLine?'Tudo salvo na conta':'Sem internet. Usando a cópia deste computador.';
  $('sinc').classList.toggle('ok',!pendente&&navigator.onLine);
}
addEventListener('online',()=>NUVEM&&estadoConta());addEventListener('offline',()=>NUVEM&&estadoConta());

// Leva para a conta o que estava salvo só neste navegador, antes do login. A conta prevalece.
async function levarAntigos(){
  let s=null;try{s=localStorage.getItem(CHAVE)}catch{}
  if(!s)return;
  let n;try{n=JSON.parse(s)}catch{return}
  const antes=D.clientes.length;
  juntarCadastros(n,false);enviar();atualizarTela();$('inicio').hidden=temRemetente();
  avisar(D.clientes.length>antes?`${D.clientes.length-antes} clientes deste navegador foram levados para a conta.`:'Os cadastros deste navegador foram levados para a conta.');
  try{await fb.waitForPendingWrites(banco);localStorage.removeItem(CHAVE)}catch{}
}

// ---------- entrada ----------
const ERROS={'auth/invalid-credential':'E-mail ou senha incorretos.','auth/wrong-password':'E-mail ou senha incorretos.','auth/user-not-found':'E-mail ou senha incorretos.','auth/invalid-email':'Confira o e-mail.','auth/email-already-in-use':'Já existe uma conta com esse e-mail. Use "Entrar" ou "Esqueci a senha".','auth/weak-password':'Escolha uma senha mais forte.','auth/password-does-not-meet-requirements':'Escolha uma senha mais forte.','auth/too-many-requests':'Muitas tentativas. Espere alguns minutos e tente de novo.','auth/network-request-failed':'Sem internet. O primeiro acesso neste computador precisa de conexão.','auth/user-disabled':'Esta conta foi desativada.'};
let tela='';
function entrada(t,dados={}){
  tela=t;document.body.classList.toggle('fora',!!t);$('entrada').hidden=!t;if(!t)return;
  const T={abrindo:['Abrindo…',''],entrar:['Entrar','Use o e-mail e a senha da sua conta.'],criar:['Criar conta','Depois de criar, confirme o e-mail e espere a autorização de quem administra o sistema.'],
    verificar:['Confirme seu e-mail',`Enviamos uma mensagem para ${dados.email}. Abra, clique no link e volte aqui. Se não encontrar, veja no spam.`],
    aguardar:['Aguardando autorização',`Seu pedido foi enviado com o e-mail ${dados.email}. Assim que for autorizado, esta tela abre sozinha.`]}[t];
  const form=t=='entrar'||t=='criar';
  $('n_t').textContent=T[0];$('n_s').textContent=T[1];$('n_form').hidden=!form;$('n_l_nome').hidden=t!='criar';
  $('n_senha').autocomplete=t=='criar'?'new-password':'current-password';$('n_dica').hidden=t!='criar';
  $('n_ir').textContent=T[0];$('n_troca').textContent=t=='criar'?'Já tenho conta':'Criar conta';$('n_esqueci').hidden=t!='entrar';
  $('n_espera').hidden=form||t=='abrindo';$('n_reenviar').hidden=t!='verificar';$('n_ver').hidden=t!='verificar';
  $('n_msg').textContent='';$('n_msg').className='ruim';if(form)$(t=='criar'?'n_nome':'n_email').focus();
}
const recado=(t,bom)=>{$('n_msg').textContent=t;$('n_msg').className=bom?'bom':'ruim'};
const tentar=async(b,fn)=>{if(b.disabled)return;b.disabled=true;recado('');try{await fn()}catch(e){recado(ERROS[e.code]||'Não deu certo. Confira a internet e tente de novo.')}finally{b.disabled=false}};
$('n_form').onsubmit=ev=>{
  ev.preventDefault();const email=$('n_email').value.trim().toLowerCase(),senha=$('n_senha').value,nome=$('n_nome').value.trim().slice(0,60);
  if(tela=='criar'&&!nome){recado('Preencha seu nome.');$('n_nome').focus();return}
  if(!email){recado('Preencha o e-mail.');$('n_email').focus();return}
  if(tela=='criar'&&senha.length<10){recado('A senha precisa ter pelo menos 10 caracteres.');$('n_senha').focus();return}
  if(!senha){recado('Preencha a senha.');$('n_senha').focus();return}
  tentar($('n_ir'),async()=>{
    if(tela=='criar'){
      const c=await fb.createUserWithEmailAndPassword(auth,email,senha);
      await fb.updateProfile(c.user,{displayName:nome});await fb.sendEmailVerification(c.user);
    }else await fb.signInWithEmailAndPassword(auth,email,senha);
    $('n_senha').value='';
  });
};
$('n_troca').onclick=()=>entrada(tela=='criar'?'entrar':'criar');
$('n_esqueci').onclick=()=>{
  const email=$('n_email').value.trim().toLowerCase();if(!email){recado('Preencha o e-mail e clique de novo.');$('n_email').focus();return}
  tentar($('n_esqueci'),async()=>{await fb.sendPasswordResetEmail(auth,email);recado('Se houver uma conta com esse e-mail, você vai receber o link para criar outra senha.',true)});
};
$('n_reenviar').onclick=()=>tentar($('n_reenviar'),async()=>{await fb.sendEmailVerification(usuario);recado('Mensagem enviada de novo.',true)});
$('n_ver').onclick=()=>tentar($('n_ver'),async()=>{await usuario.reload();if(!usuario.emailVerified){recado('O e-mail ainda não foi confirmado.');return}await usuario.getIdToken(true);abrirConta()});
$('n_sair').onclick=()=>fb.signOut(auth);
$('sair').onclick=async()=>{
  enviar();
  const ok=await Promise.race([fb.waitForPendingWrites(banco).then(()=>true),new Promise(r=>setTimeout(r,2500,false))]);
  if(!ok&&!await perguntar({titulo:'Há alterações ainda não enviadas',texto:'Se sair agora, o que foi salvo sem internet neste computador será perdido.',sim:'Sair mesmo assim',nao:'Continuar aqui'}))return;
  await fb.signOut(auth);
};
$('trocarsenha').onclick=async()=>{try{await fb.sendPasswordResetEmail(auth,usuario.email);avisar(`Enviamos o link para ${usuario.email}.`)}catch(e){avisar(ERROS[e.code]||'Não foi possível enviar agora.')}};
// Ao sair ou perder a autorização, não fica cópia dos cadastros neste computador.
async function limparComputador(){
  pronto=false;clearTimeout(relogio);parar.forEach(f=>f());parar=[];
  try{localStorage.removeItem(CHAVE+'-local');localStorage.removeItem(CHAVE+'-copia')}catch{}
  try{await fb.terminate(banco);await fb.clearIndexedDbPersistence(banco)}catch{}
  location.reload();
}
function abrirConta(){
  parar.forEach(f=>f());parar=[];entrada('abrindo');
  const lento=setTimeout(()=>{if(tela=='abrindo')$('n_s').textContent='Está demorando. Confira a internet deste computador.'},8000);
  parar.push(()=>clearTimeout(lento),fb.onSnapshot(fb.collection(banco,'cadastros'),{includeMetadataChanges:true},snap=>{
    if(!pronto&&snap.metadata.fromCache&&snap.empty)return; // primeiro acesso: espera a resposta do servidor
    const mudou=aplicar(snap);pendente=snap.metadata.hasPendingWrites;estadoConta();
    if(!pronto){
      pronto=true;entrada('');for(const k of['entregadora','formato'])$(k).value=D[k];$('p_empresa').value=D.empresa;
      $('quem').textContent=usuario.displayName?`${usuario.displayName} · ${usuario.email}`:usuario.email;trocarAba('envio');verGestor();
    }else if(mudou)atualizarTela();
    if(!snap.metadata.fromCache&&!levou){levou=true;levarAntigos()}
  },e=>{
    if(e.code!='permission-denied'){recado('Não foi possível abrir os cadastros. Recarregue a página.');falhou(e);return}
    if(pronto)limparComputador();else aguardar();
  }));
  // O servidor não encerra uma conexão aberta quando o acesso é retirado; por isso a página acompanha a própria autorização.
  let tinha=false;
  parar.push(fb.onSnapshot(fb.doc(banco,'acesso',usuario.uid),{includeMetadataChanges:true},s=>{
    if(s.exists())tinha=true;else if(tinha&&!s.metadata.fromCache)limparComputador();
  },()=>{}));
}
let levou=false;
async function aguardar(){
  entrada('aguardar',{email:usuario.email});
  const meu=fb.doc(banco,'pedidos',usuario.uid);
  try{if(!(await fb.getDoc(meu)).exists())await fb.setDoc(meu,{nome:(usuario.displayName||'').slice(0,60),email:usuario.email,em:fb.serverTimestamp()})}
  catch{recado('Não consegui enviar o pedido. Confira a internet e recarregue a página.')}
  parar.push(fb.onSnapshot(fb.doc(banco,'acesso',usuario.uid),s=>{if(s.exists()&&!s.metadata.hasPendingWrites)abrirConta()},()=>{}));
}
// Quem administra vê os pedidos e as contas autorizadas. Quem decide isso é a regra do servidor.
async function verGestor(){
  try{await fb.getDoc(fb.doc(banco,'gestor','eu'))}catch{return}
  gestor=true;$('contas').hidden=false;
  const quem=d=>{const x=d.data();return`${x.nome||'Sem nome'} · ${x.email}`},erro=()=>avisar('Não foi possível concluir. Confira a internet.');
  parar.push(fb.onSnapshot(fb.collection(banco,'pedidos'),s=>{
    $('a_ped').replaceChildren(...s.docs.map(d=>item(quem(d),botao('Autorizar',()=>{
      const x=d.data(),b=fb.writeBatch(banco);b.set(fb.doc(banco,'acesso',d.id),{nome:x.nome||'',email:x.email,em:fb.serverTimestamp()});b.delete(d.ref);b.commit().then(()=>avisar(`${x.nome||x.email} já pode usar.`),erro);
    }),botao('Recusar',()=>fb.deleteDoc(d.ref).catch(erro)))));
    if(s.empty)$('a_ped').append(el('p','Nenhum pedido esperando.','nota'));
    const b=$('abas').querySelector('[data-aba=ajustes]');b.querySelector('.conta')?.remove();if(s.size){const c=el('span',String(s.size),'conta');c.setAttribute('aria-label',`${s.size} pedidos de acesso`);b.append(c)}
  },()=>{}),fb.onSnapshot(fb.collection(banco,'acesso'),s=>{
    $('a_ok').replaceChildren(...s.docs.map(d=>item(quem(d),botao('Tirar acesso',async()=>{
      if(await perguntar({titulo:'Tirar o acesso?',texto:`${quem(d)} deixa de ver os cadastros.`,sim:'Tirar acesso',nao:'Cancelar'}))fb.deleteDoc(d.ref).catch(erro);
    }))));if(s.empty)$('a_ok').append(el('p','Só você, por enquanto.','nota'));
  },()=>{}));
}
function iniciarConta(){
  fb=window.FB;const ap=fb.initializeApp(NUVEM.config);
  auth=fb.initializeAuth(ap,{persistence:[fb.indexedDBLocalPersistence,fb.browserLocalPersistence]});auth.languageCode='pt-BR';
  banco=fb.initializeFirestore(ap,{localCache:fb.persistentLocalCache({tabManager:fb.persistentMultipleTabManager()})});
  if(NUVEM.simulador){fb.connectAuthEmulator(auth,'http://127.0.0.1:'+NUVEM.simulador.auth,{disableWarnings:true});fb.connectFirestoreEmulator(banco,'127.0.0.1',NUVEM.simulador.banco)}
  $('conta').hidden=false;$('sinc').hidden=false;
  $('notacopia').textContent='Os cadastros ficam na conta do setor e aparecem em qualquer computador depois do login. Salve uma cópia por mês, por garantia.';
  $('inicio').querySelector('b').textContent='Falta o remetente.';
  entrada('abrindo');
  fb.onAuthStateChanged(auth,u=>{
    const antes=usuario;usuario=u;
    if(!u){if(antes)limparComputador();else entrada('entrar');return}
    if(antes?.uid==u.uid)return;
    u.emailVerified?abrirConta():entrada('verificar',{email:u.email});
  });
}
