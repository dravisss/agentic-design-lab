# Agentic Design Lab · v0.1 beta

Planeje um produto digital com seu agente. No navegador, veja de onde veio uma Story, experimente uma tela e recupere o motivo de uma escolha. O conteúdo fica no Mac, com uma base por projeto.

**[Baixar a beta para Mac](https://github.com/dravisss/agentic-design-lab/releases/download/v0.1.0-beta.3/agentic-design-lab-0.1.0-beta.3.zip)** · [Guia de instalação](docs/instalar-mac.md) · [Apresentação interativa](https://dravisss.github.io/agentic-design-lab/)

## Experimente em um projeto novo

1. Extraia o ZIP em uma pasta permanente do seu usuário. Confira Node.js 22.13 ou posterior, npm, Python 3 e PostgreSQL no [guia](docs/instalar-mac.md). Execute `Instalar.command`. O primeiro uso baixa as dependências npm. O navegador abre a lista local de projetos.
2. Copie o caminho da pasta **agentes** mostrado pelo instalador. Entregue o pedido abaixo a um agente de confiança com acesso ao terminal do Mac.
3. Abra o link do Story Map que ele devolver. Escolha um passo e leia o aceite da Story. Em Camadas, confira se a mesma Story aparece no recorte mínimo. Para voltar em outro dia, abra `Abrir ADL.command` na pasta instalada.

> Use o kit em [caminho da pasta agentes]. Crie um projeto para uma biblioteca de ferramentas do bairro. Uma moradora quer reservar uma furadeira e saber até quando pode buscar. A equipe precisa liberar reservas abandonadas. Quero revisar a visão, os papéis, os Jobs e o percurso de retirada no Story Map. Inclua um protótipo clicável da confirmação e registre o que ainda precisa ser testado. Devolva os links.

Se o seu agente usa apenas MCP, configure [a criação de uma base nova](docs/mcp-bootstrap.md). Para continuar um projeto, configure [o modo pessoal ou delegado](docs/delegacao.md). O link identifica a Story. O cliente precisa ter acesso ao ADL na mesma máquina.

## Escolha a próxima tarefa

| Quero | Onde começar |
| --- | --- |
| Escolher uma skill ou trabalhar com um produto existente | [Fluxo e métodos](docs/workflow.md) |
| Mapear visão, necessidades, jornada, passos e Stories | [Do brief ao Story Map](docs/comecar-adl.md) |
| Criar registros, protótipos e relações | [Objetos e páginas](docs/objetos.md) |
| Passar o trabalho e recuperar evidências | [Wiki](docs/wiki.md) |
| Abrir, parar ou iniciar no login | [Manager](docs/manager.md) |
| Atualizar, fazer backup e restaurar | [Recuperação](docs/recuperacao.md) |
| Conferir a versão beta | [Matriz de testes](docs/release-adl.md) |

## Antes de usar dados reais

O agente e o provedor de modelo são escolhidos por você. O conteúdo consultado pelo agente pode ser enviado ao provedor. Comece com dados fictícios. Um agente com terminal pessoal herda o acesso da sua conta. Para limitar o trabalho a uma Story, use um cliente isolado e o conector delegado. Guarde os backups em local privado.

O alvo desta versão é macOS local com um navegador moderno. A validação abrangeu Apple Silicon e Chrome. Colaboração entre computadores, serviços hospedados e instalação automática de ferramentas do sistema ficam fora desta beta. Consulte [créditos e distribuição](NOTICE.md).
