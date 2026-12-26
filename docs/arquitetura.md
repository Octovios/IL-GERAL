# Como o sistema funciona

É uma página única, sem servidor. `scripts/montar.js` junta tudo o que está em `src/` em um `index.html`, que funciona pela internet, sem conexão ou aberto direto do disco.

## Código

Os arquivos de `src/js` são reunidos na ordem definida em `scripts/montar.js` e dividem o mesmo escopo, sem `import`.

| Grupo   | Arquivos                                                                    |
| ------- | --------------------------------------------------------------------------- |
| Base    | `config`, `memoria`, `formatos`, `interface`                                |
| Regras  | `fila`, `clientes`, `dce`, `importacao`                                     |
| Papel   | `etiquetas`, `comprovante`, `impressao`                                     |
| Telas   | `tela-envio`, `tela-portador`, `tela-clientes`, `tela-ajustes`, `navegacao` |
| Rede    | `juncao`, `rede`                                                            |
| Partida | `inicio`                                                                    |

## Onde ficam os dados

| Local        | Chave                     | Conteúdo                                                  |
| ------------ | ------------------------- | --------------------------------------------------------- |
| localStorage | `etiquetas-il`            | Cadastros                                                 |
| localStorage | `etiquetas-il-rede`       | Identificação do computador e hora de cada mudança        |
| localStorage | `etiquetas-il-copia`      | Data da última cópia de segurança                         |
| localStorage | `etiquetas-il-danificado` | Cadastro que não pôde ser lido, guardado para recuperação |
| IndexedDB    | `etiquetas-il`            | Pasta da rede escolhida                                   |

Mudar essas chaves faria os computadores em uso perderem o cadastro.

## Pasta da rede

Cada computador grava apenas o próprio arquivo, `etiquetas-pc-<id>.json`, com todos os cadastros e a hora de cada mudança, e lê os arquivos dos outros a cada 4 segundos. Como ninguém grava no arquivo de outro, não há disputa. Em cada item vale a mudança mais recente; exclusões também são registradas, para o item não voltar.

## Decisões

- **Segurança:** a política da página (`Content-Security-Policy`) bloqueia conexões e formulários para fora. Textos digitados nunca são interpretados como HTML.
- **Impressão:** as medidas são proporcionais à largura da folha, então a prévia é igual ao papel. O tamanho do papel é definido na hora de imprimir.
- **Cliques:** os eventos `change` não redesenham a tela, porque trocar os botões no meio de um clique faria o clique se perder.
- **Sem conexão:** o `sw.js` busca a versão nova primeiro e usa a guardada quando não há internet.
