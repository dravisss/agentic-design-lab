# Agentic Design Lab

Para conectar um agente, consulte [modo pessoal e delegação por Story](docs/delegacao.md). Um link sozinho autoriza consulta. Sem canal disponível, devolva uma proposta com referência e verificação pendente.


Conduza o processo pela conversa. A pessoa experimenta, aponta, combina e escolhe. O agente inventaria, propõe, prototipa, verifica e documenta. Mantenha o idioma da pessoa. Preserve decisões, observações, histórico e as instruções do projeto hospedeiro.

Antes de criar ou alterar uma interface, leia [DESIGN.md](DESIGN.md).

## Trabalho atual

Ao operar o produto pelo kit, siga [a entrada dos agentes](agentes/AGENTS.md). Para evoluir objetos existentes, consulte [objetos e relações](docs/objetos.md) e use `node adl.mjs objetos --help` ou `adl_objects`. Verifique por releitura pública. Para instalação, backup e atualização, consulte [recuperação](docs/recuperacao.md).

Se a pessoa pedir um projeto novo com as primeiras fichas, siga [Do brief ao Story Map](docs/comecar-adl.md). Use as skills da tabela desse roteiro para escrever o plano. Consulte a ajuda e o modelo da CLI para o formato, grave com `node adl.mjs projeto novo` e confira os links devolvidos. Reserve a leitura da implementação para diagnosticar um erro concreto do comando.

Se a pessoa der o link de uma Story e pedir uma correção no aceite, leia com `node adl.mjs wiki context`, use `node adl.mjs wiki aceite --help` para ver a edição por stdin e reabra a mesma ficha para conferir.

Para consultar ou mudar o status de uma Story, use `node adl.mjs wiki status --help`. Comece com `wiki status listar LINK-DA-STORY` e siga o [guia de status](docs/comecar-adl.md#status-das-stories).

1. Use [agentic-design-lab](skills/agentic-design-lab/SKILL.md) para localizar a instância Metanoia do projeto. Confirme a origem HTTP, o documento e o registro antes de escrever. Para criar um projeto em base própria, use [adl-novo-projeto](skills/adl-novo-projeto/SKILL.md).
2. Comece pela pergunta atual, pelas alternativas e pelas evidências disponíveis. Registre as novas visões, investigações, relações, comentários e escolhas no Metanoia. A pessoa resolve comentários e escolhe versões na interface.
3. Trate a instalação da porta 4890, a CLI de projetos, documentos e rodadas, e os arquivos `state.json`, `product/` e `rounds/` como acervo histórico. Consulte a fonte antiga quando ela tiver material pertinente à tarefa.
4. Confira o gesto principal na instância do projeto. Informe o link direto, o que mudou e os limites da verificação.

A instalação é local. Não envie conteúdo para serviços, publique, copie credenciais, use dados privados em exemplos, modifique o produto real ou rode scripts do projeto sem autorização pertinente. Se o harness não tem terminal nem acesso aos arquivos, descreva o limite e produza um patch ou artefato transferível. Não afirme ter instalado ou testado.

## Versão compartilhada do MetanoiaDocs

A fonte de desenvolvimento da interface ativa fica em `apps/lab/`. O kit instalado oferece os mesmos arquivos em `app/metanoia/`. Mantenha API, editor e sincronização em `runtime/metanoiadocs-lab/`, versionados com o Lab. Todos os projetos usam esse runtime, com bancos e sessões independentes. Não edite cópias de interface ou de backend em pastas de projetos. Após alterações comuns, execute `python3 scripts/metanoia.py sync`, confira `python3 scripts/metanoia.py status` e valide com `node scripts/metanoia-check.mjs`. Consulte o [roteiro](skills/adl-novo-projeto/references/provisionamento.md).

## Manutenção do kit

No checkout de desenvolvimento, use `apps/lab-classico/` para seções, rodadas e inventário, `apps/lab/` para a interface atual e `apps/site/` para a apresentação. Em `lib/`, cada capacidade tem seu diretório. Os módulos na raiz de `lib/` mantêm os imports existentes. A CLI pública fica em `bin/`, os modelos em `templates/`, os exemplos em `exemplos/` e os métodos em `skills/`. O provisionador vive em `runtime/` e o build em `tooling/`. Os atalhos de `scripts/` continuam funcionando em instalações da série 0.1. Valide com `npm run check`, `npm test` e `npm run test:browser`. A pasta prototipos guarda o histórico local e não entra no pacote. Consulte docs/protocol.md antes de mudar formatos. Não dependa de diretórios pessoais, integrações globais ou configurações exclusivas de um fornecedor.

## Biblioteca e engenharia reversa

Leia [o fluxo de inventário e transformação](docs/library.md). Preserve o inventário da pessoa e a proveniência das capturas. Confira o escopo, o inventário disponível e as telas associadas no projeto atual. As skills adl-inventariar, adl-extrair, adl-relacionar e adl-catalogar orientam a adoção. Use adl-reestilizar, adl-auditar e adl-sincronizar ao transformar ou retomar. Para os detalhes da CLI consulte o protocolo. Antes de compartilhar verifique se o recorte inclui código ou imagens privadas.

Use o mesmo fluxo de Produto, Dados, Design, Seções e Entrega em projetos novos e existentes. Vincule telas e estudos às tarefas. A memória de investigação acompanha a seção. Ao combinar duas origens, ligue ambas ao novo estudo.

## Trabalhar por tela

Ao retomar uma tela aberta, confira a instância, o objeto e a versão no endereço e na página visível antes de agir. Preserve os estudos anteriores e registre origens ao combinar versões.
