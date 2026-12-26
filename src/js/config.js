// Constantes usadas em todo o sistema.

// scripts/montar.js troca as duas marcas pelo logo e pelo conteúdo de padrao.json.
const LOGO = '/*LOGO*/';
/** @type {Cadastros} */
const PADRAO = '/*PADRAO*/';
// Controle do cadastro compartilhado (rede.js); null = só neste navegador.
let controle = null;
const $ = (i) => document.getElementById(i);
const CAMPOS = ['doc', 'vol', 'envio', 'nome', 'end', 'cep', 'cid', 'rem', 'faixa', 'ref', 'tel'];
const CAMPOS_CADASTRO = ['nome', 'doc', 'end', 'cep', 'cid', 'envio', 'rem', 'tel'];
const CHAVE = 'etiquetas-il';

const TIPOS = ['envio', 'apoio', 'retirada'];
const NOMES = { envio: 'Rodoviária, avião, Correios', apoio: 'Casa de apoio', retirada: 'Retirada' };
