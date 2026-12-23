---
name: adl-entrega
description: Preparar uma entrega reconstruível de uma rodada do Lab ou a retomada por outro agente.
---

Siga o [protocolo comum](../../docs/protocolo-agentes.md) no canal autorizado. As instruções de escrita direta abaixo valem apenas para quem tem esse acesso.

## Antes da passagem

Vincule a mudança implementada à Story, à decisão vigente e à prova reproduzível. Diga o que mudou, o limite da verificação e quais outras Stories ou interfaces podem ser afetadas. Confira a origem após a revisão. Se só existir uma sugestão local ou pendente, identifique o responsável pela próxima ação. Na ausência de canal autorizado, entregue um resumo que a equipe possa aplicar. Nunca inclua o convite no pacote.

# Entregar uma versão reconstruível

Confirme projeto, Interface, versão vigente, escolhas e comentários com [agentic-design-lab](../agentic-design-lab/SKILL.md). Abra a decisão que identifica a versão escolhida. Havendo apenas uma rodada em revisão, declare esse estado na entrega e use o link dessa rodada.

Crie ou atualize uma página de entrega no Lab com a versão, a decisão, as Stories cobertas, os artefatos, o gesto de teste e as limitações. Se houver pacote, reúna somente as fontes e os arquivos autorizados a partir da rodada escolhida. Para HTML incorporado, use **Baixar HTML** na página de origem. Para fonte React ou equivalente, use o procedimento de compilação do projeto do protótipo e confira o resultado descompactado em uma pasta própria. [Artefatos no Lab](../agentic-design-lab/references/artefatos.md)

Reabra a entrega e execute o gesto principal a partir dela. Registre como outra pessoa pode localizar a versão, repetir o teste e retomar a decisão. Revise o conteúdo e o destinatário antes de qualquer envio externo autorizado. Para retomar no próprio projeto, use [adl-retomar](../adl-retomar/SKILL.md).
