# Operar o Design Lab

Comece pelo [protocolo comum](../docs/protocolo-agentes.md). Em salas e cópias offline, consulte `adl_skills` e leia o método do canal com `adl_read_skill`. Use [adl-colaborar](../skills/adl-colaborar/SKILL.md) na sala ou [adl-offline](../skills/adl-offline/SKILL.md) na cópia. As instruções de acesso pessoal abaixo só se aplicam ao projeto local.

**Para passar só um link**, configure o processo MCP com `ADL_WIKI_READ_ONLY=1` e dê ao agente apenas esse servidor, sem terminal. A sessão oferece cinco ferramentas de consulta. Abra `adl_story_context` e use os argumentos de `resume.openCheckpoint` e `resume.openSnapshots` com `adl_read_source`. Confira as versões, os limites e o próximo teste. Para autorizar uma edição, abra outra sessão com uma tarefa explícita e as ferramentas necessárias. O modo de leitura restringe esse processo MCP. A CLI e outros clientes mantêm suas próprias permissões.


Esta é a entrada pública do kit. Use exclusivamente os guias, as skills e os comandos públicos. O projeto vive na instância do Lab. Não inspecione a implementação, testes, banco ou endpoints internos para operar ou verificar o produto. Se faltar uma operação, reporte o comando tentado e o erro. Mantenha o diretório de trabalho fora do kit, com o registro ADL_HOME recebido. Use o caminho absoluto deste adl.mjs ao trabalhar em outra pasta.

- Projeto novo com planejamento. Leia [Do brief ao Story Map](../docs/comecar-adl.md) e as quatro skills indicadas. Consulte `node adl.mjs projeto modelo`, escreva um JSON na pasta de trabalho e use `projeto validar ARQUIVO`, depois `projeto novo ID "Nome" PASTA ARQUIVO`. O recibo inclui links e contagens. Confira o plano gravado com `objetos listar ORIGEM`, `objetos ler LINK` e `wiki context LINK-DA-STORY`.
- Evoluir o projeto. Use [objetos e relações](../docs/objetos.md) e `node adl.mjs objetos --help`. O lote cria ou altera fichas e páginas, incluindo decisões. Leia os IDs atuais antes de escrever.
- Andamento e aceite. Comece em `node adl.mjs wiki status --help` ou `node adl.mjs wiki aceite --help`. Releia a Story pelo link e use a revisão atual em cada escrita.
- Retomada. Siga o [guia da wiki](../docs/wiki.md). Ligue uma página de memória e uma evidência à Story, registre o checkpoint e confira com `wiki context`. Passe o link direto da Story ao próximo agente.
- Lista de [métodos](../docs/workflow.md) e [recuperação](../docs/recuperacao.md). Se o terminal for a única ferramenta, devolva os links para revisão visual e indique o que verificou pelos recibos.
