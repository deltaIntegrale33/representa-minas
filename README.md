# Representa Minas

Portal independente para consultar as candidaturas de Minas Gerais nas eleições de 2026. O projeto não tem vínculo com órgãos eleitorais.

Na página inicial, pesquise pelo nome completo ou pelo nome de urna, com ou sem acentos. Para explorar um cargo, escolha um dos quatro grupos. A listagem começa com os eleitos. Selecione **Todos** para incluir as demais situações eleitorais.

Em **Ver detalhes**, consulte o resultado eleitoral, a votação por município e os links declarados pela candidatura, quando disponíveis. O link de retorno preserva a pesquisa ou os filtros e a página de resultados.

## Cobertura dos dados

O portal utiliza uma cópia dos [dados abertos do Tribunal Superior Eleitoral](https://dadosabertos.tse.jus.br/). Os números abaixo descrevem os arquivos desta versão. A atualização é manual.

| Grupo | Candidaturas | Classificadas como eleitas |
| --- | ---: | ---: |
| Governo de Minas, incluindo vice | 22 | 2 |
| Senado, apenas titulares | 18 | 2 |
| Câmara dos Deputados | 756 | 53 |
| Assembleia Legislativa de Minas Gerais | 998 | 77 |
| **Total** | **1.794** | **134** |

As contagens representam candidaturas. Governador e vice aparecem separadamente. As candidaturas a primeiro e segundo suplente do Senado ficam fora desta versão. O filtro **Suplentes** identifica o resultado eleitoral nos registros incluídos.

- Há 1.793 candidaturas com foto, 1.331 com links e 1.680 com registros de votação.
- A votação é agrupada por município a partir das zonas eleitorais. O portal apresenta separadamente votos nominais registrados e votos nominais válidos. A ausência de registros não significa votação zero.
- O filtro **Eleitos** reúne os resultados indicados como `ELEITO`, eleição por quociente partidário e eleição por média. Registros sem resultado informado ficam em **Outras situações**.
- Os links externos foram declarados pelas candidaturas e podem mudar ou ficar indisponíveis.


## Organização do projeto

| Caminho | Função |
| --- | --- |
| [index.html](index.html) | Busca geral, seleção de cargos e conteúdo educativo |
| [candidatos.html](candidatos.html) | Filtros e listagem com 20 resultados por página |
| [candidato.html](candidato.html) | Página compartilhada de detalhes, identificada pelo cargo e pelo ID da candidatura |
| [assets/css](assets/css/) | Estilos compartilhados, estilos de cada página e acessibilidade |
| [assets/js](assets/js/) | Busca, cartões, filtros, fotos, votação, redes sociais e preferências de leitura |
| [assets/img](assets/img/) | Identidade visual e fotos das candidaturas |
| [dados](dados/) | Cadastros, índices e arquivos de votação em JSON |
| [scripts](scripts/) | Verificação e importação dos arquivos do TSE |

