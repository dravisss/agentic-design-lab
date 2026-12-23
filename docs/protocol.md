# Contrato local v1

Cada pasta de Lab tem um projeto. O diretório pode estar em .design-lab ou em outro lugar. Os exemplos partem do projeto registrado. Em modo portátil substitua `adl` por `node adl.mjs` dentro do Lab. O índice fica em `~/.agentic-design-lab/projects.json` ou sob `ADL_HOME`. A galeria responde em `/` e cada projeto em `/p/ID/`. O parâmetro `?section=slug` abre uma seção. `adl compare ID a b` gera um link para rodadas compatíveis. Os comandos são iguais para todos os harnesses. Saídas de dados são JSON em stdout. Falhas retornam código diferente de zero. Não use o texto do erro como API.

## 1. Ler e escrever

```sh
adl context
adl review --all
adl skills
adl scan /caminho/do/projeto
```

`inspect` apenas lista candidatos por nome. `scan` atualiza o inventário. Ambos ignoram caminhos ocultos, links simbólicos, dependências e várias pastas de build. Há limites de profundidade e quantidade. Nomes encontrados podem ser sensíveis. Confirme o conteúdo antes de compartilhar.

`context` traz produto, inventário, escolhas, rodadas, comentários abertos e 15 eventos recentes. `--section slug` restringe rodadas e comentários ao recorte de interesse em context e review. `review` acrescenta caminhos de origem, captura quando disponível e rodadas de resposta. Use state.json para ler o histórico completo. O agente pode gerar em qualquer pasta um JSON parcial como o seguinte.

```json
{
  "name": "Biblioteca do bairro",
  "vision": "Reencontrar um livro pela capa mesmo sem saber o nome.",
  "problem": "A busca atual exige palavras exatas.",
  "scope": "Reconstrução isolada com dados fictícios.",
  "principles": ["Voltar sem perder a posição"],
  "questions": ["Como comparar duas edições?"],
  "data": "Cada exemplar aponta para uma edição.",
  "shell": "Busca e detalhe compartilham a seleção.",
  "brand": "Lombadas contrastantes e títulos legíveis.",
  "tokens": {"paper":"#fcf8ee","ink":"#242424","space":"20px"},
  "references": [{"path":"src/catalog.tsx","note":"Componente observado no checkout local."}],
  "sections": [{"id":"busca","title":"Busca","task":"Abrir uma edição e voltar ao mesmo resultado."}]
}
```

```sh
adl document proposta.json "Localizei o catálogo e registrei a hipótese de busca visual"
```

Para stdin, substitua o arquivo por `-`. O comando mantém campos omitidos, mescla tokens por nome e insere ou atualiza seções por ID. Listas de perguntas, princípios e referências enviadas substituem a lista inteira. Releia context antes de mudar uma lista. IDs são permanentes, com 1 a 63 letras minúsculas ASCII, números ou hífens, começando com letra ou número. Sem exclusão implícita. product/ é derivado.

### Relacionar evidências e estudos

Cada seção aceita listas opcionais `screens` e `studies` com IDs existentes no catálogo. Omitir mantém os vínculos e enviar uma lista vazia remove os vínculos daquela lista. O campo opcional `gallery` abre uma categoria de Design (`screen`, `component`, `token`, `pattern` ou `brand`). Uma string vazia remove o atalho. A consulta de uma seção inclui comentários das telas, superfícies e componentes associados. O detalhe de uma investigação inclui as rodadas ativas de sua seção.

```sh
adl round busca indice "Índice" --html indice.html --study indice-legado
adl round busca sintese "Lista com índice" --src ./sintese --from lista --also-from indice --answers idA,idB
```

`--study` congela o ID e a URL original de um estudo vinculado. `--also-from` registra a segunda origem de uma combinação implementada pelo agente. Ambas precisam ser distintas e pertencer à seção. Os arquivos de origem ficam preservados.

Um HTML autocontido pode declarar `<meta name="adl-theme" content="3">` e ouvir mensagens do pai com `{kind:"adl-theme",theme:3}`. Os números correspondem ao campo numérico `theme` dos estudos de identidade. Verifique `event.source === parent` e aceite apenas índices conhecidos. O HTML precisa iniciar sozinho na identidade declarada. Trocas na prévia são temporárias. O comentário registra `context.previewTheme`. Para entregar uma variação, publique uma rodada com a identidade desejada incorporada ao arquivo.

## 2. Produzir versões

```sh
adl round busca lista "Lista de edições" --summary "A volta conserva a posição"
adl checkout lista ../ensaio-b
adl round busca capas "Capas maiores" --src ../ensaio-b --from lista
adl round busca legado "Referência existente" --html ../estudo.html
```

O projeto inicia com um componente simples de leitura da tarefa. Troque essa base pelo fluxo real. A demonstração de gravuras só é ativada por --demo. A entrada React é main.tsx, com elemento #root. CSS importado, TS, TSX, JS, JSON, SVG, imagens pequenas e fontes locais são admitidos. O compilador do kit incorpora React, React DOM e scheduler. O compilador reserva tokens.json para os tokens atuais e brief.json para name, vision, id, title e task da seção. Ambos são gerados na cópia compilada. Imports locais devem permanecer na pasta. Não copie a aplicação inteira. A compilação transpila TSX, sem validar tipos do projeto hospedeiro. O limite da pasta de origem é 350 arquivos e 12 MB. HTML deve ser autocontido. Para outras stacks, produza um recorte HTML independente ou uma representação React. O Lab não sobe automaticamente o backend da aplicação.

O iframe usa sandbox com scripts e bloqueia conexões externas pelo CSP. Revise as fontes usadas. Isso não constitui isolamento suficiente para rodar código hostil. O HTML exportado deve ser de confiança. O agente não deve introduzir segredos, telemetria ou dados pessoais.

Dê a cada elemento comentável um atributo data-node único e estável por registro. A captura automática é aproximada. Elementos canvas/SVG complexos podem exigir o trecho, coordenadas e inspeção da versão. O estado de revisão pode ser exposto como JSON em window.adlState e restaurado no evento adl:restore por event.detail. Use apenas o mínimo para reproduzir o gesto. Consulte templates/react/main.tsx. Sem esse contrato, o Lab recupera a versão e tenta o seletor.

## 3. Revisar e entregar

```sh
adl review
adl reply ID_DO_COMENTARIO "Preservei o grupo e alterei a abertura da ficha."
adl round busca c "Ficha lateral" --from lista --src ../ensaio-c --answers ID_1,ID_2
adl export c entrega.zip
```

Apenas comentários da seção podem ser ligados. O estado de resolução é humano. A escolha segue o escopo da versão, pode ser reaberta e não publica nada. A entrega usa o snapshot da rodada, não as fontes mutáveis. Inclui uma sinalização se o contexto mudou. O ZIP padrão exclui comentários e capturas. Use --review apenas para incluir a revisão pertinente conscientemente. O código, as referências e os dados congelados também podem conter informação interna.

## 4. Persistência

Um único processo escreve por vez por meio de .writing. Uma segunda gravação recebe erro e deve reler o estado. A interface protege operações com revisão. A CLI não é um sistema distribuído de mesclagem. Em caso de encerramento abrupto, preserve uma cópia, inspecione state.json, rounds/ e a existência de processos antes de remover um bloqueio abandonado. Cada rodada contém index.html, src/, product.json e round.json. Arquive o diretório inteiro para transportar a revisão entre máquinas. O .gitignore local evita versionar capturas por padrão. Revisar e selecionar arquivos é necessário antes de compartilhar. O servidor fica em loopback, sem autenticação para outros usuários locais. Não o exponha como serviço público.

## Biblioteca e engenharia reversa

Leia [o fluxo de inventário e transformação](library.md). Preserve o inventário da pessoa e a proveniência das capturas. Confira o escopo e use `adl inventory` e `adl library --section screens` no produto registrado. As skills adl-inventariar, adl-extrair, adl-relacionar e adl-catalogar orientam a adoção. Use adl-reestilizar, adl-auditar e adl-sincronizar ao transformar ou sincronizar o catálogo. Para os detalhes da CLI consulte o protocolo. Antes de compartilhar verifique se o recorte inclui código ou imagens privadas.

## Investigações

Use `adl resume ID` para localizar uma pergunta, `--section slug` para filtrar por seção ou tema e `--id slug` para abrir a nota com comentários pendentes. Acrescente `--all` para ver versões anteriores e comentários fechados. O índice é ordenado pela atualização mais recente. O contexto traz o índice e a biblioteca continua disponível separadamente.

O agente pode gravar com `adl remember arquivo.json --project ID` ou usar `-` para stdin. Exemplo de formato para um servidor local fictício.

```json
{
  "id":"retorno-busca","section":"busca","title":"Voltar à busca",
  "question":"O filtro sobrevive ao detalhe?",
  "finding":"A lista volta para a primeira página.",
  "open":"Ainda falta testar uma busca vazia.",
  "next":"Abra o terceiro resultado e volte pelo navegador.",
  "limits":"A URL guarda o termo e perde a rolagem.",
  "options":[{"title":"Lista","url":"http://localhost:3000/busca","observe":"Confira o termo ao voltar."}],
  "sources":[{"path":"http://localhost:3000/busca","note":"Protótipo local."}]
}
```

Cada gravação acrescenta uma versão em investigations, mantendo as anteriores. Uma atualização exige o campo numérico version atual e a mesma seção. O agente verifica os links no navegador. A CLI aceita HTTP(S) sem credenciais e fontes locais existentes sob a raiz do projeto. Imagens opcionais em options[].image usam PNG ou JPEG de até 4 MB relativo ao JSON ou à pasta corrente para stdin. Reutilize o nome de conteúdo de uma captura da versão anterior para preservá-la. Nenhum link é consultado automaticamente pela CLI. A URL `/p/ID/?investigation=slug` abre a investigação. Use `&v=1` para consultar uma versão. Nenhuma gravação escolhe uma rodada ou altera o produto.

## Foco e decisões na versão 0.4

`adl focus ID` combina o último recorte visitado com os dados atuais. O servidor guarda os parâmetros de navegação reconhecidos em `.focus.json` ao lado do estado, sem criar revisões. O último recorte gravado por uma aba ativa prevalece. Um foco vazio pede leitura de `context`. O foco indica o que estava aberto. Apenas um comentário ancorado registra o estado interno que o protótipo disponibiliza.

Em `document`, cada seção admite `role` (area, journey, study ou design), `order` inteiro e `primary` contido em `screens`. Uma jornada referencia telas. A área principal as organiza no mapa. Rodadas aceitam `--screen ID` da seção, com fallback para a tela principal ou a única tela de uma área. Use `--part nome` para aprovar uma parte de modo independente. Sem tela, os grupos de estudos separam escolhas da mesma seção. Leia os valores de `choices` como IDs de rodada, inclusive em projetos com chaves antigas.

Use `--parts origens.json` para documentar uma composição. Cada entrada contém um único ID de rodada ou estudo existente, o aspecto aproveitado e o motivo. O agente implementa a composição no código da nova rodada.

```json
[{"aspect":"Navegação","round":"v1","note":"Mantém o filtro ao voltar à lista."}]
```

Uma anotação em imagem guarda a identidade da captura, índice e coordenadas x, y, w e h normalizadas de 0 a 1. Uma região de tamanho zero representa um ponto. A intenção de preservar, experimentar ou evitar um detalhe permanece independente da escolha da versão.
