# Etiquetas IL

Etiquetas de envio (rodoviária, avião, Correios, casa de apoio, retirada e portador), comprovante de entrega e cadastro de clientes.

Endereço: https://octovios.github.io/IL-GERAL/

Os cadastros ficam no navegador de quem usa e, se a pessoa escolher, em uma pasta da rede da empresa (`src/rede.js`). Nunca coloque neste repositório a cópia dos cadastros (`cadastros-etiquetas-*.json`), os arquivos da pasta da rede (`etiquetas-pc-*.json`), DC-e ou dados de clientes: ele é público.

Para alterar: edite `src/modelo.html`, `src/estilo.css`, `src/app.js` ou `src/rede.js` e rode `python3 src/montar.py`, que gera o `index.html`. A fonte Figtree usa a licença em `src/fonte-LICENCA.txt`.
