# Do brief ao Story Map

Para manter links estáveis e ativar só o projeto solicitado, consulte o [ADL Manager](manager.md). Use `node adl.mjs manager iniciar` após verificar o ambiente.

Entregue ao agente o caminho da pasta [agentes/](../agentes/AGENTS.md) e a tarefa. Para evoluir o plano, consulte [objetos e relações](objetos.md). Para administrar a instalação, consulte [atualização e recuperação](recuperacao.md).

Use este roteiro quando a pessoa pedir um projeto novo com visão, Papéis, Jobs, Jornadas, Passos e Stories. O modelo e as instruções desta página cobrem a gravação e a conferência pela CLI. O checkout local completo usa Node.js 22.13 ou posterior, Python 3, PostgreSQL e o runtime preparado em `runtime/metanoiadocs-lab/`.

## Escreva a primeira fatia

| Pergunta | Skill | No plano |
| --- | --- | --- |
| O que muda para quem, e por quê? | [adl-produto](../skills/adl-produto/SKILL.md) | `visao` |
| Quem tenta avançar, em que situação, com qual necessidade? | [adl-necessidades](../skills/adl-necessidades/SKILL.md) | `papeis` e `jobs` |
| Onde o percurso começa e termina? | [adl-jornadas](../skills/adl-jornadas/SKILL.md) | `jornadas` |
| O que a pessoa faz, como sabemos que funcionou e o que basta para testar? | [adl-stories](../skills/adl-stories/SKILL.md) | `passos` e `stories` dentro de cada Jornada |

Escolha uma Jornada que responda à pergunta do brief. Comece com o necessário para que a pessoa consiga percorrê-la do início ao fim. Use `hipotese` no Papel ou no Job para apontar uma dúvida concreta quando a visão for a única fonte. Nos exemplos de aceite, escreva contexto, ação e resultado observável. Marque `recorteMinimo` nas Stories que juntas permitem o primeiro ensaio.

## Crie e revise no Lab

Defina `KIT` com o caminho do kit. Trabalhe na pasta do projeto novo, fora do kit. Confira se o projeto já existe com `node "$KIT/adl.mjs" projeto status` antes de criar. Se estiver usando o ZIP pela primeira vez, siga a [instalação do release](release-adl.md#instale-e-confira).

```sh
node "$KIT/adl.mjs" projeto modelo > plano-adl.json
# Substitua o exemplo pelo conteúdo do brief, conservando o formato JSON.
node "$KIT/adl.mjs" projeto validar plano-adl.json
node "$KIT/adl.mjs" projeto novo meu-projeto "Meu projeto" "$PWD" plano-adl.json
```

O comando confere os vínculos antes de criar a base. A saída JSON traz a visão editável, a galeria de Jobs com filtro por Papel e os links de cada Jornada no Story Map, em Camadas e no recorte mínimo. No navegador, compare a necessidade e o Papel em Camadas, e confira o recorte e o aceite no Story Map. Se o ambiente tiver só terminal, use a revisão e as contagens da saída, confira a Story com `wiki context` e entregue os links para a revisão visual.

Os documentos e as fichas ficam no Design Lab. Para evoluir um projeto existente, reabra suas páginas e registros conforme o [workflow](workflow.md). Se a criação parar depois do cadastro, use `node "$KIT/adl.mjs" projeto iniciar meu-projeto` com o mesmo `ADL_HOME` para retomá-la. Para preparar o runtime ou resolver erros de inicialização, consulte o [roteiro de provisionamento](../skills/adl-novo-projeto/references/provisionamento.md). Se ainda não houver planejamento para gravar, `projeto novo` aceita os três primeiros argumentos e prepara uma base vazia.

## Formato das fichas

- `visao` é o texto Markdown do documento **Visão do produto**. Use parágrafos separados por `\n\n` no JSON.
- Cada ficha tem `id` e `titulo`. Comece o ID com uma letra minúscula e use letras minúsculas, números e hífens. Os IDs são únicos por tipo em todo o plano, inclusive os Passos e as Stories.
- Papel pede `descricao`. Job pede `situacao`, `necessidade` e `papeis` com um ou mais IDs de Papel. Ambos aceitam `hipotese`.
- Jornada pede `papel`, `job`, `gatilho`, `resultado` e `passos` em ordem. O Papel indicado precisa estar ligado ao Job. `descricao` e `desvios` são opcionais. Use `desvios` para descrever exceções e retornos no corpo da Jornada.
- Passo pede `resultado` e `stories` em ordem. `descricao` é opcional. Story pede `aceite` e `recorteMinimo` (`true` ou `false`) e aceita `descricao` e `regra`. Cada Jornada precisa ter pelo menos uma Story no recorte.

## Retome pelo link da Story

Use `primeiraStoryDoRecorte` da saída, ou abra outra Story no Lab e copie o link. O contexto liga a Story, a Jornada e a visão de origem para quem assume o trabalho.

```sh
node "$KIT/adl.mjs" wiki context "$LINK_DA_STORY"
```

Para conferir a retomada do planejamento, verifique se `context` devolve o aceite e a visão a partir do link. Numa Story recém-criada, `checkpoint: null` indica que ainda não há resultado registrado. Quando houver um teste ou investigação para registrar, siga o [fluxo de memória da wiki](wiki.md) para guardar as evidências, o resultado e a próxima ação.

## Corrija o aceite de uma Story existente

Abra o contexto pelo link direto da Story. Confira `project`, `story.id` e o aceite atual. Copie a `revision` para `REVISAO` e escreva o novo exemplo em `aceite.txt` (texto UTF-8).

```sh
node "$KIT/adl.mjs" wiki context "$LINK_DA_STORY"
node "$KIT/adl.mjs" wiki aceite "$LINK_DA_STORY" aceite.txt --revisao "$REVISAO"
node "$KIT/adl.mjs" wiki context "$LINK_DA_STORY"
```

Se o kit estiver só para leitura, envie o novo exemplo por stdin.

```sh
printf '%s\n' "$NOVO_ACEITE" |
  node "$KIT/adl.mjs" wiki aceite "$LINK_DA_STORY" - --revisao "$REVISAO"
```

O comando devolve em JSON a revisão, o link da ficha, o aceite salvo e `changed`. Se a revisão mudou, reabra a Story e confira o aceite atual antes de reenviar. A alteração acontece na ficha existente. A edição de `plano-adl.json` só prepara uma nova importação.

## Status das Stories

Com o link direto da Story, consulte as opções do projeto e confira `project`, `story.title`, `story.status` e `revision`. Para conhecer só o catálogo, use a origem do projeto no lugar do link em `listar` ou `criar`.

```sh
node "$KIT/adl.mjs" wiki status listar "$LINK_DA_STORY"
```

Escolha um nome em `statuses`. Se o projeto precisar de outra etapa, crie a opção. Neste exemplo, 4 é a revisão lida e 5 é a revisão devolvida pela criação. Substitua pelos valores reais a cada comando.

```sh
node "$KIT/adl.mjs" wiki status criar "$LINK_DA_STORY" "Em teste de uso" --revisao 4
node "$KIT/adl.mjs" wiki status atribuir "$LINK_DA_STORY" "Em teste de uso" --revisao 5
node "$KIT/adl.mjs" wiki context "$LINK_DA_STORY"
```

Também é possível atribuir pelo `status.id` devolvido na criação. O ID acompanha a opção quando alguém muda seu nome. Criar um nome existente ou repetir uma atribuição na revisão atual devolve `changed: false`. Se a revisão mudar, releia a ficha e confira a edição concorrente antes de tentar novamente. Para retirar a seleção da Story, use `wiki status limpar "$LINK_DA_STORY" --revisao N` com a última revisão.

A contagem de `listar` inclui cada Story ativa uma vez no projeto. `unassigned` conta as que estão sem status. Abra `storyMap` e `camadas` do recibo quando a Story tiver Passo e Jornada. Confira a ficha e filtre pelo nome na jornada. O filtro mostra as opções usadas no recorte visível. Criar uma opção só a disponibiliza para atribuição.

Se a CLI indicar versão incompatível, confira o registro com `python3 "$KIT/scripts/metanoia.py" status`. Use o mesmo `ADL_HOME` da criação. Atualize a instância identificada com `python3 "$KIT/scripts/metanoia.py" sync --only ID-DO-PROJETO` e recarregue a página.
