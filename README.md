# Etiquetas IL

> **Cópia de estudo em TypeScript.** O site no ar usa o ramo `main`. Comece pelo [guia da migração](docs/typescript.md).

Sistema web para o setor de envios: cria etiquetas térmicas e comprovantes de entrega a partir do PDF da DC-e e guarda o cadastro de clientes.

**[Abrir o sistema](https://octovios.github.io/IL-GERAL/)**

![Tela de envio com uma etiqueta pronta](docs/imagens/envio.png)

## O que faz

| Tela                            | Para que serve                                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Rodoviária, avião, Correios** | Lê o PDF da DC-e, preenche a etiqueta e imprime uma folha por volume. Também gera o comprovante de entrega em duas vias. |
| **Casa de apoio**               | Etiqueta com nome, cidade e telefone.                                                                                    |
| **Retirada**                    | Etiqueta só com o nome.                                                                                                  |
| **Portador das filiais**        | Etiquetas de volumes por filial, duas por folha.                                                                         |
| **Clientes**                    | Cadastro com busca, filtro e importação da lista do site da DC-e.                                                        |
| **Ajustes**                     | Filiais, transportadoras, remetentes, cópia de segurança e pasta da rede.                                                |

As etiquetas saem em 100 × 150 mm. O comprovante sai em A4 ou em 100 × 150 mm.

![Cadastro de clientes](docs/imagens/clientes.png)

## Dados e privacidade

- Os cadastros ficam no navegador e, se o setor quiser, em uma [pasta da rede da empresa](docs/pasta-da-rede.md). Nada é enviado para a internet, e a própria página bloqueia esse envio.
- Depois da primeira visita, funciona sem internet.
- Este repositório é público: nunca envie PDFs, cópias de segurança ou dados de clientes. As imagens e os testes usam dados fictícios.

## Desenvolvimento

Requer Node.js 20 ou mais novo.

```bash
npm install
npx playwright install chromium
npm run montar
npm test
```

| Comando             | O que faz                                                               |
| ------------------- | ----------------------------------------------------------------------- |
| `npm run montar`    | Gera o `index.html` a partir de `src/`                                  |
| `npm run formatar`  | Padroniza a formatação do código                                        |
| `npm run verificar` | Confere formatação, erros de código e se o `index.html` está atualizado |
| `npm run testar`    | Testa o sistema em um navegador de verdade                              |
| `npm test`          | Verifica e testa                                                        |

O `index.html` é gerado: edite os arquivos de `src/`, rode `npm run montar` e envie os dois juntos. O que entra no ramo `main` vai para o ar.

## Estrutura

```
src/
  js/            código, um arquivo por assunto
  estilos/       aparência das telas, das etiquetas e da impressão
  imagens/       logo
  fontes/        fonte Figtree e sua licença
  bibliotecas/   leitor de PDF (pdf.js) e sua licença
  pagina.html    esqueleto da página
  padrao.json    cadastro inicial, sem dados pessoais
scripts/         montagem do index.html
testes/          testes automáticos
docs/            documentação
icones/          ícones do aplicativo instalado
```

O `index.html`, o `sw.js`, o `manifest.webmanifest` e o `.nojekyll` ficam na raiz porque o GitHub Pages publica a partir dela.

## Documentação

- [Guia de uso](docs/guia-de-uso.md)
- [Pasta da rede](docs/pasta-da-rede.md)
- [Como o sistema funciona](docs/arquitetura.md)
- [Histórico de mudanças](CHANGELOG.md)

## Direitos

Código sem licença de uso aberta: todos os direitos reservados. O pdf.js (Apache 2.0) e a fonte Figtree (SIL OFL 1.1) seguem as próprias licenças, incluídas nas pastas deles.
