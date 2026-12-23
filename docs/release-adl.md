# Matriz do release local do ADL

Para manter links estáveis e ativar só o projeto solicitado, consulte o [ADL Manager](manager.md). Use `node adl.mjs manager iniciar` após verificar o ambiente.

O percurso de aceite começa com o ZIP do kit em uma pasta vazia. Uma sessão cria um projeto fictício, grava a primeira fatia, corrige uma Story e registra o andamento. Outra sessão recebe o link da Story, recupera o checkpoint e abre a evidência. O navegador serve para revisar os registros e o recorte no próprio Lab.

## Instale e confira

No Mac, abra [o guia de instalação](instalar-mac.md). Para configurar o MCP use [os modos pessoal e delegado](delegacao.md). Os comandos abaixo são a alternativa manual.

Use Node.js 22.13 ou mais recente, npm, Python 3, PostgreSQL com `initdb`, `pg_ctl`, `psql`, `pg_dump`, `pg_restore` e `createdb` no PATH, e `lsof`. O runtime local usa sockets Unix. O ZIP contém o shell, o servidor do fork e o editor já compilado. Instale as dependências npm em duas pastas, com acesso ao registro npm ou a um cache que já as contenha.

```sh
cd /caminho/do/kit-descompactado
npm ci --omit=dev --ignore-scripts
npm ci --prefix runtime/metanoiadocs-lab/server --omit=dev --ignore-scripts
node adl.mjs projeto verificar
```

`projeto verificar` devolve `pronto`, o caminho do runtime e a lista do que falta. O desenvolvimento usa o runtime incorporado em `runtime/metanoiadocs-lab/`. Para operar com outro runtime local, indique seu diretório em `METANOIA_DIR`. Use o ZIP para uma instalação completa. O candidato é distribuído em ZIP.

## O que o release precisa demonstrar

Nos exemplos, `KIT` é o caminho do kit, `PASTA` é uma pasta de projeto já criada, `STORY` é o link direto, `ORIGEM` é o endereço com a porta da instância e `REVISAO` vem de `wiki context`.

| Capacidade | Comando público e exemplo | Evidência de aceite |
| --- | --- | --- |
| Instalar e localizar um projeto | `node "$KIT/adl.mjs" projeto verificar` e `node "$KIT/adl.mjs" projeto status` | Instalação limpa devolve `pronto: true` e um registro novo começa com `[]`. A saída de `status` aponta para a origem do projeto já registrado. |
| Descobrir o método e o formato | `node "$KIT/adl.mjs" projeto ajuda`, `node "$KIT/adl.mjs" projeto modelo > plano.json` e `node "$KIT/adl.mjs" wiki skills "$ORIGEM" "continuar uma story"` | Ajuda e exemplo podem ser lidos sem projeto. Com uma origem ativa, `wiki skill "$ORIGEM" adl-retomar` abre o método indicado. |
| Criar e gravar a primeira fatia | `node "$KIT/adl.mjs" projeto validar plano.json` e `node "$KIT/adl.mjs" projeto novo ferramentas "Biblioteca de ferramentas" "$PASTA" plano.json` | Nova base e sessão locais. A saída traz visão editável, Papéis, Jobs, Jornada, Passos e Stories. Os Jobs têm necessidade e Papel. A jornada liga Job e Papel e registra gatilho e resultado. Os Passos contêm Stories com aceite. |
| Reabrir uma execução | `node "$KIT/adl.mjs" projeto iniciar ferramentas` | O projeto volta a responder na mesma origem com as fichas existentes. |
| Revisar o recorte | Abra `storyMap`, `camadas` e `recorteMinimo` da saída de `projeto novo` | As duas vistas mostram a mesma Jornada, seus Passos e suas Stories. O filtro distingue as Stories do primeiro ensaio. Use a verificação de navegador descrita abaixo. |
| Corrigir aceite em uma ficha existente | `node "$KIT/adl.mjs" wiki aceite "$STORY" aceite.txt --revisao "$REVISAO"`. Use `-` para stdin. | `wiki context "$STORY"` devolve o novo aceite na mesma ficha. Repetir o texto na revisão atual devolve `changed: false`. Uma revisão antiga é recusada. |
| Gerenciar o andamento da Story | `wiki status listar "$STORY"`, `wiki status criar "$STORY" "Em teste" --revisao "$REVISAO"` e `wiki status atribuir "$STORY" "Em teste" --revisao "$NOVA_REVISAO"` | A releitura em `wiki context` confirma o ID e o nome. O filtro encontra a Story nas duas vistas. Repetir a operação com a revisão atual preserva a revisão. |
| Registrar evidência e próxima ação | `wiki context "$STORY"`, `wiki source "$STORY" visao` e `wiki checkpoint "$STORY" checkpoint.json` | O recibo traz versão da fonte, resultado, limites e próxima ação. Reenviar o mesmo pedido devolve o mesmo checkpoint. O [guia da wiki](wiki.md#cli) define os campos do JSON. |
| Retomar em outra sessão | `wiki source "$STORY" visao --checkpoint "$CHECKPOINT"` pela CLI, ou `adl_story_context` seguido de `adl_read_source` com `checkpoint` pelo MCP | Uma segunda sessão abre a Story e recupera o checkpoint, sua próxima ação e a mesma versão da evidência. `adl_request_review` registra a revisão com autoria da segunda sessão. |
| R4 · Evoluir o plano | `objetos listar ORIGEM`, `objetos ler LINK` e `objetos aplicar ORIGEM lote.json` ou `adl_objects` | [Exemplo de lote](objetos.md). Reordene, mova, altere o recorte e confira referências recebidas. Lote inválido preserva a revisão. |
| R5 · Memória viva | `objetos escrever ORIGEM corpo.json` ou `adl_objects` | Confira a versão nova e a recusa de uma segunda edição baseada na anterior. Reabra a fonte do checkpoint. |
| R6 · Descoberta | `wiki skills ORIGEM "tarefa"` e `wiki skill ORIGEM NOME` | [Métodos disponíveis](workflow.md). Na sessão MCP completa, use também `adl_story_status` e `adl_update_acceptance`. |
| R7 · Recuperação | `projeto atualizar ID antes.zip`, `projeto restaurar antes.zip outro "Cópia" PASTA` | Reabra o projeto restaurado e compare a evidência, o anexo e a revisão com o original. [Procedimento](recuperacao.md). |
| R8 · Endereço estável | `node adl.mjs manager iniciar`, `manager status`, `manager abrir PASTA --story ID` | Reabra a mesma Story após parar o projeto. Confira a origem e o editor. |
| R9 · Delegação | `wiki mcp --pessoal` e `wiki mcp --delegado` | Uma sessão corrige o aceite e registra a passagem. Outra recebe o link e recupera a versão em leitura. |
| Protótipo | `objetos aplicar` com ação html em página ligada | Abra a prévia, clique e confira a resposta. Verifique que o HTML continua disponível após reiniciar. |

## Conferir o mapa incorporado

Com Chrome e as dependências de desenvolvimento instaladas no checkout, execute `node scripts/check-embedded-map.mjs /caminho/do/kit-instalado`. O argumento é opcional para o próprio checkout. O ensaio cria registro e base descartáveis, insere o mapa pelo comando `/story` no editor colaborativo, seleciona Camadas e outra jornada, abre a Story em tela cheia e verifica o bloco após recarga e em outra sessão. Ao concluir, para o projeto de ensaio e remove sua pasta temporária.

## Execute as verificações

O script abaixo usa o modelo fictício de biblioteca de ferramentas, uma pasta nova e um registro descartável. Ele valida a instalação, cria as fichas, corrige o aceite via CLI, grava um checkpoint e o recupera em outra sessão local via MCP. As duas portas retornadas são locais desta máquina.

```sh
ENSAIO=$(mktemp -d /tmp/adl-release.XXXXXX)
ADL_HOME="$ENSAIO/dados" node "$KIT/scripts/check-release.mjs" "$ENSAIO/projeto"
```

Abra `storyMap` e `camadas` retornados. Selecione o recorte mínimo nas duas vistas e abra a primeira Story. Confira se o aceite coincide com `wiki context`. Para repetir a checagem automatizada das duas vistas com Chrome local, rode `ADL_HOME="$ENSAIO/dados" node scripts/metanoia-check.mjs` a partir do checkout de desenvolvimento.

No ensaio cego de edição, o prompt contém o caminho do kit, o link da Story fictícia e a correção esperada. A aprovação exige uma gravação pela CLI, a reabertura da ficha e um trace sem leitura de implementação ou chamadas diretas à API interna. Guarde separadamente o resultado da gravação e o da descoberta. Para compatibilidade entre harnesses, registre qual cliente executou cada percurso e em que ambiente. O mesmo comando pode ser oferecido a Codex, Hermes, Claude ou Antigravity. A evidência de uma sessão vale para o harness em que ela rodou.


Depois de inspecionar a primeira fatia, use a origem que o ensaio devolveu e o mesmo registro descartável.

```sh
ADL_HOME="$ENSAIO/dados" node "$KIT/scripts/check-objects.mjs" "$ORIGEM"
ADL_HOME="$ENSAIO/dados" node "$KIT/adl.mjs" projeto parar ensaio-release
node "$KIT/scripts/check-recovery.mjs" "$KIT_ANTERIOR"
```

O primeiro teste altera apenas a base de ensaio com uma Story. O último cria seu próprio registro temporário. Omita o argumento final para testar entre cópias da mesma versão. Para criar pelo protocolo sem terminal no agente, siga [MCP para projeto novo](mcp-bootstrap.md).

Para testar perda de conexão no checkout com Chrome, depois de check-objects e antes de parar o projeto descartável, rode `node scripts/check-collaboration.mjs "$ORIGEM"`. O teste usa uma aba estreita desconectada, outra larga no perfil de revisão e uma escrita pública. Aguarde a atualização do valor vigente na primeira aba antes de escolher se quer reaplicar o rascunho. O rascunho fica na memória da aba. Fechar ou recarregar a página pode descartá-lo.

As preferências salvas no navegador ficam separadas por registro e projeto. As duas instalações originais mantêm suas chaves anteriores. Projetos de teste antigos podem precisar configurar novamente a Mesa e as preferências locais. Atualize processos antigos antes de trabalhar. Rode `node scripts/check-port-reuse.mjs "$KIT"` no checkout com Chrome para conferir duas bases novas com o mesmo ID e porta.
