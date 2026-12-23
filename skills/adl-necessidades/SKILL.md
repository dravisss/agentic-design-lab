---
name: adl-necessidades
description: Mapeia os Papéis e Jobs to Be Done de um produto a partir da sua visão e registra os objetos ligados no Design Lab. Use para descrever quem busca cada resultado, o que precisa para avançar e quais hipóteses precisam de revisão antes de detalhar jornadas e stories.
---

Siga o [protocolo comum](../../docs/protocolo-agentes.md) no canal autorizado. As instruções de escrita direta abaixo valem apenas para quem tem esse acesso.

# Papéis, necessidades e Jobs

Confirme a origem HTTP e a visão vigente com [agentic-design-lab](../agentic-design-lab/SKILL.md). Parta da visão ou do trabalho em uso. Leia o problema, o público, o escopo e as perguntas em aberto. Use também pesquisas e decisões já registradas. Com a visão como única fonte, trate as inferências sobre o uso como hipóteses.

## Monte o mapa

1. **Extraia os usos centrais da visão.** Descreva o que leva alguém a agir e que progresso busca. Considere também quem começa com um trabalho em andamento.
2. **Identifique quem busca esse progresso.** Nomeie o Papel pela responsabilidade que a pessoa assume naquela situação. Use os perfis da visão como exemplos de quem pode assumir o Papel. Uma pessoa pode assumir vários Papéis e um Job pode envolver vários Papéis. Identifique quem faz o Job e anote à parte quem apenas contribui ou se beneficia quando isso ajudar na revisão.
3. **Formule o Job e a necessidade.** Dê ao Job um verbo e um resultado que continuem relevantes se a tela ou a ferramenta mudar. Descreva a necessidade como a condição de que a pessoa depende para avançar. Acrescente um sinal observável de progresso. Una Jobs que chegam ao mesmo resultado e variam só pelo perfil ou pelo artefato. Separe quando o desfecho ou a decisão forem distintos.

Aplique o menor conjunto de Papéis e Jobs que cubra os usos centrais. Revise a cobertura contra a visão e os casos disponíveis. Preserve os usos distintos sem criar uma ficha para cada cargo, tela ou variante de implementação.

## Registre no Design Lab

Use duas bases nativas, **Papéis** e **Jobs**. Crie uma ficha por objeto e reaproveite a ficha existente em revisões. Preserve seu link para que jornadas e stories possam referenciá-la.

- **Papel.** Guarde o nome, a responsabilidade, os perfis possíveis e a fonte.
- **Job.** Guarde o nome, a situação, a **Necessidade** como propriedade do próprio Job, o sinal de progresso e a fonte. Ligue o Job aos Papéis que o realizam por relações nativas. Um Job compartilhado continua sendo uma única ficha.
- **Hipótese.** Marque a afirmação em dúvida na ficha a que ela pertence. Em **Hipótese a revisar**, escreva o que precisa ser conferido. Se a dúvida for sobre quem faz o Job, marque a própria relação como **Papel · hipótese**. Vincule a visão ou a evidência que sustenta a proposta. Diferencie o que está explícito na visão do que foi observado no uso.

Na página de revisão, adicione a coleção de **Jobs** em **Galeria**, com filtro por Papel derivado das relações. Cada cartão mostra a situação, a necessidade, os Papéis ligados e o aviso de hipótese quando couber. Abra a ficha para ver a dúvida específica, o sinal de progresso e a fonte. Use os registros das bases como fonte dos cartões, inclusive quando o mesmo Job aparece em vários filtros.

Para editar as fichas, consulte [Objetos e relações](../../docs/objetos.md), `node adl.mjs objetos --help` ou `adl_objects`. Leia a situação no resumo do Job, a necessidade e a dúvida registrada. Se uma evidência mudar a hipótese, acrescente a referência e revise os Papéis e as Jornadas afetados.

No lote de objetos, crie Papéis com `source: "roles"` e Jobs com `source: "jobs"`. Guarde a situação em `data.summary` e a necessidade em `data.need`. Para uma hipótese no Job, use a ação `propriedade` com `field: "hypothesis"`, nome e valor. Relacione os Papéis com a ação `ligar`.

## Confira antes de entregar

Reabra a página. Confira a cobertura dos usos centrais, teste o filtro por Papel e abra um Job compartilhado a partir de dois filtros para verificar que ambos apontam para a mesma ficha. Entregue o link da página e indique as dúvidas que podem mudar o mapa.

Ao desdobrar um Job, passe os vínculos, a situação inicial, o resultado e a origem para [adl-jornadas](../adl-jornadas/SKILL.md). Use observação, entrevistas ou outros registros de uso quando ajudarem a resolver uma hipótese.

## Exemplo · Retomar uma decisão com seu contexto

Quando alguém volta a um trabalho, o progresso buscado é retomar a decisão com sua justificativa. A necessidade é recuperar a escolha vigente, as evidências e as alternativas ainda abertas. Quem conduz o produto e quem desenha a experiência podem assumir esse Job. Se a visão for a única fonte, marque a atribuição dos Papéis como hipótese e indique o episódio a observar. No projeto de método, a galeria e a lista abriram a mesma ficha sob Papéis diferentes. Esse teste confirma a identidade e os vínculos na interface. As hipóteses de uso seguem abertas.

Use circunstância e progresso para formular o Job. Trate a necessidade como a condição para avançar. O campo Necessidade no Job e os cartões filtráveis são convenções do Design Lab. [Christensen Institute · Jobs to Be Done](https://www.christenseninstitute.org/theory/jobs-to-be-done/)
