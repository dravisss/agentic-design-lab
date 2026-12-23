# Passar uma Story para outro agente

O link identifica a Story. O cliente precisa estar conectado ao ADL. O conector local usa MCP por entrada e saída padrão (stdio). Não envie chaves ou comandos da sessão na conversa.

## Trabalhar no próprio ambiente

Configure uma vez no cliente de confiança. Use o caminho absoluto de Node e do kit, com os argumentos abaixo.

```sh
node /caminho/do/kit/adl.mjs wiki mcp --pessoal
```

Abra o link estável com `adl_story_context`. Para partir do diretório, use `adl_discover` com `folder` absoluto. Havendo dois projetos possíveis, confirme qual usar e repita com `project`. Confira a origem e leia a skill de `method.skill` com `adl_read_skill`. Preserve o AGENTS.md existente. Para editar, declare em `adl_discover` a Story e a intenção solicitada. Use `accept` para o aceite, `checkpoint` para a passagem, `review` para pedir revisão e `manage` para objetos e status. O modo pessoal confia no cliente, que pode mudar a intenção por conta própria.

## Delegar só uma tarefa

1. Pelo link estável do Manager, abra a ficha da Story no perfil principal. Vincule a evidência e uma página de memória separada. Em **Delegar tarefa**, dê um nome à sessão e selecione só as fontes necessárias. A memória selecionada também fica legível. Crie a sessão de leitura.
2. Copie o comando MCP para a configuração de um cliente isolado. Se o cliente usar campos separados, distribua o executável, argumentos e as variáveis ADL_HOME e ADL_DELEGATION. O processo do conector é de confiança e roda na máquina do ADL. Ao modelo ofereça somente as ferramentas desse conector. Retire terminal, arquivos do proprietário, navegador, HTTP e outros conectores pessoais. Se isso for inviável, trabalhe em modo pessoal identificado ou entregue uma proposta.
3. Envie o link. Para autorizar uma correção do aceite e uma passagem, escolha a duração no painel e autorize. Reconecte o MCP para atualizar as ferramentas anunciadas. Em cada operação, o serviço confere os limites atuais, mesmo com um catálogo antigo.
4. O agente lê a Story, a decisão e a memória. Para corrigir, usa `adl_update_acceptance` com story, revision, accept e um requestId UUID novo. Reabre o contexto. Para registrar, usa `adl_save_checkpoint` com o ID do recibo em receipt, a nova revision, story, outro requestId, topicId, result, limits, next e sources com id e version das evidências lidas. Nunca use a decisão como destino.
5. Se a resposta se perder, repita exatamente o pedido com o mesmo UUID. Se a versão mudar, releia as fontes e revise a proposta com a pessoa. Depois do aceite, a sessão só pode concluir a passagem. Ao expirar o prazo, resta a leitura. Revogar bloqueia também a leitura de dados. Para retomar após conflito, revogue, atualize as sessões e autorize de novo após a conferência.
6. Para outro agente, crie outra sessão em leitura com a memória e todas as evidências do checkpoint. Entregue só o link. Ele abre o checkpoint e compara a fonte guardada com a atual. Se uma versão faltar, explicita o limite. Encerrado o trabalho, revogue a sessão.

O nome da sessão identifica o cliente informado pelo operador. Quem possuir a configuração e acesso ao registro local pode reutilizá-la. Cada sessão vale para uma Story. Os arquivos privados ficam em ADL_HOME/delegations. Backups do projeto excluem as autorizações.

## Sem conexão

Entregue uma **proposta sem gravação** com o link ou ID, a mudança proposta, o que falta verificar e como conferir. Se só recebeu o link, diga quais dados faltam. Não invente o estado vigente, uma versão ou um recibo. Quando a conexão voltar, reabra a Story antes de aplicar.

## Repetir a prova

Execute `node scripts/delegation-check.mjs` na raiz do kit com o runtime local e Chrome. O teste cria duas bases temporárias e exercita o painel, MCP, serviço, conflitos, expiração, revogação e reenvio. A conversa com um modelo externo é uma prova separada.
