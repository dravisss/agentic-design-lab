---
name: adl-dados
description: Modelar exemplos e estados de uma seção para testar um frontend sem expor dados privados.
---

Siga o [protocolo comum](../../docs/protocolo-agentes.md) no canal autorizado. As instruções de escrita direta abaixo valem apenas para quem tem esse acesso.

# Preparar dados e estados para um ensaio

Confirme projeto, Story, regra e gesto com [agentic-design-lab](../agentic-design-lab/SKILL.md). Use [adl-dominio](../adl-dominio/SKILL.md) se houver dúvida sobre identidade, entidades, fronteiras ou regras. Aqui, derive exemplos de dados para a interface e para o teste.

Na Rodada ou Investigação, guarde as entidades e relações necessárias, a matriz de estados e a fonte da regra. Construa dados sintéticos separados da apresentação, com IDs estáveis. Escolha casos que possam mudar o resultado, como item ausente, títulos iguais com IDs diferentes, texto longo ou evidência discordante.

Reutilize a mesma amostra ao comparar versões ou registre por que ela diverge. Abra o protótipo com os estados pertinentes e confira que voltar à origem preserva a seleção quando fizer parte do aceite. Identifique o que foi simulado e a origem da amostra.
