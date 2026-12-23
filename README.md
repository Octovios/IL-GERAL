# Etiquetas IL

Etiquetas de envio (rodoviária, avião, Correios, casa de apoio, retirada e portador), comprovante de entrega e cadastro de clientes.

Endereço: https://octovios.github.io/IL-GERAL/

Os cadastros ficam só no navegador de quem usa. Nunca coloque neste repositório a cópia dos cadastros (`cadastros-etiquetas-*.json`), DC-e ou dados de clientes: ele é público.

Para alterar: edite `src/modelo.html`, `src/estilo.css` ou `src/app.js` e rode `python3 src/montar.py`, que gera o `index.html`. A fonte Figtree usa a licença em `src/fonte-LICENCA.txt`.

## Login (Firebase)

- `src/firebase.json`: `null` = sem login; com o objeto `firebaseConfig` do projeto, o site passa a exigir conta. Esse objeto não é segredo: quem protege os dados é `firestore.rules`, publicado no painel do Firebase com o e-mail do gestor (não salve o e-mail aqui).
- `src/firebase.min.js` vem de `src/nuvem.entrada.js`: `npm i firebase esbuild && npx esbuild src/nuvem.entrada.js --bundle --minify --format=iife --target=chrome100,firefox100,safari15 --legal-comments=none --outfile=src/firebase.min.js`.
