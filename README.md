# Agentic Design Lab · v0.1 beta

Planeje um produto digital com seu agente. No navegador, veja de onde veio uma Story, experimente uma tela e recupere o motivo de uma escolha. O conteúdo fica no seu ambiente, com uma base por projeto.

**[Baixar o kit](https://github.com/dravisss/agentic-design-lab/releases/download/v0.1.0-beta.11/agentic-design-lab-0.1.0-beta.11.zip)** · [Guia de instalação](docs/instalar.md) · [Apresentação interativa](https://dravisss.github.io/agentic-design-lab/)

Consulte o [protocolo comum](docs/protocolo-agentes.md) e o [catálogo de métodos](docs/workflow.md) para escolher como trabalhar.

## Experimente em um projeto novo

1. Extraia o ZIP em uma pasta permanente do seu usuário. Confira Node.js 22.13 ou posterior, npm, Python 3 e PostgreSQL no [guia](docs/instalar.md). Execute `bash instalar.sh`. O primeiro uso baixa as dependências npm. Abra o endereço exibido no navegador.
2. Copie o caminho da pasta **agentes** mostrado pelo instalador. Entregue o pedido abaixo a um agente de confiança com acesso ao terminal do ambiente de instalação.
3. Abra o link do Story Map que ele devolver. Escolha um passo e leia o aceite da Story. Em Camadas, confira se a mesma Story aparece no recorte mínimo. Para voltar em outro dia, execute `bash instalar.sh --abrir` na pasta instalada.

> Use o kit em [caminho da pasta agentes]. Crie um projeto para uma biblioteca de ferramentas do bairro. Uma moradora quer reservar uma furadeira e saber até quando pode buscar. A equipe precisa liberar reservas abandonadas. Quero revisar a visão, os papéis, os Jobs e o percurso de retirada no Story Map. Inclua um protótipo clicável da confirmação e registre o que ainda precisa ser testado. Devolva os links.

Se o seu agente usa apenas MCP, configure [a criação de uma base nova](docs/mcp-bootstrap.md). Para continuar um projeto, configure [o modo pessoal ou delegado](docs/delegacao.md). O link identifica a Story. No modo pessoal, o cliente acessa o ADL na mesma máquina.

Para trabalhar em computadores diferentes, [abra uma sala de equipe](docs/equipe.md) em um servidor com o projeto. Escolha quais Stories e fontes compartilhar. A equipe pode acompanhar propostas ao vivo e [levar uma cópia para trabalhar sem rede](docs/sync.md). A sincronização é manual. Veja também como [consultar decisões por data](docs/wiki.md).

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

O kit usa um navegador moderno e um ambiente local com Bash. Consulte o [guia de instalação](docs/instalar.md) para ver as plataformas testadas e as limitações.
