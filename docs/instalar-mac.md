# Instalar o ADL no Mac

O kit roda na sua conta. O Manager abre a lista de projetos no navegador. Cada projeto usa uma base local independente. O kit inclui o editor compilado e o servidor. Reserve internet para o primeiro download de dependências pelo npm.

## Primeiro uso

1. Descompacte o ZIP em uma pasta permanente e gravável. Guarde a pasta inteira. O ADL roda dali.
2. Abra **Instalar.command**. Use sua conta normal, sem sudo. Se o Mac bloquear a execução, confira a procedência e a integridade do ZIP antes de continuar. Respeite as restrições de segurança do computador.
3. O instalador procura as ferramentas abaixo, prepara as duas pastas de dependências e verifica o kit. Se algo faltar, siga o diagnóstico, reabra o Terminal depois de instalar as ferramentas necessárias e execute o instalador de novo.
4. O navegador abre a lista local de projetos. Ela começa vazia. Para voltar depois, use **Abrir ADL.command** na mesma pasta.

### O que precisa estar disponível

| Ferramenta | Como conferir no Terminal |
| --- | --- |
| Node.js 22.13 ou posterior com npm | `node -v` e `npm -v` |
| Python 3 | `python3 --version` |
| Ferramentas do PostgreSQL | `which initdb pg_ctl psql createdb pg_dump pg_restore` |
| lsof | `which lsof` |

Se alguma faltar, consulte [Node.js](https://nodejs.org/), [Python](https://www.python.org/downloads/macos/) e [PostgreSQL para Mac](https://www.postgresql.org/download/macosx/). Para quem já usa Homebrew, uma opção é instalar as ferramentas ausentes com `brew install node python postgresql@17`. O ADL inicia o próprio banco por projeto. Não é necessário iniciar um serviço PostgreSQL global.

O instalador procura primeiro no PATH da sessão e depois nos diretórios comuns do Homebrew e do Postgres.app. Para executar a CLI de outro terminal ou agente, deixe as mesmas ferramentas disponíveis no PATH desse cliente. Com PostgreSQL 17 instalado pelo Homebrew, por exemplo, use `export PATH="$(brew --prefix postgresql@17)/bin:$PATH"` na sessão. Em instalações existentes, conserve a versão principal do PostgreSQL que criou os dados até planejar a atualização.

## Criar o primeiro projeto

O Terminal imprime a pasta **agentes** do kit. Entregue o caminho exibido a um agente de confiança com acesso ao terminal e faça um pedido como este.

> Use o kit em [caminho da pasta agentes]. Crie um projeto novo para uma biblioteca de ferramentas do bairro. Uma moradora precisa saber se consegue retirar uma furadeira hoje. Quero revisar a visão e a primeira jornada no Story Map. Devolva os links.

Abra o Story Map devolvido e confira os passos e os exemplos de aceite. O [roteiro do primeiro projeto](comecar-adl.md) explica como fazer isso também pela CLI. Para usar MCP, siga [Conectar um agente](delegacao.md). Cada cliente precisa da própria configuração.

## Pelo Terminal ou em outra conta de dados

Na pasta extraída, use os comandos abaixo. A opção `--sem-abrir` imprime o endereço local e deixa o navegador fechado.

```sh
/bin/bash Instalar.command --sem-abrir
node adl.mjs projeto verificar
node adl.mjs manager status
```

Sem configuração adicional, os dados ficam em `~/.agentic-design-lab`. Se quiser um registro separado, antes de instalar defina `export ADL_HOME="$HOME/.adl-teste"`. Use uma pasta curta, privada, fora do kit, com caminho absoluto. Use uma extração do ZIP por registro. O atalho criado lembra o registro dessa instalação. Informe o mesmo ADL_HOME à CLI e ao MCP. Nenhuma skill de outro aplicativo, configuração de shell ou entrada de login é alterada. O [início automático](manager.md) é opcional.

## Atualizar ou retirar a instalação

1. Faça [backups](recuperacao.md) fora da pasta do kit e confira as cópias. Salve o trabalho, feche as abas e consulte `node adl.mjs manager status`.
2. Se você ativou o início automático por este kit, use `node adl.mjs manager login desativar` antes de mover a pasta. Para cada projeto em execução, use `node adl.mjs projeto parar ID`, substituindo ID pelo identificador listado.
3. Abra **Desinstalar.command**. Ele retira o atalho local que criou e o registro auxiliar da instalação. Encerra o Manager que iniciou se as bases estiverem paradas e o início automático estiver desligado. Se outro processo já gerenciava os projetos, ele é preservado. Confira com `node adl.mjs manager status` e encerre o processo separadamente com `node adl.mjs manager encerrar` quando apropriado.
4. Para atualizar, extraia a nova versão em outra pasta, instale com o mesmo ADL_HOME e siga [Atualizar o projeto](recuperacao.md#atualizar-o-projeto) para cada base. Para retirar o kit, remova referências ao kit nos clientes MCP e confira os lançadores nas pastas dos projetos antes de levar a pasta extraída ao Lixo.

Os projetos, lançadores nas pastas de trabalho, backups e o registro de dados permanecem no disco. Reinstale com a mesma pasta de dados para voltar a usá-los. O registro inclui credenciais locais e deve permanecer privado.

## Se a página não abrir

- Confira a versão e a disponibilidade das ferramentas com `node adl.mjs projeto verificar`. Use `node adl.mjs manager status` para encontrar o endereço da sua instalação.
- Se o navegador exigir permissão para uma página local, confirme que o endereço pertence ao Manager que acabou de iniciar. Abra o endereço no mesmo Mac.
- Se uma porta estiver ocupada, preserve o serviço que a está usando. Confira qual registro e qual projeto estão ativos antes de tentar novamente.
- Se uma aba tiver alterações pendentes, volte a ela e aguarde o salvamento. Faça um backup antes de atualizar. Evite atualizar duas instalações ao mesmo tempo.

Para criar sem um agente, abra o Terminal na pasta do kit e execute o exemplo abaixo com o Manager ativo. A pasta e o ID precisam estar livres. Use outro nome se já criou o exemplo.

```bash
mkdir "$HOME/OficinaADL" &&
node adl.mjs projeto modelo > "$HOME/OficinaADL/plano.json" &&
node adl.mjs projeto novo oficina "Oficina do bairro" "$HOME/OficinaADL" "$HOME/OficinaADL/plano.json"
```

A resposta mostra os links do projeto, da visão e das duas vistas da jornada.
