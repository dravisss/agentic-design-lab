---
name: adl-dominio
description: Modela o domínio de um recorte do Design Lab a partir de uma Story, um episódio de uso ou uma dúvida sobre regra. Use para esclarecer o vocabulário, decidir o que precisa de identidade própria, explicitar regras e investigar fronteiras entre modelos.
---

Siga o [protocolo comum](../../docs/protocolo-agentes.md) no canal autorizado. As instruções de escrita direta abaixo valem apenas para quem tem esse acesso.

# Modelar o domínio de um recorte

Confirme o projeto atual com [agentic-design-lab](../agentic-design-lab/SKILL.md). Parta de uma Story, episódio ou artefato existente e da pergunta que pede modelagem. Recupere o Job, a evidência ou a interface pertinente quando existir. Nomeie o que veio da fonte e o que é interpretação.

## Modele pelo comportamento

1. **Narre um caso concreto.** Diga quem age, o que faz, com quais objetos e em que ordem. Compare com uma variação que possa mudar a regra, a identidade ou a responsabilidade. Quando o material for apenas uma visão, escreva o caso como hipótese a conferir com quem conhece o domínio. [Guia de Domain Storytelling](https://domainstorytelling.org/quick-start-guide)
2. **Use as palavras do trabalho.** Defina só os termos necessários ao caso. Esclareça o que precisa continuar sendo a mesma coisa quando muda de nome, aparece em outra interface ou é referenciado por outra pessoa. Dê identidade própria quando houver continuidade, referências ou um ciclo de mudança independente. Para uma característica resolvida no próprio objeto, modele-a ali e indique onde a regra vale. [Referência de DDD de Eric Evans](https://www.domainlanguage.com/wp-content/uploads/2016/05/DDD_Reference_2015-03.pdf)
3. **Escreva regras que deem para reconhecer em exemplos.** Diga o que precisa continuar verdadeiro, quem pode decidir ou mudar algo quando isso importar, e o que acontece no desvio. Diferencie regra vigente, decisão de modelagem e hipótese de uso. Um comportamento observado na interface pode confirmar uma implementação local e ainda deixar aberta a hipótese que motivou o trabalho.
4. **Dê nome a uma fronteira quando ela explicar uma diferença.** Investigue contextos delimitados se o mesmo termo tiver sentidos distintos ou se fatos e decisões tiverem autoridades diferentes. Mostre o que cruza a fronteira e quem interpreta o dado. Modele agregados quando houver uma regra que precise ser mantida em conjunto. Uma fronteira de modelo, por si só, não pede um serviço separado.

## Registre e confira no Lab

Use uma nota ou ficha existente para guardar recorte, vocabulário, regra, exemplo, variação e dúvida. Dê identidade própria ao registro que precisar ser encontrado, revisado ou reaparecer por relações. Ligue-o à Story, ao Job ou à fonte de origem. Quando a modelagem for uma escolha que vale recuperar, registre as alternativas, a razão e o gatilho de revisão numa decisão ligada.

Reabra o caso a partir da Story ou da interface e confira se alguém consegue explicar o que deve permanecer verdadeiro ao mudar a apresentação. Quando aparecer uma dúvida de viabilidade, entregue a regra, a restrição e o caso demonstrável para [adl-arquitetura](../adl-arquitetura/SKILL.md).

## Exemplo do Lab · Necessidade no Job

Na Story **Recuperar a justificativa e as alternativas de uma escolha**, quem retoma o trabalho filtra os Jobs, abre **Retomar uma decisão com seu contexto** e lê a necessidade. Galeria e lista, sob os Papéis Desenha a experiência e Conduz o produto, abriram a mesma ficha com a mesma necessidade. O Job conserva sua identidade quando muda a vista ou o Papel pelo qual se chega. Papéis e Jobs têm fichas ligadas. A necessidade descreve aquele Job no recorte atual e fica no campo Necessidade. A hipótese permanece no campo ou na relação sob dúvida.

A alternativa é uma ficha de Necessidade com identidade própria. Reabra a decisão se dois Jobs precisarem apontar para a mesma necessidade e compartilhar sua origem, evidência ou revisão. O teste das vistas confirma o modelo em uso no Lab. A validação das hipóteses com pessoas permanece aberta. Para repetir no projeto de método, localize a decisão `decisao-necessidade-no-job`, a Story `story-retomada-recuperar-origem` e a rodada `asset-rounds-r3-jobs-revisada`.
