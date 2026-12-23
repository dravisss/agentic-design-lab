# Usar o Design Lab com outro agente

**Para passar só um link**, configure o conector no cliente e escolha uma sessão de leitura em [Delegar tarefa](delegacao.md). Acesso pelo terminal do proprietário equivale a trabalho pessoal. O perfil de delegação deve oferecer ao modelo somente o MCP da tarefa.
Entregue ao agente o caminho da pasta [agentes/](../agentes/AGENTS.md) e a tarefa. Para evoluir o plano, consulte [objetos e relações](objetos.md). Para administrar a instalação, consulte [atualização e recuperação](recuperacao.md).

Abra a pasta do kit e use [agentic-design-lab](../skills/agentic-design-lab/SKILL.md) para localizar a instância e confirmar o projeto. As skills são arquivos Markdown e também podem ser indicadas pelo caminho. Consulte o [índice do workflow](workflow.md) para escolher a partir da tarefa.

Para começar com apenas o brief, passe o caminho do kit e siga [Do brief ao Story Map](comecar-adl.md). Para começar por uma Story e passar o trabalho a outro agente, o [guia da wiki](wiki.md) mostra a descoberta de skills, o contexto e o checkpoint por CLI ou MCP local.

Use a [matriz do release](release-adl.md) para instalar o ZIP e conferir o percurso do início à passagem de contexto.

> Leia AGENTS.md na pasta do Agentic Design Lab e confirme o projeto pelo endereço e pelo título da página. Recupere a versão comentada. Prepare uma alternativa que preserve os pontos marcados, repita o teste da tarefa e deixe a escolha para mim.

## Disponibilizar as skills

Na raiz do kit, `node adl.mjs skills link codex` cria vínculos para as skills ausentes. O mesmo comando aceita `claude`, `hermes`, `antigravity` e `gemini`. Substitua `link` por `status` para conferir o vínculo ou por `unlink` para tirar os vínculos gerenciados pelo kit. Use `--dest PASTA` para escolher um diretório. Revise conflitos com skills já instaladas. A descoberta automática depende do agente e pode exigir uma nova sessão.

O endereço 127.0.0.1 aponta para o computador em que o agente ou o navegador roda. Um agente em outro computador só consegue editar se tiver acesso autorizado à instância do projeto. Com acesso apenas aos arquivos, ele pode montar um pacote de mudanças ou um artefato para a sessão que tem esse acesso. Indique o limite ao entregar.

No harness local, confirme que os comandos podem acessar a porta do projeto em loopback. Se usar MCP, habilite as ferramentas de leitura ou gravação necessárias no próprio cliente. Confira o acesso com `wiki context` ou `adl_story_context` antes de começar a revisão.

## Passar o bastão

Use [adl-retomar](../skills/adl-retomar/SKILL.md) para reabrir a pergunta, os comentários e a evidência. Para transferir uma versão, use [adl-entrega](../skills/adl-entrega/SKILL.md). Para transportar a história de um projeto, consulte o [roteiro do projeto](../skills/adl-novo-projeto/references/provisionamento.md) e inclua só o material autorizado para o destino.
