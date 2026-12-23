# Criar o primeiro projeto por MCP local

Use esta opção quando o agente só tiver acesso a ferramentas MCP. O operador escolhe o ID, nome e pasta e autoriza uma única criação. O agente fornece o planejamento. Para uma base já criada, conecte diretamente com `wiki mcp ORIGEM`.

## Preparar o servidor stdio

Confira `node adl.mjs projeto verificar` no kit instalado. Crie uma pasta para o projeto e reserve outra pasta vazia para os dados. Exemplo para configurar o comando do servidor local no seu cliente MCP, com caminhos absolutos e um tempo limite de 300 segundos por chamada.

```sh
KIT=/caminho/do/kit
mkdir -p "$HOME/Projetos/Biblioteca"
export ADL_HOME="$HOME/Projetos/dados-biblioteca"
node "$KIT/adl.mjs" wiki mcp --novo biblioteca "Biblioteca do bairro" "$HOME/Projetos/Biblioteca"
```

O cliente precisa passar `ADL_HOME` ao processo e preservar o PATH com Node, Python e PostgreSQL. Guarde esse diretório para a próxima sessão. A criação exige um registro exclusivo, fora do padrão, e uma pasta de projeto sem lançador `metanoia-local`. Remova `ADL_WIKI_STORY` e `ADL_WIKI_SOURCES` apenas na configuração deste servidor de criação. Ele permite trabalhar no projeto inteiro.

## Do brief à primeira Story

1. Chame `adl_project_model` com `{}`. Confira o projeto autorizado e adapte o objeto `plan` ao brief. Preserve os nomes dos campos e substitua os dados de exemplo.
2. Envie `{"plan": ...}` a `adl_create_project`. O servidor valida o plano e executa `projeto novo` pela CLI pública. Se a validação apontar um campo, corrija o plano e reenvie. O recibo traz contagens, origem e links para revisar o percurso.
3. Na mesma conexão, abra `adl_story_context` com o campo `story` igual a `jornadas[0].primeiraStoryDoRecorte` do recibo. As ferramentas da wiki agora operam na base criada. Use `adl_objects` para evoluir as fichas e salve um checkpoint para a próxima pessoa.

## Retomar

Com o mesmo `ADL_HOME`, confira `node "$KIT/adl.mjs" projeto status`. Se o cliente perder a conexão durante a criação, consulte esse registro antes de qualquer nova tentativa. Para concluir uma inicialização interrompida ou reabrir a base parada, use `node "$KIT/adl.mjs" projeto iniciar biblioteca`. Configure o cliente com `node "$KIT/adl.mjs" wiki mcp ORIGEM`, substituindo ORIGEM pelo endereço local devolvido. Retire `--novo` da configuração. O servidor recusa recriar um projeto já registrado.

Para verificar em uma base descartável, rode `node scripts/check-mcp-bootstrap.mjs` no kit. O teste cria um projeto, edita o aceite e relê a Story por outra sessão, depois encerra a instância e limpa os dados de teste.

O registro reservado também pode conter apenas manager.json e manager.log criados pelo instalador, sem projeto anterior. A consulta de skills pelo catálogo local está disponível desde o início da sessão. Se o cliente for encerrado após criar o projeto, passe a usar o modo [pessoal ou delegado](delegacao.md) com o mesmo ADL_HOME.
