# Instalar o Agentic Design Lab

A interface abre no navegador. O Manager, os dados dos projetos e as ferramentas do agente rodam no ambiente em que você instalou o kit.

## Escolha o ambiente

- **Linux** — use uma conta comum, com Bash, Node.js 22.13 ou posterior, npm, Python 3, PostgreSQL local e lsof. Em Debian, com Node e npm já disponíveis, os pacotes de sistema são `bash python3 postgresql postgresql-client lsof`. Inclua no PATH os binários da versão desejada do PostgreSQL se tiver várias instaladas.
- **macOS** — use o mesmo comando ou abra `Instalar.command`. Consulte o [guia do Mac](instalar-mac.md) para dependências e início automático no login.
- **Windows** — a opção experimental é executar tudo dentro de uma distribuição Linux no WSL 2. Extraia o kit e mantenha o projeto e o agente no sistema de arquivos Linux. Essa rota não foi validada em Windows. A versão atual depende de sockets Unix, permissões locais e ferramentas POSIX e não oferece instalação nativa pelo PowerShell.

A primeira execução baixa dependências do npm. A instalação requer os comandos initdb, pg_ctl, psql, createdb, pg_dump e pg_restore. Cada projeto tem sua própria base. Use sua conta normal, sem sudo, em uma pasta gravável e permanente.

## Primeiro uso

Extraia o ZIP completo. No terminal, entre na pasta que contém adl.mjs e execute

```sh
bash instalar.sh
```

Abra o endereço local exibido pelo instalador. Se não houver navegador no ambiente, use `bash instalar.sh --sem-abrir` e abra o endereço em um navegador que consiga acessar o mesmo localhost. O Manager inicia sem projetos. Copie a pasta agentes indicada pelo instalador para o pedido ao seu agente.

> Use o kit nesta pasta. Crie um projeto para uma biblioteca de ferramentas do bairro. Mapeie a jornada de reservar e devolver uma ferramenta e me mostre o Story Map.

Para voltar, execute `bash instalar.sh --abrir`. Para importar o exemplo do Studio Flora, siga o README do ZIP do exemplo. Configure o agente no [modo pessoal ou por tarefa](delegacao.md). A extensão para início automático no login é específica do macOS.

## Manutenção

Confira o ambiente com `node adl.mjs projeto verificar`. Preserve o mesmo ADL_HOME e a mesma versão principal do PostgreSQL ao reabrir os dados. Consulte [backup e recuperação](recuperacao.md) antes de mudar de instalação. Feche as abas depois de salvar e use `node adl.mjs projeto parar ID` para cada projeto ativo antes de executar `bash instalar.sh --remover`. Esse comando retira o atalho e o registro auxiliar. As bases são preservadas.
