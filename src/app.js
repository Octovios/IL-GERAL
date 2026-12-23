const LOGO='/*LOGO*/';
const PADRAO=/*PADRAO*/;
// Controle do cadastro compartilhado (rede.js); null = só neste navegador.
let M=null;
const $=i=>document.getElementById(i);
const CAMPOS=['doc','vol','envio','nome','end','cep','cid','rem','faixa','ref','tel'];
const CADASTRO=['nome','doc','end','cep','cid','envio','rem','tel'];
const CHAVE='etiquetas-il';

// ---------- memória ----------
const TIPOS=['envio','apoio','retirada'];
const NOMES={envio:'Rodoviária, avião, Correios',apoio:'Casa de apoio',retirada:'Retirada'};
let D=structuredClone(PADRAO);
function lerM(){try{const m=JSON.parse(localStorage.getItem(CHAVE+'-rede'));M=m?.pc&&m.em&&m.fora?m:null}catch{M=null}}
function carregar(bruto){
  const s=JSON.parse(bruto);if(!s||typeof s!='object')throw 0;
  const n={...structuredClone(PADRAO),...s};
  for(const k of['filiais','clientes','transp','portador','apoio'])if(!Array.isArray(n[k]))n[k]=[];
  // Dados antigos podem não ter todos os remetentes ou campos.
  n.rems=Object.fromEntries(Object.entries(PADRAO.rems).map(([k,v])=>[k,{...v,...s.rems?.[k]}]));
  D=n;
}
{
  let s=null;
  try{s=localStorage.getItem(CHAVE);if(s)carregar(s)}
  // Se o conteúdo estiver danificado, guarda uma cópia em vez de gravar por cima.
  catch{try{if(s)localStorage.setItem(CHAVE+'-danificado',s)}catch{}}
  lerM();
}
let persistiu=false;
function guardar(){
  if(M){anotarMudancas();if(!salvarLocal())return false;agendarRede();return true}
  try{localStorage.setItem(CHAVE,JSON.stringify(D))}
  catch{$('erro').textContent='Este navegador não está deixando salvar os cadastros. Use "Salvar cópia" em Ajustes.';return false}
  // Pede ao navegador para não apagar estes dados quando faltar espaço.
  if(!persistiu){persistiu=true;navigator.storage?.persisted?.().then(p=>p||navigator.storage.persist()).catch(()=>{})}
  return true;
}
// Outra janela do sistema salvou algo: recarrega para uma não apagar o que a outra gravou.
addEventListener('storage',e=>{
  if(e.key!=CHAVE||!e.newValue)return;
  try{carregar(e.newValue)}catch{return}
  lerM();if(M)tirarSombra();
  juntarApoio();
  if(!$('clientes_aba').hidden)telaClientes();else if(!$('ajustes_aba').hidden)ajustes();else if(!$('portador_aba').hidden)linhasPortador();else desenhar();
});
const simples=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
// Nome da cidade sempre por extenso, com "- UF" preso à última palavra.
const cidade=s=>String(s||'').trim().replace(/^VIT[\w.]*\s+(?:DA\s+|D[A.]?\s+)?CONQ[\w.]*/i,'Vitória da Conquista').replace(/\s*-\s*([A-Za-z]{2})\.?$/,' - $1');
const inteiro=(v,min)=>Math.max(min,Math.min(999,parseInt(v,10)||min));
const ficha=e=>Object.fromEntries(CADASTRO.map(k=>[k,e[k]||'']));

// ---------- CPF, CNPJ e CEP ----------
const limpo=s=>String(s||'').toUpperCase().replace(/[^0-9A-Z*]/g,'');
const digito=(s,pesos)=>{const r=pesos.reduce((t,p,i)=>t+p*(s.charCodeAt(i)-48),0)%11;return r<2?0:11-r};
function docValido(s){
  s=limpo(s);
  if(/^(.)\1+$/.test(s))return false;
  if(/^\d{11}$/.test(s))return digito(s,[10,9,8,7,6,5,4,3,2])==s[9]&&digito(s,[11,10,9,8,7,6,5,4,3,2])==s[10];
  const p=[5,4,3,2,9,8,7,6,5,4,3,2];
  return/^[0-9A-Z]{12}\d\d$/.test(s)&&digito(s,p)==s[12]&&digito(s,[6,...p])==s[13];
}
function docFormatado(s){
  const n=limpo(s);
  if(/^\d{11}$/.test(n))return n.replace(/(...)(...)(...)(..)/,'$1.$2.$3-$4');
  if(/^[0-9A-Z]{12}\d\d$/.test(n))return n.replace(/(..)(...)(...)(....)(..)/,'$1.$2.$3/$4-$5');
  return String(s||'').trim();
}
const combina=(doc,mascara)=>{const a=limpo(doc),b=limpo(mascara);return!!b&&a.length==b.length&&[...b].every((c,i)=>c=='*'||c==a[i])};
const rotulo=d=>limpo(d).length==14?'CNPJ':'CPF';
const cepFormatado=s=>{const n=String(s||'').replace(/\D/g,'');return n.length==8?n.slice(0,5)+'-'+n.slice(5):String(s||'').trim()};

// ---------- fila de etiquetas ----------
let lista=[],atual=0,modo='etq';
// tipo: "envio" (transportadora ou Correios), "apoio" (casa de apoio) ou "retirada". Os dois últimos não têm DC-e nem remetente.
const nova=o=>({tipo:'envio',tel:'',nome:'',doc:'',end:'',cep:'',cid:'',envio:'',rem:'pf',vol:1,faixa:'',ref:'',mascara:'',prot:'',filial:'',salvo:false,impressa:false,...o});
// Cliente salvo: "tipo" é a forma de envio usada por último.
const pessoa=c=>({tipo:TIPOS.includes(c.tipo)?c.tipo:'envio',...ficha(c),rem:c.rem||'pf'});
const vazia=e=>!e.impressa&&!['nome','doc','end','cep','cid','tel'].some(k=>e[k]);
function telFormatado(s){
  let n=String(s||'').replace(/\D/g,'');
  if(n.length>11&&n.startsWith('55'))n=n.slice(2);
  if((n.length==11||n.length==12)&&n[0]=='0')n=n.slice(1);
  return n.length==10||n.length==11?`(${n.slice(0,2)}) ${n.slice(2,-4)}-${n.slice(-4)}`:String(s||'').trim();
}
function situacao(e){
  if(e.tipo!='envio')return['',e.tipo=='apoio'&&/^\(\d\d\) 9\d{3}-/.test(telFormatado(e.tel))?'Confira o telefone: se for celular, falta um 9 depois do DDD.':''];
  if(!limpo(e.doc))return['ruim',e.mascara?`Cole o CPF completo. Na DC-e: ${e.mascara}`:'Falta o CPF ou CNPJ.'];
  if(!docValido(e.doc))return['ruim','CPF ou CNPJ inválido. Confira os números.'];
  if(e.mascara&&!combina(e.doc,e.mascara))return['ruim',`Este CPF não é o da DC-e (${e.mascara}). Pode ser de outro cliente.`];
  if(e.salvo)return['bom',e.filial?`Dados da filial ${e.filial}.`:'Cliente já cadastrado: CPF preenchido.'];
  return['bom',e.mascara?'CPF válido e igual ao da DC-e.':'Número válido.'];
}
function volumes(e){
  const n=inteiro(e.vol,1),f=e.faixa.replace(/\s/g,'');
  if(!f)return Array.from({length:n},(_,i)=>i+1);
  const s=new Set;
  for(const p of f.split(/[,;]/)){
    const m=p.match(/^(\d+)(?:[-a](\d+))?$/i);
    if(!m)return[];
    const a=+m[1],b=+(m[2]||m[1]);
    if(a<1||b>n||a>b)return[];
    for(let i=a;i<=b;i++)s.add(i);
  }
  return[...s].sort((a,b)=>a-b);
}
const FAIXA='"Só os volumes" não combina com a quantidade. Exemplo: 4-8.';
function pendencias(e){
  if(e.tipo!='envio'){
    const p=[];
    if(!e.nome.trim())p.push('Falta: nome.');
    if(e.tipo=='apoio'){if(!e.cid.trim())p.push('Falta: cidade.');if(!/^\(/.test(telFormatado(e.tel)))p.push('Falta o telefone com DDD.')}
    if(!volumes(e).length)p.push(FAIXA);
    return p;
  }
  if(!(D.rems[e.rem]||D.rems.pf).nome.trim()&&!vazia(e))return['Falta cadastrar o remetente. Carregue a cópia em Ajustes.'];
  if(modo=='comp'){
    if(vazia(e))return[];
    const p=[],[c,t]=situacao(e);
    if(c=='ruim')p.push(t);
    for(const[k,n]of[['nome','nome'],['end','endereço da entrega'],['cid','cidade']])if(!e[k].trim())p.push(`Falta: ${n}.`);
    return p;
  }
  const p=[],[c,t]=situacao(e),cep=e.cep.replace(/\D/g,'');
  if(c=='ruim')p.push(t);
  for(const[k,n]of[['nome','nome'],['cid','cidade'],['envio','envio (escolha a transportadora)']])if(!e[k].trim())p.push(`Falta: ${n}.`);
  if(/^(SEDEX|PAC)\b/.test(simples(e.envio))&&(!cep||!e.end.trim()))p.push('Pelos Correios, preencha endereço e CEP.');
  if(e.cep.trim()&&cep.length!=8)p.push('O CEP precisa ter 8 números.');
  if(!volumes(e).length)p.push(FAIXA);
  return p;
}
function incluir(novas){
  lista=lista.filter(e=>!vazia(e));
  atual=lista.length;lista.push(...novas);
  const ant=lista.filter(e=>e.impressa);
  if(ant.length>20){lista.splice(lista.indexOf(ant[0]),1);atual--}
  abrir(atual);
}
const deFilial=f=>nova({...ficha(f),tipo:'envio',filial:f.filial,salvo:true});
const deCliente=(c,tipo)=>nova({...pessoa(c),tipo:tipo||pessoa(c).tipo,salvo:true});

// ---------- clientes salvos ----------
const mesmo=(a,b)=>simples(a)==simples(b);
function acharSalvo(c){
  const d=limpo(c.doc);
  if(d){
    const x=D.clientes.find(x=>limpo(x.doc)==d);
    if(x)return x;
  }
  const l=D.clientes.filter(x=>mesmo(x.nome,c.nome)&&!(d&&x.doc)&&(!c.cid||!x.cid||mesmo(cidade(x.cid),cidade(c.cid))));
  return l.length==1?l[0]:l.find(x=>mesmo(x.cid,c.cid))||null;
}
// Junta os dados novos ao cadastro que já existe; campo vazio não apaga o que estava salvo.
function salvarCliente(c){
  c=pessoa({...c,nome:c.nome.trim(),doc:docFormatado(c.doc),cid:cidade(c.cid),cep:cepFormatado(c.cep),tel:telFormatado(c.tel)});
  const x=acharSalvo(c);
  if(!x){D.clientes.unshift(c);return'novo'}
  for(const k in c)if(c[k])x[k]=c[k];
  D.clientes.splice(D.clientes.indexOf(x),1);D.clientes.unshift(x);
  return'atualizado';
}
// Versões anteriores guardavam os clientes de casa de apoio em uma lista separada.
function juntarApoio(){
  if(!D.apoio.length)return;
  for(const c of[...D.apoio].reverse())if(c&&c.nome)salvarCliente({...nova(),...c,tipo:'apoio'});
  D.apoio=[];guardar();
}

// ---------- leitura da DC-e ----------
function extrair(texto){
  const t=texto.replace(/\s+/g,' ');
  const entre=(s,a,b)=>{const i=s.indexOf(a);if(i<0)return'';const r=s.slice(i+a.length),j=b?r.indexOf(b):-1;return(j<0?r:r.slice(0,j)).trim().replace(/\s*\.$/,'')};
  const r=entre(t,'IDENTIFICAÇÃO DO REMETENTE','IDENTIFICAÇÃO DO DESTINATÁRIO');
  const d=entre(t,'IDENTIFICAÇÃO DO DESTINATÁRIO','IDENTIFICAÇÃO DOS CORREIOS');
  const doc=entre(d,'IDOUTROS DEST.','NOME DESTINATÁRIO').replace(/\s/g,''),nome=entre(d,'NOME DESTINATÁRIO','CIDADE-UF DESTINATÁRIO');
  const cid=cidade(entre(d,'CIDADE-UF DESTINATÁRIO','ENDEREÇO DESTINATÁRIO'));
  const bruto=entre(d,'ENDEREÇO DESTINATÁRIO');
  if(!nome||!bruto)return null;
  // O PDF pode quebrar a linha no meio do CEP, por isso os espaços são aceitos.
  const RE=/[\s,-]*\bCEP\s*:?\s*((?:\d[\s.-]*){8})/i;
  const cep=(bruto.match(RE)||[])[1]||'';
  const end=bruto.replace(RE,'').replace(/[\s,.-]+$/,'').replace(/\bS\s*\/\s*N\b/gi,'S/N').replace(/,\s*([^,]+)$/,(m,b)=>/^(\d|S\/N)/i.test(b)?m:' - '+b);
  const prot=(t.match(/PROTOCOLO DE AUTORIZAÇÃO\D*(\d{10,})/)||[])[1]||'';
  const remDoc=entre(r,'IDOUTROS REMETENTE','NOME REMETENTE').replace(/\s/g,'');
  const rem=Object.keys(D.rems).find(k=>combina(D.rems[k].doc,remDoc))||'pf';
  const oculto=doc.includes('*');
  return{nome,end,cep:cepFormatado(cep),cid,rem,doc:oculto?'':docFormatado(doc),mascara:oculto?doc:'',prot};
}
// Completa com o cadastro quando os dígitos visíveis e o nome (ou o primeiro e o último nome) batem.
function completar(e){
  const alvo=e.mascara||e.doc,p=s=>simples(s).split(' ').filter((x,i,a)=>!i||i==a.length-1).join(' ');
  const acha=l=>{let a=l.filter(c=>combina(c.doc,alvo)&&p(c.nome)==p(e.nome));const x=a.filter(c=>simples(c.nome)==simples(e.nome));if(x.length)a=x;return a.length==1?a[0]:null};
  const f=acha(D.filiais);
  if(f)return{...deFilial(f),mascara:e.mascara,prot:e.prot};
  const c=acha(D.clientes);
  return nova(c?{...e,doc:c.doc,envio:c.envio,tel:c.tel||'',salvo:true}:e);
}
async function lerPdf(f){
  const tarefa=pdfjsLib.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,verbosity:0});
  try{
    const c=await(await(await tarefa.promise).getPage(1)).getTextContent();
    return extrair(c.items.map(i=>i.str).join(' '));
  }finally{tarefa.destroy()}
}
async function receber(arqs){
  const erros=[],novas=[];
  for(const f of arqs){
    try{
      const e=await lerPdf(f);
      if(!e)erros.push(`${f.name}: não encontrei os dados do destinatário. É o PDF da DC-e?`);
      else if(e.prot&&[...lista,...novas].some(x=>x.prot==e.prot))erros.push(`${f.name}: esta DC-e já está na lista de etiquetas.`);
      else novas.push(completar(e));
    }catch{erros.push(`${f.name}: não consegui abrir este PDF.`)}
  }
  trocarAba('envio');
  if(novas.length)incluir(novas);
  $('erro').textContent=erros.join('\n');
}

// ---------- desenho das etiquetas ----------
function el(tag,texto,classe){const x=document.createElement(tag);if(texto!=null)x.textContent=texto;if(classe)x.className=classe;return x}
function botao(texto,fn,apertado){const b=el('button',texto);b.type='button';if(apertado!=null)b.setAttribute('aria-pressed',apertado);b.onclick=fn;return b}
function logo(){const i=el('img');i.src=LOGO;i.alt='';return i}
// Aviso curto no canto da tela, com ação opcional (por exemplo, desfazer).
function avisar(texto,acao,fn){
  const t=el('div',null,'toast');t.append(el('span',texto));
  const some=()=>t.remove();
  if(acao)t.append(botao(acao,()=>{some();fn()}));
  $('avisos').append(t);while($('avisos').children.length>3)$('avisos').firstChild.remove();
  setTimeout(some,acao?9000:4500);
}
function excluir(l,x,nome,depois){
  const i=l.indexOf(x);if(i<0)return;
  if(M)marcarExcluido(l,x);
  l.splice(i,1);guardar();depois();
  avisar(`${nome} foi excluído.`,'Desfazer',()=>{l.splice(Math.min(i,l.length),0,x);guardar();depois()});
}
// Pergunta em uma janela própria. Devolve true/false ou, com "campo", o texto digitado (null se desistir).
let perguntando=false;
function perguntar({titulo,itens=[],texto,sim,nao='Voltar',campo}){
  if(perguntando)return Promise.resolve(campo!=null?null:false);
  perguntando=true;
  $('dlg_t').textContent=titulo;$('dlg_sim').textContent=sim;$('dlg_nao').textContent=nao;
  const c=[];let inp;
  if(texto)c.push(el('p',texto));
  if(itens.length){const u=el('ul');u.append(...itens.map(x=>el('li',x)));c.push(u)}
  if(campo!=null){const l=el('label',texto?'':titulo);inp=el('input');inp.id='dlg_i';inp.value=campo;l.append(inp);c.length=0;c.push(l)}
  $('dlg_c').replaceChildren(...c);
  const d=$('dlg');d.returnValue='nao';d.showModal();(inp||$('dlg_nao')).focus();inp?.select();
  return new Promise(ok=>d.addEventListener('close',()=>{perguntando=false;const s=d.returnValue=='sim';ok(inp?(s?inp.value.trim():null):s)},{once:true}));
}
// Enter no campo confirma, em vez de acionar o primeiro botão.
$('dlg').addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.id=='dlg_i'){e.preventDefault();$('dlg').close('sim')}});
// min: até quanto a letra desta linha pode diminuir antes de o texto quebrar.
function linha(rot,val,min=.5){const p=el('p',null,'cp um');p.dataset.min=min;p.append(el('u',rot+':'),el('span',val));return p}
function folhaSimples(e,v){
  const f=el('article',null,'folha'),t=el('div',null,'txt simp'),n=inteiro(e.vol,1);
  const um=s=>{const p=el('p',null,'um');p.dataset.min=.5;p.append(el('span',s));return p};
  t.append(logo(),um(D.empresa),el('p','Cliente: '+e.nome));
  if(e.tipo=='apoio'){
    const tel=um(telFormatado(e.tel));tel.classList.add('tel');
    t.append(um('Cidade: '+cidade(e.cid)),tel,el('p','Envio: casa de apoio'));
  }else t.append(um('Envio: retirada'));
  if(n>1)t.append(el('p',`VOL ${v}/${n}`,'vol'));
  f.append(t);return f;
}
function folha(e,v){
  if(e.tipo!='envio')return folhaSimples(e,v);
  const f=el('article',null,'folha'),t=el('div',null,'txt'),r=D.rems[e.rem]||D.rems.pf,cab=el('div',null,'rem'),n=inteiro(e.vol,1);
  cab.append(el('h3','Remetente:'),linha('Nome',r.nome),linha(rotulo(r.doc),docFormatado(r.doc)),linha('CEP',r.cep),linha('End.',r.end),linha('Bairro',r.bairro),linha('Cidade',cidade(r.cid)));
  t.append(cab,el('h3','Destinatário:'),linha('Nome',e.nome,.72),linha(rotulo(e.doc),docFormatado(e.doc)||e.mascara));
  if(e.end.trim())t.append(linha('End.',e.end,.8));
  if(e.cep.trim())t.append(linha('CEP',cepFormatado(e.cep)));
  t.append(linha('Cidade',cidade(e.cid)),linha('Envio',e.envio));
  if(n>1)t.append(el('p',`VOL ${v}/${n}`,'vol'));
  f.append(logo(),t);return f;
}
// Ajusta a letra para cada campo caber em uma linha e tudo caber na folha. Precisa estar visível na tela.
function ajustar(f){
  const t=f.querySelector('.txt,.cc'),passa=p=>{const s=p.lastChild;return s.scrollWidth>s.clientWidth};
  let k=1;const por=v=>f.style.setProperty('--k',k=v);
  const ls=[...t.querySelectorAll('.um')],iguais=ls.filter(p=>!p.closest('.rem')&&p.dataset.min!='0.8');
  while(k>.82&&iguais.some(passa))por(k-.02);
  for(const p of ls){
    let s=1;
    while(passa(p)&&s>+p.dataset.min)p.style.fontSize=(s-=.02)+'em';
    if(passa(p)){p.classList.remove('um');p.style.fontSize=Math.max(.85,+p.dataset.min)+'em'}
  }
  while((t.scrollHeight>t.clientHeight||t.matches('.cc')&&[...t.children].some(c=>c.scrollHeight>c.clientHeight+2))&&k>.45)por(k-.02);
}
// ---------- comprovante de entrega ----------
function comprovante(e,via){
  const a4=D.formato!='et',f=el('article',null,'comp '+(a4?'a4':'et')),c=el('div',null,'cc'),r=D.rems[e.rem]||D.rems.pf,d=new Date,n=inteiro(e.vol,1);
  const campo=(rot,val)=>{const p=el('p',null,'campo');p.append(el('b',rot+':'),val?el('span',val):el('i'));return p};
  const cx=s=>{const x=el('span');x.append(el('span',null,'cx'),s);return x};
  const topo=el('div',null,'topo'),tt=el('div');
  tt.append(el('h3','Comprovante de entrega'),el('p',(vazia(e)?'Emitido em ____/____/______':`Emitido em ${d.toLocaleDateString('pt-BR')}`)+(a4?` · ${via}`:'')));
  if(e.ref.trim())tt.append(el('p','Pedido ou nota: '+e.ref));
  if(e.prot)tt.append(el('p','Protocolo da DC-e: '+e.prot));
  topo.append(tt,logo());
  const parte=(t,o)=>{
    const x=el('div');x.append(el('h4',t));
    if(!o.nome.trim()){x.append(campo('Nome'),campo('CPF ou CNPJ'),campo('Endereço'),campo('Cidade'));return x}
    x.append(el('p',o.nome,'n'),el('p',`${rotulo(o.doc)}: ${docFormatado(o.doc)||o.mascara||''}`));
    if(o.end.trim())x.append(el('p',o.end));else x.append(campo('Endereço'));
    x.append(el('p',[o.cep.trim()&&'CEP '+cepFormatado(o.cep),cidade(o.cid)].filter(Boolean).join(' · ')));return x};
  const partes=el('div',null,'partes');
  partes.append(parte('Remetente',{...r,end:[r.end,r.bairro].filter(Boolean).join(' - ')}),parte('Destinatário',e));
  const g=el('div',null,'par');g.append(campo('Volumes',vazia(e)?'':String(n)));if(D.entregadora.trim())g.append(campo('Empresa de entregas',D.entregadora.trim()));
  const q=el('div',null,'receb');
  q.append(el('h4','Recebimento'),el('p',`Declaro que recebi ${vazia(e)||n>1?'os volumes indicados':'o volume indicado'} acima, com embalagem fechada e sem avaria aparente, salvo o que estiver anotado neste comprovante.`));
  q.append(campo('Nome legível'));
  const doc=el('p',null,'campo');doc.append(el('b','Documento (obrigatório):'),cx('RG'),cx('CPF'));
  if(a4){doc.append(el('span','Nº'),el('i'));q.append(doc)}else q.append(doc,campo('Nº do documento'));
  const fim=el('div',null,'assin');
  fim.append(el('p','Data'),el('p','Assinatura de quem recebeu'));
  q.append(fim);
  c.append(topo,partes,g,q);f.append(c);return f;
}
function folhasPortador(){
  const m=[];
  for(const b of D.portador){const n=inteiro(b.qtd,0);for(let i=1;i<=n;i++){const d=el('div',null,'meia');const nb=el('b','Filial '+b.nome);nb.style.fontSize=Math.min(8,150/(b.nome.length+7))+'cqw';d.append(logo(),nb,el('span',D.empresa),el('i',`VOL ${i}/${n}`));m.push(d)}}
  const fs=[];
  for(let i=0;i<m.length;i+=2){const f=el('article',null,'folha');f.append(...m.slice(i,i+2));fs.push(f)}
  return{fs,total:m.length};
}

// ---------- impressão ----------
let ocupado=false;
async function mandar(fs,papel='100mm 150mm'){
  if(ocupado)return false;ocupado=true;
  try{
    $('papel').textContent=`@page{size:${papel};margin:0}`;
    $('impressao').replaceChildren(...fs);
    await Promise.all([...$('impressao').querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));
    window.print();return true;
  }finally{ocupado=false}
}
const aImprimir=()=>{if(modo=='comp')return[lista[atual]];const p=lista.filter(e=>!e.impressa&&!vazia(e));return p.length?p:[lista[atual]]};
async function imprimir(quais){
  const p=quais.flatMap(e=>pendencias(e).map(t=>[e,`${e.nome||'Etiqueta sem nome'}: ${t}`]));
  if(p.length&&!await perguntar({titulo:'Confira antes de imprimir',itens:p.map(x=>x[1]),sim:'Imprimir mesmo assim',nao:'Voltar e corrigir'})){abrir(lista.indexOf(p[0][0]));return}
  const fs=[];
  for(const e of quais){
    if(modo=='comp'){
      for(const v of D.formato=='et'?['']:['1ª via: remetente','2ª via: destinatário']){const a=comprovante(e,v);$('previa').replaceChildren(a);ajustar(a);fs.push(a)}
      continue;
    }
    const a=folha(e,1);$('previa').replaceChildren(a);ajustar(a);
    for(const v of volumes(e)){const f=a.cloneNode(true),x=f.querySelector('.vol');if(x)x.textContent=`VOL ${v}/${inteiro(e.vol,1)}`;fs.push(f)}
  }
  if(!fs.length){desenhar();return}
  if(!await mandar(fs,modo=='comp'&&D.formato!='et'?'A4 portrait':'100mm 150mm'))return;
  let salvos=0;
  for(const e of quais){if(modo=='etq')e.impressa=true;if(lembrar(e)=='novo')salvos++}
  guardar();desenhar();
  $('previa').classList.remove('saiu');void $('previa').offsetWidth;$('previa').classList.add('saiu');
  avisar('Enviado para a impressão.'+(salvos==1?' Cliente salvo.':salvos?` ${salvos} clientes salvos.`:''));
}
// Salva o cliente ao imprimir, desde que os dados estejam consistentes.
function lembrar(e){
  if(e.filial||!e.nome.trim())return;
  if(e.tipo=='envio'&&(!docValido(e.doc)||(e.mascara&&!combina(e.doc,e.mascara))||D.filiais.some(f=>limpo(f.doc)==limpo(e.doc))))return;
  return salvarCliente(e);
}

// ---------- tela: envio ----------
// Na etiqueta de envio, confere o remetente dela; nas outras telas, se há algum cadastrado.
function temRemetente(){
  const e=lista[atual];
  if(!$('envio_aba').hidden&&e?.tipo=='envio')return!!(D.rems[e.rem]||D.rems.pf).nome.trim();
  return Object.values(D.rems).some(r=>r.nome.trim());
}
function desenhar(){
  if(!lista.length)return;
  $('inicio').hidden=temRemetente();
  const e=lista[atual];if(e.tipo!='envio')modo='etq';
  const f=modo=='comp'?comprovante(e,'1ª via: remetente'):folha(e,volumes(e)[0]||1);
  for(const b of $('modos').children)b.setAttribute('aria-pressed',b.dataset.modo==modo);
  $('op_comp').hidden=modo!='comp';
  $('previa').replaceChildren(f);if(!$('envio_aba').hidden)ajustar(f);
  $('filiais').replaceChildren(...D.filiais.map(x=>botao(x.filial,()=>incluir([deFilial(x)]),e.filial==x.filial)));
  $('salvarcliente').hidden=!!e.filial;
  $('envios').replaceChildren(...D.transp.map(n=>botao(n,()=>definir('envio',n),simples(n)==simples(e.envio))));
  if(e.envio.trim()&&!D.transp.some(n=>simples(n)==simples(e.envio)))$('envios').append(botao(`Salvar "${e.envio.trim()}" como atalho`,()=>{D.transp.push(e.envio.trim().toUpperCase());guardar();desenhar()}));
  $('fila').replaceChildren(...(lista.length<2?[]:lista.map((x,i)=>botao((x.impressa?'✓ ':pendencias(x).length?'! ':'')+(x.filial||x.nome||'Em branco')+(inteiro(x.vol,1)>1?` (${inteiro(x.vol,1)})`:''),()=>abrir(i),i==atual))));
  const[c,m]=situacao(e);$('aviso').textContent=m;$('aviso').className=c;
  const n=aImprimir().reduce((t,x)=>t+volumes(x).length,0);
  $('imprimir').textContent=e.impressa&&aImprimir()[0]==e?'Imprimir de novo':n==1?'Imprimir':`Imprimir ${n} etiquetas`;
  $('soesta').hidden=aImprimir().length<2&&aImprimir()[0]==e;$('soesta').textContent='Só esta';
  if(modo=='comp'){const t=lista.filter(x=>x.tipo=='envio'&&!vazia(x)).length;$('imprimir').textContent='Imprimir comprovante';$('soesta').hidden=t<2;$('soesta').textContent=`Todos da lista (${t})`}
}
function definir(c,v){lista[atual][c]=v;$(c).value=v;lista[atual].impressa=false;desenhar()}
function abrir(i){
  if(!lista.length)lista=[nova()];
  atual=Math.max(0,Math.min(i,lista.length-1));
  const e=lista[atual];
  $('sug').replaceChildren();
  // Mostra só os campos deste tipo; sem CPF, Volumes vai para o fim do formulário.
  for(const x of $('envio_aba').querySelectorAll('[data-t]'))x.hidden=!x.dataset.t.split(' ').includes(e.tipo);
  $(e.tipo=='envio'?'aviso':'faixa').closest('#aviso,label').before($('vol').parentNode);
  if(!$('envio_aba').hidden)marcarAba(e.tipo);
  $('rem').replaceChildren(...Object.entries(D.rems).map(([k,r])=>{const o=el('option',r.nome);o.value=k;return o}));
  for(const c of CAMPOS)$(c).value=e[c];
  desenhar();
  const foco=e.tipo!='envio'?$(e.nome?'vol':'nome'):situacao(e)[0]=='bom'?$('vol'):e.filial&&!e.nome?$('nome'):$('doc');
  if(!$('envio_aba').hidden){foco.focus();foco.select()}
}
for(const c of CAMPOS)$(c).addEventListener('input',()=>{
  const e=lista[atual];e[c]=$(c).value;if(c!='ref')e.impressa=false;if(c=='doc'&&!e.filial)e.salvo=false;desenhar();if(c=='nome')sugerir();
});
$('doc').addEventListener('change',()=>{$('doc').value=lista[atual].doc=docFormatado($('doc').value)});
$('cid').addEventListener('change',()=>{$('cid').value=lista[atual].cid=cidade($('cid').value)});
$('cep').addEventListener('change',()=>{$('cep').value=lista[atual].cep=cepFormatado($('cep').value)});
// Nos eventos "change" não se redesenha a tela: trocar os botões no meio de um clique faria o clique se perder.
$('tel').addEventListener('change',()=>{$('tel').value=lista[atual].tel=telFormatado($('tel').value)});
$('vol').addEventListener('change',()=>{$('vol').value=lista[atual].vol=inteiro($('vol').value,1)});
$('dados').addEventListener('submit',e=>e.preventDefault());
// Enter: do CPF vai para Volumes; nos outros campos, abre a próxima incompleta ou imprime.
$('dados').addEventListener('keydown',e=>{
  if(e.key!='Enter'||e.target.tagName=='BUTTON')return;
  e.preventDefault();
  const tipo=lista[atual].tipo;
  if(tipo!='envio'){
    const o=tipo=='apoio'?['nome','cid','tel','vol']:['nome','vol'],i=o.indexOf(e.target.id);
    if(i>=0&&i<o.length-1){$(o[i+1]).focus();$(o[i+1]).select();return}
  }
  if(e.target.id=='doc'){$('vol').focus();$('vol').select();return}
  const falta=aImprimir().find(x=>x!=lista[atual]&&pendencias(x).length);
  !pendencias(lista[atual]).length&&falta?abrir(lista.indexOf(falta)):imprimir(aImprimir());
});
function buscar(q,max,tipo){
  const s=simples(q),n=String(q).replace(/[^\dA-Za-z]/g,''),num=/^\d{3,}$/.test(n),r=[];
  for(const c of D.clientes){
    if(tipo&&pessoa(c).tipo!=tipo)continue;
    if(!s||simples(c.nome+' '+c.cid).includes(s)||(num&&(limpo(c.doc).includes(n)||String(c.tel||'').replace(/\D/g,'').includes(n))))r.push(c);
    if(r.length>=max)break;
  }
  return r;
}
const resumo=c=>[c.nome,cidade(c.cid),c.tel].filter(Boolean).join(' · ');
function acharCliente(){
  const q=$('busca').value.trim();
  $('achados').replaceChildren(...(q?buscar(q,8).map(c=>botao(resumo(c),()=>{$('busca').value='';acharCliente();incluir([deCliente(c,lista[atual].tipo)])})):[]));
  if(q&&!$('achados').children.length)$('achados').append(el('span','Nenhum cliente salvo com esse texto.'));
}
// Na casa de apoio e na retirada, sugere clientes salvos enquanto o nome é digitado.
function sugerir(){
  const e=lista[atual],q=e.nome.trim();
  $('sug').replaceChildren(...(e.tipo=='envio'||q.length<2?[]:buscar(q,4).filter(c=>simples(c.nome).includes(simples(q))).map(c=>botao(resumo(c),()=>{
    lista[atual]={...deCliente(c,e.tipo),vol:e.vol,faixa:e.faixa};abrir(atual);
  }))));
}
$('busca').addEventListener('input',acharCliente);
$('busca').addEventListener('keydown',e=>{if(e.key=='Enter')$('achados').querySelector('button')?.click()});
$('imprimir').onclick=()=>imprimir(aImprimir());
$('irinicio').onclick=()=>$('arqcopia').click();
$('digitarrem').onclick=()=>{const k=D.rems[lista[atual]?.rem]?lista[atual].rem:'pf';trocarAba('ajustes');$(`r_${k}_nome`).focus()};
$('soesta').onclick=()=>imprimir(modo=='comp'?lista.filter(x=>x.tipo=='envio'&&!vazia(x)):[lista[atual]]);
for(const b of $('modos').children)b.onclick=()=>{modo=b.dataset.modo;desenhar()};
for(const k of['entregadora','formato']){$(k).value=D[k];$(k).addEventListener('input',()=>{D[k]=$(k).value;guardar();desenhar()})}
$('nova').onclick=()=>incluir([nova({tipo:lista[atual].tipo})]);
$('tirar').onclick=()=>{lista.splice(atual,1);abrir(atual)};
$('salvarcliente').onclick=()=>{
  const e=lista[atual];
  if(!e.nome.trim()){avisar('Preencha o nome antes de salvar.');$('nome').focus();return}
  if(limpo(e.doc)&&!docValido(e.doc)||e.mascara&&e.doc&&!combina(e.doc,e.mascara)){avisar('Confira o CPF antes de salvar.');$('doc').focus();return}
  const s=salvarCliente(e);if(guardar())avisar(s=='novo'?'Cliente salvo.':'Cadastro do cliente atualizado.');
};
$('salvarfilial').onclick=async()=>{
  const e=lista[atual],n=await perguntar({titulo:'Nome do botão da filial',sim:'Salvar filial',nao:'Cancelar',campo:e.filial||e.cid.replace(/\s*-\s*\w\w$/,'')});
  if(!n)return;
  const i=D.filiais.findIndex(f=>mesmo(f.filial,n)),f={filial:n,...ficha({...e,doc:docFormatado(e.doc),cep:cepFormatado(e.cep)})};
  if(i>=0&&!mesmo(n,e.filial)&&!await perguntar({titulo:`Já existe a filial ${n}`,texto:'Quer substituir os dados dela por estes?',sim:'Substituir',nao:'Cancelar'}))return;
  i<0?D.filiais.push(f):Object.assign(D.filiais[i],f);
  e.filial=n;e.salvo=true;if(guardar())avisar(`Filial ${n} salva.`);desenhar();
};
$('arquivo').onchange=async e=>{const a=[...e.target.files];e.target.value='';await receber(a)};
addEventListener('dragover',e=>{e.preventDefault();$('solte').classList.add('sobre')});
addEventListener('dragleave',e=>{if(!e.relatedTarget)$('solte').classList.remove('sobre')});
addEventListener('drop',e=>{e.preventDefault();$('solte').classList.remove('sobre');if(e.dataTransfer.files.length)receber([...e.dataTransfer.files])});

// ---------- tela: portador ----------
function portador(){
  const{fs,total}=folhasPortador();
  $('p_previa').replaceChildren(...fs.slice(0,6));
  if(!total)$('p_previa').append(el('p','Informe a quantidade de alguma filial para ver as etiquetas.'));
  if(fs.length>6)$('p_previa').append(el('p',`E mais ${fs.length-6} folhas.`));
  $('p_imprimir').textContent=total?`Imprimir ${total} ${total==1?'volume':'volumes'} (${fs.length} ${fs.length==1?'folha':'folhas'})`:'Imprimir';
  $('p_imprimir').disabled=!total;
}
function linhasPortador(){
  $('linhas').replaceChildren(...D.portador.map((b,i)=>{
    const d=el('div',null,'linha'),n=el('input'),q=el('input');
    n.id='p_n'+i;n.value=b.nome;n.placeholder='Nome da filial';n.setAttribute('aria-label','Nome da filial');n.oninput=()=>{b.nome=n.value;guardar();portador()};
    q.id='p_q'+i;q.type='number';q.min=0;q.max=999;q.value=b.qtd;q.setAttribute('aria-label','Volumes para '+b.nome);
    q.onfocus=()=>q.select();q.oninput=()=>{b.qtd=inteiro(q.value,0);guardar();portador()};
    q.onkeydown=e=>{if(e.key=='Enter'){const p=$('p_q'+(i+1));p?p.focus():$('p_imprimir').focus();e.preventDefault()}};
    d.append(n,q,botao('Remover',()=>excluir(D.portador,b,b.nome||'Filial sem nome',linhasPortador)));return d;
  }));portador();
}
$('p_add').onclick=()=>{D.portador.push({nome:'',qtd:0});guardar();linhasPortador();$('p_n'+(D.portador.length-1)).focus()};
const todas=q=>{D.portador.forEach(b=>b.qtd=q);guardar();linhasPortador()};
$('p_zerar').onclick=()=>todas(0);
$('p_aplicar').onclick=()=>todas(inteiro($('p_todas').value,0));
$('p_empresa').value=D.empresa;$('p_empresa').oninput=()=>{D.empresa=$('p_empresa').value;guardar();portador()};
async function imprimirPortador(){
  const{fs}=folhasPortador();if(!fs.length)return;
  if(D.portador.some(b=>b.qtd>0&&!b.nome.trim())&&!await perguntar({titulo:'Há uma filial sem nome',texto:'A etiqueta dela sairá sem identificação.',sim:'Imprimir mesmo assim',nao:'Voltar e corrigir'}))return;
  if(await mandar(fs))avisar('Enviado para a impressão.');
}
$('p_imprimir').onclick=imprimirPortador;

// ---------- tela: ajustes e clientes ----------
function item(texto,...bs){const d=el('div',null,'linha');d.append(el('span',texto),...bs);return d}
// Lê o texto copiado da tela "Destinatários" do site. Só entra quem tem CPF/CNPJ seguido de CEP e cidade.
function lerDestinatarios(texto){
  const icone=/^(search|phone|call|smartphone|mail|email|edit|delete|close|add|home|place|person|group|editar|excluir|brasil|\w+_\w+)$/i;
  const t=texto.replace(/\r/g,'').replace(/[\u00a0\t]+/g,' '),ms=[...t.matchAll(/\b(?:CPF|CNPJ)\s*:\s*([\dA-Z.\/*-]+)/g)],bons=[],ruins=[];
  ms.forEach((m,i)=>{
    const linhas=s=>s.split('\n').map(x=>x.trim()).filter(x=>x&&!icone.test(x));
    const nome=(linhas(t.slice(i?ms[i-1].index+ms[i-1][0].length:0,m.index)).pop()||'').replace(/\s+/g,' ');
    const b=t.slice(m.index+m[0].length,ms[i+1]?.index).match(/CEP\s*:?\s*(\d{5}-?\d{3})([\s\S]*?)\/\s*([A-Z]{2})[ ]*(?:\n|$)/);
    if(!b)return;
    const resto=t.slice(m.index+m[0].length+b.index+b[0].length,ms[i+1]?.index),tel=(resto.match(/\(\d{2}\)\s*\d{4,5}-?\d{4}/)||[''])[0];
    if(!nome||!docValido(m[1])){ruins.push(nome||m[1]);return}
    const l=linhas(b[2]);let c=l.pop()||'';
    while(!/ - /.test(c)&&l.length)c=l.pop()+' '+c;
    const k=c.lastIndexOf(' - '),bairro=k<0?'':c.slice(0,k).trim(),cidade=c.slice(k<0?0:k+3).trim();
    const rua=l.join(', ').replace(/,\s*,/g,',').replace(/\bsem n[úu]mero\b/i,'S/N').replace(/\s+/g,' ');
    bons.push(ficha({nome,doc:docFormatado(m[1]),cep:cepFormatado(b[1]),end:rua+(bairro?' - '+bairro:''),cid:`${cidade} - ${b[3]}`,rem:'pf',tel:telFormatado(tel)}));
  });
  return{bons,ruins};
}
function importar(texto){
  const{bons,ruins}=lerDestinatarios(texto),porDoc=new Map(D.clientes.filter(c=>c.doc).map(c=>[limpo(c.doc),c])),semDoc=new Map(D.clientes.filter(c=>!c.doc).map(c=>[simples(c.nome+'|'+cidade(c.cid)),c]));
  const fixos=new Set([...D.filiais,...Object.values(D.rems)].map(x=>limpo(x.doc))),novos=new Map;let ja=0,rep=0,fil=0,tels=0;
  for(const c of bons){
    const d=limpo(c.doc);
    if(fixos.has(d))fil++;
    else if(porDoc.has(d)){ja++;const x=porDoc.get(d);if(!x.tel&&c.tel){x.tel=c.tel;tels++}}
    else if(novos.has(d)){rep++;const x=novos.get(d),y=c.end.length>x.end.length?c:x;y.tel=y.tel||x.tel||c.tel;novos.set(d,y)}
    else if(semDoc.has(simples(c.nome+'|'+cidade(c.cid)))){
      // Já estava salvo sem CPF (casa de apoio ou retirada): completa o que falta.
      const x=semDoc.get(simples(c.nome+'|'+cidade(c.cid)));ja++;for(const k of CADASTRO)if(!x[k]&&c[k])x[k]=c[k];porDoc.set(d,x);
    }
    else novos.set(d,c);
  }
  D.clientes.push(...[...novos.values()].map(pessoa));guardar();telaClientes();
  const r=[];
  if(!bons.length&&!ruins.length)r.push('Não encontrei destinatários nesse texto. Copie a tela Destinatários do site da DC-e.');
  else{
    r.push(`Clientes novos: ${novos.size}.`);
    if(ja)r.push(`Já estavam salvos: ${ja}.`+(tels?` Telefones acrescentados: ${tels}.`:''));
    if(rep)r.push(`Cadastros repetidos no site: ${rep}. Ficou o endereço mais completo.`);
    if(fil)r.push(`Já são filiais ou remetentes: ${fil}.`);
    if(ruins.length)r.push(`Não importados, com CPF ou CNPJ inválido: ${ruins.join(', ')}.`);
    $('c_cola').value='';
  }
  $('c_res').textContent=r.join('\n');
}
$('c_importar').onclick=()=>importar($('c_cola').value);
// Ao colar, importa direto, sem desenhar milhares de linhas no quadro.
$('c_cola').addEventListener('paste',e=>{const t=e.clipboardData?.getData('text/plain');if(t){e.preventDefault();importar(t)}});
let filtro='',mostrar=60;
function telaClientes(){
  const l=buscar($('c_busca').value,1e9,filtro).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
  $('c_filtros').replaceChildren(...[['','Todos'],...Object.entries(NOMES)].map(([k,n])=>botao(n,()=>{filtro=k;mostrar=60;telaClientes()},filtro==k)));
  $('c_total').textContent=l.length?`${l.length} ${l.length==1?'cliente':'clientes'}`:'';
  $('c_clientes').replaceChildren(...l.slice(0,mostrar).map(c=>{
    const t=pessoa(c).tipo,x=el('article',null,'ficha'),b=el('div');
    x.append(el('span',NOMES[t],'selo '+t),el('h3',c.nome));
    for(const s of[c.doc&&`${rotulo(c.doc)}: ${c.doc}`,c.tel,c.end,[c.cep&&'CEP '+c.cep,cidade(c.cid)].filter(Boolean).join(' · '),t!='apoio'&&c.envio&&'Envio: '+c.envio])if(s)x.append(el('p',s));
    b.append(botao('Fazer etiqueta',()=>{trocarAba(t);incluir([deCliente(c)])}),botao('Editar',()=>editarCliente(c)),botao('Excluir',()=>excluir(D.clientes,c,c.nome,telaClientes)));
    for(const k of b.children)k.setAttribute('aria-label',`${k.textContent}: ${c.nome}`);
    x.append(b);return x}));
  if(!l.length)$('c_clientes').append(el('p',D.clientes.length?'Nenhum cliente encontrado. Tente outro nome ou filtro.':'Nenhum cliente salvo ainda. Cadastre um, importe a lista do site da DC-e ou imprima uma etiqueta: o cliente é salvo sozinho.','vazio'));
  $('c_mais').hidden=l.length<=mostrar;
}
const K=['tipo','nome','tel','doc','cid','cep','end','envio'];
let editando=null;
function editarCliente(c){
  editando=c;const o=c?pessoa(c):pessoa({tipo:filtro});
  $('k_t').textContent=c?'Editar cliente':'Novo cliente';$('k_erro').textContent='';
  $('k_envios').replaceChildren(...D.transp.map(t=>{const x=el('option');x.value=t;return x}));
  for(const k of K)$('k_'+k).value=o[k];
  $('dlgcli').showModal();$('k_nome').focus();
}
$('k_form').addEventListener('submit',ev=>{
  ev.preventDefault();
  const v=Object.fromEntries(K.map(k=>[k,$('k_'+k).value.trim()])),falha=(k,t)=>{$('k_erro').textContent=t;$('k_'+k).focus()};
  v.doc=docFormatado(v.doc);v.tel=telFormatado(v.tel);v.cid=cidade(v.cid);v.cep=cepFormatado(v.cep);
  if(!v.nome)return falha('nome','Preencha o nome.');
  if(v.tel&&!/^\(/.test(v.tel))return falha('tel','O telefone precisa ter DDD e 8 ou 9 números.');
  if(v.doc&&!docValido(v.doc))return falha('doc','CPF ou CNPJ inválido. Confira os números.');
  if(v.cep&&!/^\d{5}-\d{3}$/.test(v.cep))return falha('cep','O CEP precisa ter 8 números.');
  if(v.tipo=='apoio'&&!v.tel)return falha('tel','Para casa de apoio, preencha o telefone: é por ele que ligam para o cliente.');
  if(v.tipo=='apoio'&&!v.cid)return falha('cid','Para casa de apoio, preencha a cidade.');
  const igual=D.clientes.find(x=>x!=editando&&(v.doc?limpo(x.doc)==limpo(v.doc):!x.doc&&mesmo(x.nome,v.nome)&&mesmo(cidade(x.cid),v.cid)));
  if(igual)return falha(v.doc?'doc':'nome',`Já existe um cadastro igual: ${igual.nome}.`);
  if(editando&&D.clientes.includes(editando))Object.assign(editando,v);else D.clientes.unshift(pessoa(v));
  const ok=guardar();$('dlgcli').close();telaClientes();if(ok)avisar(editando?'Cadastro atualizado.':'Cliente salvo.');
});
$('k_cancelar').onclick=()=>$('dlgcli').close();
$('c_novo').onclick=()=>editarCliente(null);
$('c_mais').onclick=()=>{mostrar+=60;telaClientes()};
$('c_site').onclick=()=>{$('c_res').textContent='';$('c_cola').value='';$('dlgsite').showModal();$('c_cola').focus()};
$('s_fechar').onclick=()=>$('dlgsite').close();
function ajustes(){
  $('c_filiais').replaceChildren(...D.filiais.map((f,i)=>item(`${f.filial} · ${f.nome||'falta o nome'} · ${f.envio||'falta o envio'}`,botao('Editar',()=>{trocarAba('envio');incluir([deFilial(f)])}),botao('Excluir',()=>excluir(D.filiais,f,'Filial '+f.filial,ajustes)))));
  $('c_transp').replaceChildren(...D.transp.map((n,i)=>item(n,botao('Subir',()=>{if(i){D.transp.splice(i-1,0,...D.transp.splice(i,1));guardar();ajustes()}}),botao('Excluir',()=>excluir(D.transp,n,n,ajustes)))));
  $('c_rems').replaceChildren(...Object.entries(D.rems).map(([k,r])=>{
    const g=el('div',null,'grade');g.style.marginBottom='20px';g.append(el('b',k=='pf'?'Envios para clientes':'Envios para filiais'));
    for(const[c,n,w]of[['nome','Nome',''],['doc','CPF ou CNPJ','m'],['cep','CEP','m'],['end','Endereço',''],['bairro','Bairro','m'],['cid','Cidade - UF','m']]){
      const l=el('label',n,w),i=el('input');i.id=`r_${k}_${c}`;i.value=r[c];i.oninput=()=>{r[c]=i.value;guardar()};i.onchange=()=>$('inicio').hidden=temRemetente();l.append(i);g.append(l);
    }return g}));
}
$('c_busca').oninput=()=>{mostrar=60;telaClientes()};
$('c_novat').onsubmit=e=>{e.preventDefault();const n=$('c_nomet').value.trim().toUpperCase();if(n&&!D.transp.some(t=>simples(t)==simples(n)))D.transp.push(n);$('c_nomet').value='';guardar();ajustes();$('c_nomet').focus()};
$('copia').onclick=()=>{
  const d=new Date,a=el('a'),{clientes,filiais,portador}=D,semId=l=>l.map(({id,em,o,...x})=>x);
  a.href=URL.createObjectURL(new Blob([JSON.stringify({tipo:CHAVE,...D,clientes:semId(clientes),filiais:semId(filiais),portador:semId(portador)},null,1)],{type:'application/json'}));
  a.download=`cadastros-etiquetas-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);try{localStorage.setItem(CHAVE+'-copia',Date.now())}catch{}
  estadoCopia();avisar('Cópia salva na pasta de downloads.');
};
// Mostra há quantos dias a última cópia foi salva neste navegador.
function estadoCopia(){
  let q=0;try{q=+localStorage.getItem(CHAVE+'-copia')||0}catch{}
  const d=q?Math.floor((new Date().setHours(0,0,0,0)-new Date(q).setHours(0,0,0,0))/864e5):-1,tem=D.clientes.length+D.filiais.length>0;
  $('copiastatus').textContent=d<0?'Nenhuma cópia de segurança salva. Clique para salvar.':`Última cópia: ${d<1?'hoje':d==1?'ontem':`há ${d} dias`}. Clique para salvar outra.`;
  $('copiastatus').classList.toggle('velha',tem&&(M?d>45:d<0||d>7));
}
$('copiastatus').onclick=()=>$('copia').click();
// Junta outros cadastros aos atuais sem apagar nada. Quando os dois têm o mesmo campo, "vale" diz se fica o que chega.
function juntarCadastros(n,vale){
  const txt=o=>Object.fromEntries(Object.entries(o||{}).map(([k,v])=>[k,String(v??'')])),arr=x=>Array.isArray(x)?x:[];
  const por=(x,y)=>{for(const k in y)if(y[k]&&(vale||!x[k]))x[k]=y[k]};
  const nc=c=>simples(c.nome+'|'+cidade(c.cid)),docs=new Map,nomes=new Map,novos=[];
  const anotar=c=>{if(limpo(c.doc))docs.set(limpo(c.doc),c);const x=nomes.get(nc(c));if(!x||x.doc)nomes.set(nc(c),c)};
  D.clientes.forEach(anotar);
  const apoio=arr(n.apoio).map(txt).map(c=>({...c,tipo:'apoio'}));
  for(const o of[...arr(n.clientes).map(txt),...apoio]){
    if(!o.nome)continue;
    const c=pessoa(o),m=nomes.get(nc(c)),x=docs.get(limpo(c.doc))||(m&&!(limpo(m.doc)&&limpo(c.doc))?m:null);
    if(x)por(x,c);else{novos.push(c);anotar(c)}
  }
  D.clientes.unshift(...novos);
  for(const o of arr(n.filiais).map(txt)){
    const f={filial:o.filial||o.cid||'Filial',...ficha(o)},x=D.filiais.find(y=>mesmo(y.filial,f.filial));
    x?por(x,f):D.filiais.push(f);
  }
  for(const t of arr(n.transp).map(String))if(!D.transp.some(x=>mesmo(x,t)))D.transp.push(t);
  for(const b of arr(n.portador).map(txt))if(!D.portador.some(x=>mesmo(x.nome,b.nome)))D.portador.push({nome:b.nome||'',qtd:0});
  for(const k in D.rems)if(n.rems?.[k])por(D.rems[k],Object.fromEntries(Object.keys(D.rems[k]).map(c=>[c,txt(n.rems[k])[c]||''])));
  if(typeof n.entregadora=='string'&&n.entregadora&&(vale||!D.entregadora))$('entregadora').value=D.entregadora=n.entregadora;
}
$('arqcopia').onchange=async ev=>{
  const f=ev.target.files[0];if(!f)return;
  try{
    const n=JSON.parse(await f.text());if(n.tipo!=CHAVE)throw 0;
    juntarCadastros(n,true);
    if(guardar())avisar(`Cadastros carregados: ${D.clientes.length} clientes e ${D.filiais.length} filiais.`);$('erro').textContent='';
    ajustes();desenhar();$('inicio').hidden=temRemetente();estadoCopia();
  }catch{$('erro').textContent=`${f.name}: este arquivo não é uma cópia dos cadastros.`}
  ev.target.value='';
};

// ---------- abas ----------
const TITULOS={
  envio:['Rodoviária, avião e Correios','Solte a DC-e, escolha uma filial ou busque um cliente. O resto se preenche sozinho.'],
  apoio:['Casa de apoio','Sem DC-e e sem CPF. O telefone sai na etiqueta para ligarem para o cliente na cidade.'],
  retirada:['Retirada','Para quem vem buscar aqui. Basta o nome do cliente.'],
  portador:['Portador das filiais','Informe as quantidades do dia e imprima tudo de uma vez.'],
  clientes:['Clientes','Todos os clientes salvos, de qualquer tipo de envio. Quem você imprime entra aqui sozinho.'],
  ajustes:['Ajustes','Cópia de segurança, filiais, transportadoras e remetentes.']};
function marcarAba(a){
  for(const b of $('abas').children)b.setAttribute('aria-pressed',b.dataset.aba==a);
  $('titulo').textContent=TITULOS[a][0];$('sub').textContent=TITULOS[a][1];
}
function trocarAba(a){
  const etq=TIPOS.includes(a),telas={envio_aba:etq,portador_aba:a=='portador',clientes_aba:a=='clientes',ajustes_aba:a=='ajustes'};
  for(const[k,v]of Object.entries(telas)){$(k).hidden=!v;$(k).classList.remove('entra');if(v){void $(k).offsetWidth;$(k).classList.add('entra')}}
  $('erro').textContent='';$('busca').value='';$('achados').replaceChildren();marcarAba(a);$('inicio').hidden=temRemetente();
  if(etq){
    // Volta à última etiqueta deste tipo que ainda não foi impressa; se não houver, abre uma nova.
    const i=lista[atual]?.tipo==a?atual:lista.findLastIndex(e=>e.tipo==a&&!e.impressa);
    i>=0?abrir(i):incluir([nova({tipo:a})]);
  }else if(a=='portador'){linhasPortador();$('p_q0')?.focus()}
  else if(a=='clientes'){mostrar=60;telaClientes()}
  else ajustes();
}
for(const b of $('abas').children)b.onclick=()=>trocarAba(b.dataset.aba);
addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()=='p'){e.preventDefault();if(document.querySelector('dialog[open]'))return;if(!$('envio_aba').hidden)imprimir(aImprimir());else if(!$('portador_aba').hidden)imprimirPortador()}
});
// Onda no ponto do clique. Fica fora quando a pessoa pede menos movimento no sistema.
addEventListener('pointerdown',e=>{
  const b=e.target.closest?.('button,.botao');
  if(!b||b.disabled||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const q=b.getBoundingClientRect(),t=2*Math.hypot(q.width,q.height),o=el('span',null,'onda');
  o.style.cssText=`width:${t}px;height:${t}px;left:${e.clientX-q.left-t/2}px;top:${e.clientY-q.top-t/2}px`;
  b.append(o);setTimeout(()=>o.remove(),450);
});
/*CODIGO_REDE*/
$('marca').src=LOGO;
estadoCopia();
juntarApoio();trocarAba('envio');iniciarRede();
if(location.protocol=='https:'||location.hostname=='localhost'||location.hostname=='127.0.0.1')navigator.serviceWorker?.register('sw.js').catch(()=>{});

