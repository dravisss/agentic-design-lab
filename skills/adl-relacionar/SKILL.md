---
name: adl-relacionar
description: Conectar inventário, biblioteca e direções para revelar dependências e divergências de design.
---

Siga o [protocolo comum](../../docs/protocolo-agentes.md) no canal autorizado. As instruções de escrita direta abaixo valem apenas para quem tem esse acesso.

# Ligar interface, biblioteca e produto

Confirme o projeto com [agentic-design-lab](../agentic-design-lab/SKILL.md). Abra os registros já existentes de **Interface**, **Story**, **Componente**, **Token**, **Estudo** e **Rodada** conforme a pergunta. Use relações nativas com nomes que expressem o vínculo, como **Interface atual**, **Componente de referência** e **Origem do estudo**. Vincule a fonte específica de uma relação inferida ou contestada.

Use a mesma ficha quando um componente, Job ou Story reaparecer em mais de um contexto. Registre a relação no objeto que a afirma e confira se a referência de volta aparece. Acrescente um vínculo explícito de volta quando for necessário para um percurso frequente. Verifique, por exemplo, Story → Interface → implementação observada, e Interface → Story → Job.

Consulte [Objetos e relações](../../docs/objetos.md), `node adl.mjs objetos --help` ou `adl_objects`. Confirme os dois IDs no mesmo projeto. Ao remover um vínculo, confira a navegação nos dois sentidos e a preservação de ambas as fichas.

Pelo terminal, use `node adl.mjs objetos listar ORIGEM` e `node adl.mjs objetos ler LINK`. Prepare `project`, `revision` e `actions` e envie o JSON para `node adl.mjs objetos aplicar ORIGEM -` por stdin. No MCP, chame `adl_objects` com `op` igual a `listar`, `ler` ou `aplicar` e os campos da operação. A ação `ligar` recebe o ID de origem em `id`, o ID de destino em `target` e o nome do vínculo em `name`. Para `desligar`, use o ID do próprio vínculo em `field`.

Registre lacunas, ambiguidades e divergências com a fonte e o impacto. Uma relação técnica ou de produto precisa de evidência própria, ainda que os nomes coincidam.
