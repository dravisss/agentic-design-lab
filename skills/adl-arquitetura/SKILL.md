---
name: adl-arquitetura
description: Pesquisa alternativas e desenha arquitetura para um recorte do Design Lab. Use o modo Pesquisar para comparar abordagens e testar incertezas. Use o modo Desenhar para explicar responsabilidades, dependências e fluxos e registrar a decisão técnica.
---

Siga o [protocolo comum](../../docs/protocolo-agentes.md) no canal autorizado. As instruções de escrita direta abaixo valem apenas para quem tem esse acesso.

# Pesquisar e desenhar arquitetura

Confirme o projeto atual com [agentic-design-lab](../agentic-design-lab/SKILL.md). Entre pela Story, restrição técnica ou arquitetura existente. Recupere a ação que a pessoa precisa conseguir realizar, as regras pertinentes e a evidência do comportamento atual. Use [adl-dominio](../adl-dominio/SKILL.md) quando a dúvida estiver no significado, na identidade ou na regra do produto.

Escolha o modo **Pesquisar** quando ainda houver alternativas ou incerteza de viabilidade. Escolha **Desenhar** quando houver uma abordagem para detalhar ou uma arquitetura existente para explicar. Se o desenho revelar uma dependência que possa invalidar a escolha, volte à pesquisa com esse cenário.

## Modo Pesquisar

1. **Defina um cenário comum.** Descreva a ação, o componente ou serviço envolvido, a condição de uso ou de falha, e a resposta observável. Quando houver um limite real de tempo, capacidade ou custo, use-o como medida. Um sinal funcional verificável basta quando o critério é conseguir concluir a ação. [Cenários de qualidade do arc42](https://faq.arc42.org/questions/C-10-2/)
2. **Compare opções reais sob o mesmo cenário.** Inclua a solução em uso quando for viável mantê-la. Examine fontes locais, documentação primária e versões relevantes para cada opção. Registre dependências, ganhos, custos ou efeitos colaterais, e a incerteza capaz de mudar a escolha. Use cenários e compensações do ATAM como referência. Reserve a avaliação formal para decisões com riscos e qualidades em tensão. [ATAM do Software Engineering Institute](https://www.sei.cmu.edu/library/the-architecture-tradeoff-analysis-method/)
3. **Teste a incerteza decisiva.** Quando couber, rode a menor prova que discrimine as opções. Registre condição, ação, resultado, fonte e o que a prova cobre. Diferencie constatado, inferido e pendente. Saia com uma recomendação justificada ou com o próximo ensaio capaz de resolver a dúvida.

Registre a comparação como investigação no Lab. Ligue-a à Story, à restrição, às fontes e à prova, e preserve a referência à opção vigente.

## Modo Desenhar

1. **Parta do que a solução precisa preservar.** Escolha a parte do sistema afetada e registre quem faz o quê, onde o dado ou artefato é mantido e quais interfaces e dependências são necessárias. Esboce também o comportamento na falha que motivou a escolha. Essa passagem dos requisitos para responsabilidades e interfaces vem do ADD. [Attribute-Driven Design do Software Engineering Institute](https://www.sei.cmu.edu/library/attribute-driven-design-method-collection/)
2. **Escolha a vista pela pergunta.** Use contexto para mostrar pessoas, fronteiras e sistemas externos. Use contêineres para distribuir responsabilidades entre aplicações e depósitos de dados. Use uma vista dinâmica quando a ordem das chamadas ou o desvio diante de uma falha fizer diferença. Guarde a fonte editável quando houver diagrama. [Vistas do C4](https://c4model.com/diagrams) · [Vista dinâmica do C4](https://c4model.com/diagrams/dynamic)
3. **Registre a decisão significativa.** Guarde contexto, estado, escolha e consequências em um ADR. No Lab, ligue ainda a Story, as alternativas, a vista e a prova pertinente. Diga o que levaria a reabrir a escolha. Mantenha distinguíveis o desenho observado e a proposta. Uma recomendação pode ficar como proposta até a escolha da pessoa responsável. [ADRs de Michael Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)

Reabra a decisão a partir da Story. Confira se a vista explica as responsabilidades e dependências que fazem diferença, se a prova pode ser repetida e se suas limitações ficam claras.

## Exemplo do Lab · HTML arquivado do Atlas

**Pesquisar.** Com o Lab disponível e a prévia de origem indisponível, abrir a Biblioteca, alternar para Skills e lacunas, voltar a Percursos e chegar ao detalhe de um passo. A incorporação da prévia ao vivo acompanharia mudanças na origem, da qual dependeria para abrir. A edição HTML arquivada pode abrir sem aquela origem, mas exige arquivar outra versão para atualizar. No ensaio, a origem recusou conexão, o arquivo do Lab respondeu e o navegador exibiu o detalhe do passo 3.

**Desenhar.** A Biblioteca referencia um HTML armazenado no Lab. Ao abrir a página, o Lab busca o arquivo e o navegador monta o Atlas em um iframe isolado. A prévia é referência de procedência. A vista precisa deixar legível que a edição depende do Lab e do arquivo armazenado. O ADR registra a opção descartada, o custo de atualizar a cópia e o gatilho de revisão, como precisar de atualizações automáticas ou de serviços externos. A prova cobre a falha da prévia de origem com o Lab disponível.

No projeto de método, localize a Story `story-arquitetura-ligar-fluxo-e-prova`, a decisão `r3-decisao-html-arquivado`, a prova `r3-prova-tecnica-vistas-e-atlas` e a página `pesquisa-atlas-da-pergunta-a-entrega`.
