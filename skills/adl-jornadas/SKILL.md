---
name: adl-jornadas
description: Cria e revisa jornadas de produto no Design Lab a partir da visão vigente e de Jobs e Papéis já mapeados. Use para descrever um percurso de uso com gatilho, ações, desvios e resultado observável e registrá-lo como objeto ligado ao Job e aos Papéis.
---

Siga o [protocolo comum](../../docs/protocolo-agentes.md) no canal autorizado. As instruções de escrita direta abaixo valem apenas para quem tem esse acesso.

# Mapear jornadas no Design Lab

Uma jornada mostra como alguém avança de uma situação inicial até um resultado que importa. Confirme o projeto com [agentic-design-lab](../agentic-design-lab/SKILL.md) e abra a visão vigente e as fichas de Job e Papel. Use a visão para escolher um recorte pertinente, o Job para definir o progresso esperado e a necessidade registrada nele para identificar o que a pessoa precisa ao longo do percurso.

## Desenhe o percurso

1. **Escolha um Job principal e um Papel de referência.** Nomeie quem conduz a ação neste caso. Em jornadas de investigação ou avaliação, identifique também quem é observado quando isso muda o percurso. Se ainda faltar uma definição de Job ou Papel, volte ao mapa de necessidades com [adl-necessidades](../adl-necessidades/SKILL.md).
2. **Marque o começo e o fim.** Descreva o acontecimento que dispara a jornada e o resultado que a pessoa quer alcançar. Defina um sinal que permita reconhecer o fim em um caso concreto. Se a jornada orienta um teste, diga qual observação sustentaria a hipótese e qual pediria outra explicação.
3. **Descreva o percurso principal.** Escreva cada ação com verbo, objeto e, quando fizer diferença, o sinal de que a pessoa pode seguir. Identifique mudanças de Papel e condições de passagem relevantes. Limite o caminho às ações necessárias para o resultado escolhido.
4. **Acrescente desvios e retornos.** Diga o que muda, o que a pessoa faz e onde retoma ou encerra o percurso. Abra uma jornada própria para produto novo ou existente quando a diferença mudar de forma relevante as ações, decisões ou o resultado. Se o trecho principal e o desfecho forem os mesmos, registre uma variação de entrada. Em uma jornada transversal, ligue os Papéis que podem realizá-la, escolha o Papel de referência em cada ensaio e indique a que trabalho ele volta.
5. **Revise em um caso.** Percorra o cenário do gatilho ao fim e experimente pelo menos um desvio que importe para a decisão. Separe observações de inferências. Marque como hipótese o ponto em dúvida e anote o que permitiria revê-lo.

## Registre no Design Lab

Use a base **Jornadas** e preserve o link de uma ficha existente ao revisá-la. Ligue o objeto ao **Job de origem** e aos **Papéis** por relações nativas. Mantenha a necessidade na ficha do Job. Registre título, resumo, gatilho, resultado esperado e estado do percurso. No corpo editável, descreva o percurso, os desvios e retornos, um exemplo, o critério de conclusão e as hipóteses pertinentes com suas fontes.

Em projetos existentes, consulte [Objetos e relações](../../docs/objetos.md), `node adl.mjs objetos --help` ou `adl_objects`. Localize a Jornada pelo ID e confira o gatilho, o resultado e os vínculos antes de alterá-la. Ao dividir um percurso, revise quais Passos e Stories pertencem a cada Jornada. Confirme a mudança na página de Experiência.

No lote de objetos, use `source: "journeys"` ao criar a Jornada. Grave o gatilho em `data.trigger`, o resultado em `data.outcome` e o texto do primeiro ensaio em `data.slice`. Use a ação `ligar` para relacionar o Job e os Papéis.

As ações podem ficar descritas na ficha. Crie ou reutilize um objeto **Passo** quando uma ação precisar de referência ou detalhamento próprio. Use [adl-stories](../adl-stories/SKILL.md) quando houver uma fatia de produto a definir, com benefício e exemplo de aceite. Mantenha as ligações de volta à jornada e ao Job.

Reabra a ficha para conferir os vínculos e o resultado observável. Entregue o link e as hipóteses que podem mudar o percurso.

## Exemplo · Da dúvida sobre o uso à pergunta testável

O Papel Investiga o uso parte de uma dúvida sobre a perda de contexto. O Job é Entender o que as pessoas precisam. A saída é uma pergunta que indica quem observar, em qual situação e o que contaria como evidência. Com a visão como única fonte, a hipótese fica explícita e a jornada segue até a formulação da pergunta. A observação posterior pode reabrir a necessidade. [Método de mapeamento de jornadas](https://www.nngroup.com/articles/journey-mapping-101/)
