# Retomar trabalho pela wiki do ADL

Para conectar um agente, consulte [modo pessoal e delegação por Story](delegacao.md). Um link sozinho autoriza consulta. Sem canal disponível, devolva uma proposta com referência e verificação pendente.


**Para passar só um link**, configure o processo MCP com `ADL_WIKI_READ_ONLY=1` e dê ao agente apenas esse servidor, sem terminal. A sessão oferece cinco ferramentas de consulta. Abra `adl_story_context` e use os argumentos de `resume.openCheckpoint` e `resume.openSnapshots` com `adl_read_source`. Confira as versões, os limites e o próximo teste. Para autorizar uma edição, abra outra sessão com uma tarefa explícita e as ferramentas necessárias. O modo de leitura restringe esse processo MCP. A CLI e outros clientes mantêm suas próprias permissões.


Com o [ADL Manager](manager.md), copie o link da barra e use a origem retornada em `manager status` para o processo MCP. Os perfis têm hosts diferentes. O link direto antigo em 127.0.0.1 continua disponível enquanto a instância estiver ativa. Preserve o mesmo ADL_HOME nos dois processos.

## Descobrir, documentar e retomar

1. Peça ao ADL a skill indicada para a tarefa. Abra a instrução recomendada e o contexto da Story. O catálogo usa o [workflow do kit](workflow.md).
   Se a Story trouxer um trabalho de retomada e uma página de memória indicada, registre o checkpoint nessa página. Isso mantém a memória do trabalho ligada à decisão vigente.
2. Leia a página da wiki ligada à Story e abra cada fonte que sustenta o resultado. O comando de fonte devolve a versão lida. Use essa versão ao gravar.
3. Salve o checkpoint. Informe o resultado, os limites, a próxima ação, a página da wiki e as fontes. O servidor cria uma página nativa de memória sob a página indicada e atualiza o vínculo **Checkpoint mais recente** na Story e na página da wiki. As versões das fontes ficam guardadas no momento do registro.
4. Use **Pedir revisão** para marcar o checkpoint vigente como pronto. A solicitação e sua autoria ficam na ficha. A decisão vigente continua sob a responsabilidade de quem revisa.
5. Para passar o trabalho, envie só o link da Story. O próximo agente abre o contexto, recupera a próxima ação e pode ler o checkpoint pelo seu ID com `adl_read_source` ou `adl wiki source`. Para reabrir a versão da evidência guardada naquele momento, passe também o ID do checkpoint ao abrir a fonte.

Quando uma evidência contradiz uma decisão, registre o ponto de divergência e a fonte no checkpoint. Use a decisão vigente para orientar o trabalho enquanto a escolha estiver em revisão.

## CLI

```sh
node adl.mjs wiki skills "$ORIGEM" "preciso retomar o trabalho"
node adl.mjs wiki skill "$ORIGEM" adl-retomar
node adl.mjs wiki context "$LINK_DA_STORY"
node adl.mjs wiki source "$LINK_DA_STORY" "$ID_DA_PROVA"
node adl.mjs wiki checkpoint "$LINK_DA_STORY" checkpoint.json
node adl.mjs wiki source "$LINK_DA_STORY" "$ID_DA_PROVA" --checkpoint "$ID_DO_CHECKPOINT"
node adl.mjs wiki review "$LINK_DA_STORY" "$ID_DO_CHECKPOINT"
```

Consulte `story.status` com `wiki context` no terminal. Use [Status das Stories](comecar-adl.md#status-das-stories) para listar as opções, criar, atribuir ou limpar pela CLI.

Para corrigir o exemplo de aceite da ficha pelo terminal, use `wiki aceite`. O [guia do Story Map](comecar-adl.md#corrija-o-aceite-de-uma-story-existente) mostra como usar a revisão lida em `context`.

Em `checkpoint.json`, use `requestId` (UUID criado para a tentativa), `revision` (de `context`), `topicId`, `result`, `limits`, `next` e `sources`. Cada fonte tem `id` e `version` devolvidos por `source`. Reenvie o mesmo conteúdo com o mesmo `requestId` se perder a resposta. Se o ADL apontar revisão divergente, releia o contexto e a fonte antes de montar a próxima tentativa.

Ao retomar, use `source` com `--checkpoint` quando precisar citar o que o agente anterior viu. Leia `text` na resposta e guarde o identificador `snapshot` para revisão.

## MCP local

Configure o servidor stdio para iniciar:

```sh
node /caminho/do/kit/adl.mjs wiki mcp "$ORIGEM"
```

O cliente precisa executar o processo na máquina do Lab. O conector usa o SDK do servidor em `runtime/metanoiadocs-lab/server/`. O comando `projeto verificar` mostra o runtime em uso e as dependências que faltam. As ferramentas são `adl_skills`, `adl_read_skill`, `adl_story_context`, `adl_read_source`, `adl_save_checkpoint` e `adl_request_review`. A origem de revisão permite ensaiar uma segunda sessão.

Em `adl_read_source`, informe `story`, `source` e `checkpoint` para reabrir a versão guardada. Ao consultar pelo terminal, o sandbox do harness precisa permitir alcançar a porta local do projeto. Se essa origem ou o MCP estiver indisponível, informe o bloqueio e solicite acesso à instância.

Para um ensaio com escopo reduzido, defina `ADL_WIKI_STORY` com o ID da Story e `ADL_WIKI_SOURCES` com os IDs das páginas de memória e evidências permitidas, separados por vírgula. Use um perfil de agente com apenas esse MCP para a tarefa.

## Planejamento no mesmo servidor

Na sessão de projeto, use também `adl_objects`, `adl_update_acceptance` e `adl_story_status`. Veja [operações e campos](objetos.md). Se o operador restringiu a sessão a uma Story ou lista de fontes, essas três ferramentas ficam indisponíveis. Para começar sem uma instância, consulte [criação por MCP](mcp-bootstrap.md).

O piloto atende clientes locais. Os dois perfis de demonstração servem para verificar a passagem de trabalho. Para equipes remotas, faltam contas individuais e controle de acesso por membro.

## O que fica congelado

Novos checkpoints guardam em `storyFields` o Passo, a regra, o aceite e os identificadores de release e status da Story de origem. Ao abrir uma fonte com `--checkpoint`, confira `text` e `fields`. Para uma Jornada, `fields.minimum` contém as Stories do recorte naquele momento. Para uma Story ligada, os campos seguem o formato de `storyFields`. Compare com `wiki source` sem checkpoint para verificar mudanças. Registros anteriores preservam o texto que já tinham. Não deduza a regra histórica a partir da atual.

## Recuperar uma decisão e suas provas

Na ficha da Story, abra **Decisões e evidências**. Um checkpoint descreve uma passagem de trabalho. A memória temporal guarda propostas, execuções e respostas humanas. Uma observação, mesmo repetida, não altera a regra da Story.

No Studio Flora, abra a Story de confirmação da reserva. Para uma comparação reproduzível, ligue a página de decisão e uma prova pública distinta antes de propor. A prova pode ser o resultado de um teste da agenda. Confira o corpo inteiro da prova, a regra de partida, a execução e quem vai receber o conteúdo. Se houver uma entrevista privada, selecione localmente só o trecho liberado, retire os contatos e mantenha a nota original fora do Lab compartilhado. Cancelar antes do envio não cria um registro.

### Consultar pelo terminal ou MCP

```sh
node adl.mjs wiki memoria "$LINK_DA_STORY"
node adl.mjs wiki memoria "$LINK_DA_STORY" --em 2026-01-05T18:00:00Z
node adl.mjs wiki memoria "$LINK_DA_STORY" --em 2026-01-05T18:00:00Z --conhecido-em 2026-01-05T18:00:00Z
```

- `--em` escolhe a data de vigência. `--conhecido-em` limita a consulta aos registros disponíveis até aquele instante. Uma decisão tomada na segunda e registrada na terça aparece na retrospectiva de segunda, mas não no que o Lab sabia ao final daquele dia.
- `current` é a decisão aceita que se aplica à data, ou `null` se não há conclusão disponível. Em caso de datas de vigência iguais prevalece a aprovação mais recente. `history` inclui respostas aceitas, recusadas ou devolvidas. `proposals` agrupa os ensaios, inclusive propostas pendentes. `impacts` aponta vínculos atuais para conferência. `pending` contém o encaminhamento da decisão vigente.
- `wiki context` e `adl_story_context` incluem `memory` no modo local. No MCP, passe `story`, `at` e `knownAt` para reproduzir os filtros. O aceite e as relações da ficha são atuais. Use `observations[].rule`, `accept` e `source` para distinguir o que foi observado na época. Cite os IDs e as versões. Não trate uma lacuna como aprovação.
- O MCP oferece consulta, sem poder de decisão. Em sessões com `ADL_WIKI_SOURCES`, inclua a página canônica e **todas** as provas do grupo para ver a conclusão. O canal delegado de tarefa continua com o recorte próprio. O histórico local não é entregue implicitamente por um convite remoto.

### Registrar e decidir

```sh
node adl.mjs wiki memoria --help
node adl.mjs wiki context "$LINK_DE_REVISAO"
node adl.mjs wiki source "$LINK_DE_REVISAO" flora-teste
node adl.mjs wiki memoria propor "$LINK_DE_REVISAO" proposta.json
node adl.mjs wiki memoria "$LINK_DA_STORY"
node adl.mjs wiki memoria decidir "$LINK_DA_STORY" resposta.json
node adl.mjs wiki memoria "$LINK_DA_STORY"
```

Use os modelos JSON da ajuda. Para a mesma Story, substitua a origem pela `origemRevisao` de `node adl.mjs projeto status` ao montar `LINK_DE_REVISAO`. A execução por agente exige esse perfil e o campo `agent` com o nome declarado do executor. O autor é o perfil autenticado do Lab. Esses perfis locais pressupõem ambiente confiável. Um agente sem autorização para decidir deve operar apenas pelo MCP de leitura ou pelo canal delegado, sem shell.

Em `proposta.json`, informe `revision`, um novo UUID em `requestId`, `topicId` da página em `topics`, `source` com o par `id` e `version` da prova, `commit` com a revisão ou identificação reproduzível do teste, `observed` e `proposal`. A prova é uma cópia do corpo em Markdown da página, com texto compartilhável de 1 a 12.000 caracteres, além do trecho opcional `excerpt`. Os filtros de contatos e credenciais são auxiliares. Revise o texto antes de enviar. Novas execuções com o mesmo texto de proposta na mesma versão da página, com a mesma regra e aceite da Story, se juntam à proposta pendente. Para repetir um envio sem duplicá-lo, mantenha UUID e conteúdo idênticos.

Em `resposta.json`, quem conduz o produto usa a origem principal, a revisão atual, outro UUID, `proposalId`, `action` (`accepted`, `rejected` ou `returned`), `decision`, `reason`, `validFrom` com fuso e, se aplicável, `next`. Se a página canônica, a regra ou o aceite mudou, devolva a proposta e compare com a nova versão. A aprovação registra a orientação. Mude a regra, o aceite e os objetos afetados separadamente, após revisão.

### Levar um recorte para fora do Lab

```sh
node adl.mjs wiki memoria exportar "$LINK_DA_STORY" ./memoria-reserva
```

Use uma pasta nova. Abra `README.md` e siga os links relativos para cada proposta, resposta e prova. O `manifest.json` contém IDs, versões, datas, autoria e a lista de arquivos. A exportação contém a Story e as observações autorizadas, sem o restante das páginas de origem. Se uma prova perder a visibilidade, o grupo deixa de aparecer nas novas leituras. Uma decisão superada não volta a valer por esse motivo. Cópias já exportadas continuam sob responsabilidade de quem as recebeu. O [backup completo](recuperacao.md) preserva os eventos no banco do projeto.
