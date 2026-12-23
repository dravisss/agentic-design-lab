---
name: adl-prototipo
description: Construir um frontend navegável em React ou HTML para uma rodada versionada, mantendo o projeto hospedeiro intacto.
---

Siga o [protocolo comum](../../docs/protocolo-agentes.md) no canal autorizado. As instruções de escrita direta abaixo valem apenas para quem tem esse acesso.

# Construir uma rodada navegável

Confirme o projeto e a Story ou Interface com [agentic-design-lab](../agentic-design-lab/SKILL.md). Recupere a versão ou o estudo de origem, se houver. Defina o gesto central, o resultado e o estado de retorno. Prepare o menor protótipo que permita julgar o caso, com [dados demonstrativos](../adl-dados/SKILL.md), IDs estáveis e uma fonte de trabalho em pasta própria.

Registre como nova **Rodada**, ligada à Interface, à Story, às origens e à tarefa de teste. Para uma prévia HTML ou um pacote feito em React, use o [registro de artefatos](../agentic-design-lab/references/artefatos.md). Para uma rodada feita com blocos nativos, use a própria página editável e preserve a configuração da variante. Ligue comentários que motivaram a revisão e mantenha as versões anteriores recuperáveis.

Teste a prévia dentro do Lab. Confira ida, volta, dados, estados críticos, foco e largura estreita conforme a tarefa. Registre o que é funcional, o que é simulado e quais integrações faltam. Encaminhe para [adl-revisao](../adl-revisao/SKILL.md) quando houver feedback.

Com acesso somente ao MCP, use adl_objects com op aplicar. Crie uma página de prévia sem source sob investigacoes e ligue-a à Story e à Rodada. Acrescente no lote a ação {"op":"html","id":"previa","block":"versao-1","title":"Testar confirmação","html":"<button onclick='this.textContent=1'>Confirmar</button>"}. Substitua o exemplo pela experiência do produto. Escolha um ID novo por versão. Limite de 500 KB por HTML. Sem navegador, diga que apenas a persistência foi conferida.
