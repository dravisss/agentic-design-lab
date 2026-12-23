# Workflow e skills · v0.1

Confirme a instância e a página em que vai trabalhar com [agentic-design-lab](../skills/agentic-design-lab/SKILL.md). A edição do projeto acontece no Design Lab com MetanoiaDocs. Cada instância tem origem, banco e sessão próprios.

Escolha pela pergunta que você tem agora. Comece pela visão se a ideia ainda está aberta, pela adoção se o produto já existe ou pela retomada se há uma versão em andamento. Use as etapas abaixo como caminhos de ida e volta.

Consulte o [protocolo comum](protocolo-agentes.md) antes de escolher o método. Em sala ou cópia offline use apenas o conector recebido. Os comandos da base pessoal abaixo se aplicam a quem tem acesso direto.

- **Colaborar em uma sala de equipe**. [adl-colaborar](../skills/adl-colaborar/SKILL.md). Confira o convite, as permissões e a versão antes de enviar uma análise para revisão.
- **Trabalhar sem rede e sincronizar a fila**. [adl-offline](../skills/adl-offline/SKILL.md). Prepare a cópia local, retome sugestões e confira o reenvio após reconectar.

## Como escolher e executar

Com o projeto aberto, use `node adl.mjs wiki skills ORIGEM "o que quero fazer"` ou `adl_skills` com o campo `question`. Leia a skill por `node adl.mjs wiki skill ORIGEM NOME` ou `adl_read_skill`. Se a pergunta couber em dois métodos, escolha pelo que precisa ficar registrado. Por exemplo, uma dúvida sobre quem usa o produto leva a Necessidades. A coleta de indícios para conferir essa hipótese leva a Pesquisa.

Para uma ficha existente, consulte [Objetos e relações](objetos.md), `node adl.mjs objetos --help` ou `adl_objects` quando disponível. Confira o projeto e leia a ficha antes de escrever. Reutilize o ID, respeite a revisão, altere apenas o solicitado e reabra o registro pelo link. Se duas pessoas editarem ao mesmo tempo, leia a nova versão e compare as diferenças antes de reenviar.

Ao receber uma Story, use `node adl.mjs wiki context LINK` ou `adl_story_context`. Ao transferir o trabalho, registre o resultado, os limites, a próxima ação e as fontes versionadas no [checkpoint](wiki.md). Outra sessão deve conseguir abrir a evidência pelo link da Story.

## Começar ou retomar

- **Criar um projeto com base própria**. [adl-novo-projeto](../skills/adl-novo-projeto/SKILL.md). Para ir de um brief às fichas ligadas, use o roteiro [Do brief ao Story Map](comecar-adl.md).
- **Partir de um produto existente**. [adl-adotar](../skills/adl-adotar/SKILL.md). Ligue a origem, a tarefa e o que já funciona ao projeto do Lab.
- **Voltar a um trabalho em andamento**. [adl-retomar](../skills/adl-retomar/SKILL.md). Recupere a decisão em aberto, a justificativa, as alternativas e a versão de referência antes de continuar.

## Entender o problema e para quem

- **Definir o que o produto pretende mudar**. [adl-produto](../skills/adl-produto/SKILL.md). Registre a visão, as pessoas, os problemas, os limites e o primeiro resultado a observar.
- **Identificar quem precisa avançar, em quê e em qual situação**. [adl-necessidades](../skills/adl-necessidades/SKILL.md). Registre Papéis e Jobs ligados. Guarde a necessidade no Job, marque as hipóteses e confira os cartões por Papel.
- **Investigar uma dúvida ou buscar referências**. [adl-pesquisa](../skills/adl-pesquisa/SKILL.md). Registre uma pergunta testável, as evidências de uso, as fontes e o próximo ensaio em Biblioteca → Investigações.

## Mapear a experiência e a primeira fatia

- **Desenhar o percurso de uma pessoa**. [adl-jornadas](../skills/adl-jornadas/SKILL.md). Ligue a Jornada aos Papéis e Jobs. Descreva o gatilho, a chegada e os desvios relevantes.
- **Desdobrar a jornada em Passos e Stories**. [adl-stories](../skills/adl-stories/SKILL.md). Ordene as ações, registre regras e exemplos de aceite, acompanhe o status e confira o recorte mínimo no Story Map e em Camadas.
- **Combinar o que cabe numa versão**. [adl-releases](../skills/adl-releases/SKILL.md). Ligue as Stories à Release e confira o resultado esperado, o critério de sucesso e as evidências da entrega.

## Definir as regras e a solução técnica

- **Esclarecer conceitos, identidade e regras**. [adl-dominio](../skills/adl-dominio/SKILL.md). Mapeie o vocabulário, as fronteiras e as regras que precisam valer em exemplos e exceções.
- **Escolher uma abordagem técnica ou desenhá-la**. [adl-arquitetura](../skills/adl-arquitetura/SKILL.md). Use Pesquisa para comparar alternativas e provas. Use Desenho para registrar o estado atual e o proposto, com as vistas necessárias e os vínculos com regras e decisões.
- **Dar forma aos dados da experiência**. [adl-dados](../skills/adl-dados/SKILL.md). Registre exemplos fictícios e estados limite ligados às Stories. Abra uma questão de domínio se o exemplo expuser uma regra incerta.

## Explorar, desenhar e prototipar

- **Propor caminhos para a mesma tarefa**. [adl-divergir](../skills/adl-divergir/SKILL.md). Formule alternativas comparáveis e o que cada uma ajuda a descobrir.
- **Definir ou aprofundar a marca**. [adl-marca](../skills/adl-marca/SKILL.md). Registre direção, tom e aplicações para avaliar com exemplos.
- **Desenhar a interface e a navegação**. [adl-design](../skills/adl-design/SKILL.md). Ligue telas, padrões e componentes às tarefas que orientam as escolhas.
- **Experimentar a experiência antes de implementar**. [adl-prototipo](../skills/adl-prototipo/SKILL.md). Registre uma Rodada navegável ligada à Interface, à Story e à tarefa de teste.

## Inventariar e evoluir algo existente

- **Localizar telas, estados e fontes**. [adl-inventariar](../skills/adl-inventariar/SKILL.md). Registre o que existe e a procedência de cada evidência.
- **Isolar uma parte da implementação**. [adl-extrair](../skills/adl-extrair/SKILL.md). Prepare uma amostra local com dependências, origem e limites conhecidos.
- **Ligar telas, componentes, tokens e estudos**. [adl-relacionar](../skills/adl-relacionar/SKILL.md). Crie vínculos verificáveis para navegar entre o produto e suas fontes.
- **Organizar referências para reuso**. [adl-catalogar](../skills/adl-catalogar/SKILL.md). Registre amostras e padrões consultáveis no catálogo.
- **Experimentar uma mudança visual**. [adl-reestilizar](../skills/adl-reestilizar/SKILL.md). Crie uma variante ligada à versão de partida e confira o mesmo gesto.
- **Rever usos, lacunas e inconsistências**. [adl-auditar](../skills/adl-auditar/SKILL.md). Registre achados com evidência, impacto e recorte prioritário.
- **Atualizar o catálogo após uma mudança**. [adl-sincronizar](../skills/adl-sincronizar/SKILL.md). Confira fontes alteradas, atualize vínculos e registre o que precisa de nova verificação.

## Revisar, guardar a decisão e entregar

- **Aplicar feedback ou comparar rodadas**. [adl-revisao](../skills/adl-revisao/SKILL.md). Vincule comentários e observações a cada alternativa. Registre a decisão de revisão, os motivos e o que o teste mostrou.
- **Guardar o que foi aprendido**. [adl-memoria](../skills/adl-memoria/SKILL.md). Ligue pergunta, evidência, alternativas, justificativa e condição para reabrir a escolha.
- **Passar uma versão adiante**. [adl-entrega](../skills/adl-entrega/SKILL.md). Reúna a versão escolhida, a decisão, os artefatos, os limites e o teste que outra pessoa pode repetir.

## Quando voltar uma etapa

Se uma Story expõe uma regra ambígua, volte ao domínio. Se uma rodada contradiz uma hipótese sobre alguém, volte ao Job e confira a Jornada. Quando a escolha muda, reabra a decisão e atualize a Release que depende dela.

Os projetos registram suas evidências e escolhas em páginas e objetos ligados. Veja também [Biblioteca e engenharia reversa](library.md) e [artefatos de uma Rodada](../skills/agentic-design-lab/references/artefatos.md). A CLI anterior de projetos, documentos e rodadas está documentada no [protocolo histórico](protocol.md).
