# Migração para TypeScript

Esta é a cópia de estudo, no ramo `typescript`. O site no ar usa o ramo `main` e não muda com o que for feito aqui.

A conversão é feita um arquivo por vez. O sistema continua funcionando a cada passo, porque a montagem aceita `.js` e `.ts` misturados.

## Preparar

1. Instale o [Node.js](https://nodejs.org) 22 ou mais novo, o [Git](https://git-scm.com) e o [VS Code](https://code.visualstudio.com).
2. Baixe a cópia e instale as dependências:

```bash
git clone -b typescript https://github.com/Octovios/IL-GERAL.git etiquetas-typescript
```

```bash
cd etiquetas-typescript
```

```bash
npm install
```

```bash
npx playwright install chromium
```

## Converter um arquivo

1. Troque a extensão, por exemplo `src/js/fila.js` para `src/js/fila.ts`.
2. Rode `npm run tipos` e veja a lista de erros. O VS Code sublinha os mesmos erros.
3. Diga o tipo de cada parâmetro até a lista ficar vazia.
4. Rode `npm run montar` e abra o `index.html` para ver funcionando.
5. Rode `npm test`. Se passar, salve com um commit.

O arquivo `src/js/formatos.ts` já está convertido e serve de exemplo. Os tipos dos dados (`Cliente`, `Filial`, `Etiqueta`) estão em `src/js/tipos.d.ts`.

## Ordem sugerida

| Ordem  | Arquivo                              | Erros ao começar | O que se aprende              |
| ------ | ------------------------------------ | ---------------- | ----------------------------- |
| Feito  | `formatos`                           | 17               | Parâmetros e retornos         |
| 1      | `fila`                               | 16               | Usar os tipos dos dados       |
| 2      | `dce`                                | 19               | Valores que podem não existir |
| 3      | `clientes`                           | 21               | Listas e buscas               |
| 4      | `importacao`                         | 23               | Textos e expressões regulares |
| 5      | `memoria`                            | 8                | Dados vindos de fora          |
| Depois | telas, `interface`, `juncao`, `rede` | 11 a 164         | Elementos da página           |

As telas podem esperar: na migração para React elas seriam reescritas. As regras, não.

## Dicas

- `Parameter 'e' implicitly has an 'any' type` pede o tipo do parâmetro: `(e)` vira `(e: Etiqueta)`.
- `Object is possibly 'undefined'` avisa que o valor pode não existir. Trate o caso com `if` ou `?.`.
- `Variable 'lista' implicitly has type 'any[]'`: diga o que a lista guarda, como em `let lista: Etiqueta[] = []`.
- `can't be used to index type` aparece em `e[k]`: o TypeScript precisa saber que `k` é um campo que existe. Declare `k` como `keyof Ficha`.
- Resolver um erro pode revelar outro. A lista sobe e desce antes de zerar.
- Evite `any`: ele desliga a verificação. Se o tipo for mesmo desconhecido, use `unknown`.
- Não use `import` nem `export` por enquanto. Os arquivos ainda dividem o mesmo escopo; isso muda na etapa do React.
- Se algo quebrar, `git restore src/js` desfaz as mudanças que ainda não viraram commit.

## Comandos

| Comando                 | O que faz                              |
| ----------------------- | -------------------------------------- |
| `npm run tipos`         | Confere os tipos uma vez               |
| `npm run acompanhar`    | Confere os tipos a cada arquivo salvo  |
| `npm run testar:regras` | Testa as regras em menos de um segundo |
| `npm test`              | Confere e testa tudo                   |
