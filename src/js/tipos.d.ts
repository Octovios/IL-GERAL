// Formato dos dados do sistema. Só descreve: nada daqui vai para o index.html.

type TipoEnvio = 'envio' | 'apoio' | 'retirada';
type ChaveRemetente = 'pf' | 'pj';

interface Remetente {
  nome: string;
  doc: string;
  cep: string;
  end: string;
  bairro: string;
  cid: string;
}

// Campos que clientes, filiais e etiquetas têm em comum.
interface Ficha {
  nome: string;
  doc: string;
  end: string;
  cep: string;
  cid: string;
  envio: string;
  rem: ChaveRemetente;
  tel: string;
}

interface Cliente extends Ficha {
  tipo: TipoEnvio;
}

interface Filial extends Ficha {
  filial: string;
}

interface Etiqueta extends Ficha {
  tipo: TipoEnvio;
  vol: number | string;
  faixa: string;
  ref: string;
  mascara: string;
  prot: string;
  filial: string;
  salvo: boolean;
  impressa: boolean;
}

interface Portador {
  nome: string;
  qtd: number;
}

interface Cadastros {
  rems: Record<ChaveRemetente, Remetente>;
  transp: string[];
  filiais: Filial[];
  clientes: Cliente[];
  empresa: string;
  portador: Portador[];
  entregadora: string;
  formato: 'a4' | 'et';
}
