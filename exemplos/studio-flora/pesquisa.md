# Benchmark de agenda para salão — Studio Flora

Consulta em 23/12/2026, em páginas públicas e oficiais de três produtos reais de agendamento para salão de beleza: Trinks (Brasil), Fresha (global) e Bonitta (Brasil). Não houve login, teste de produto, contratação, conversa com fornecedor, entrevista com salão nem acesso a dados privados.

Como ler este documento:

- **Achado verificável** é o que está escrito na página oficial citada, com link direto.
- **Inferência** é leitura nossa sobre o que isso pode significar para o Studio Flora; não é fato comprovado no salão.
- **Lacuna** é o que a fonte pública não permite concluir e que precisaria de teste ou outra evidência.

## 1. Trinks (Brasil)

**URLs primárias consultadas**

- https://ajuda.trinks.com/menu-agenda
- https://ajuda.trinks.com/agenda
- https://negocios.trinks.com/agendamento-online-para-salao-de-beleza/

### Achados verificáveis

- Ao criar um agendamento pelo balcão, a central de ajuda afirma que "o sistema valida automaticamente se o horário escolhido está disponível para aquele profissional — sem sobreposição com outros agendamentos, ausências ou horários fora do expediente".
- A agenda é exibida em colunas por profissional, com filtros por profissional, serviço e status, e permite criar agendamento clicando em um horário livre da coluna.
- A página de ajuda registra ausência do profissional na agenda para bloquear horários e evitar novos agendamentos naquele intervalo.
- A central de ajuda descreve a **Fila de Espera** como coluna à esquerda da agenda para estabelecimentos que atendem por ordem de chegada ou precisam encaixar clientes sem hora marcada; quando um profissional fica disponível, o card da fila migra para a coluna dele.
- A página de configurações da agenda diz que o status de agendamentos cancelados não fica visível por padrão "para deixar sua agenda livre para outras reservas e não causar confusão entre os horários disponíveis".
- A página comercial informa agendamento online 24h por link próprio, que o cliente marca sozinho e o horário cai automaticamente na agenda do sistema, e que a confirmação ou cancelamento pelo próprio link devolve o horário à disponibilidade.
- A mesma página lista canais de autoatendimento: hotsite, Google, Instagram, WhatsApp Business, aplicativo Trinks e API.

### Inferências para o Studio Flora

- O produto trata a agenda como fonte única: balcão, autoatendimento e profissional olham a mesma base.
- Validação de sobreposição não é só uma tela bonita; é uma regra do sistema no momento de gravar.
- Cancelamento que libera o intervalo é comportamento esperado, não exceção artesanal.
- A recepção continua com papel ativo: encaixe, remarcação e fila de espera convivem com o autoatendimento.
- Para o nosso caso, a Fila de Espera da Trinks sugere que "sem vaga hoje" pode virar lista de espera, mas isso é uma escolha de escopo, não uma obrigação da primeira entrega.

### Lacunas

- A ajuda descreve o comportamento esperado, não o mecanismo sob duas confirmações simultâneas. Não diz o que a segunda cliente vê quando o horário é ocupado entre a escolha e a confirmação.
- Não encontramos regra pública detalhada para **sobreposição parcial** entre serviços de durações diferentes (por exemplo, corte de 45 min às 18h e tentativa de encaixe às 18h30).
- A página não permite saber se a validação é feita no servidor, no cliente ou em ambos.
- É documentação e marketing do fornecedor, não uma verificação independente nem uma medição no Studio Flora.

## 2. Fresha (global)

**URLs primárias consultadas**

- https://www.fresha.com/help-center/knowledge-base/calendar/101735-set-up-dynamic-reassignment-for-appointments
- https://www.fresha.com/help-center/knowledge-base/calendar/23-set-up-and-manage-your-waitlist
- https://fresha.com/for-business/features/scheduling

### Achados verificáveis

- A ajuda de **Dynamic reassignment** descreve que, quando uma cliente pede uma profissional específica no agendamento online, o Fresha verifica se algum agendamento existente (feito com "qualquer profissional") pode ser reatribuído para outro membro disponível. A troca é automática "para que menos reservas sejam recusadas".
- A reatribuição exige que o novo profissional ofereça o mesmo serviço, pelo mesmo preço e duração; não há limite de quantas vezes um agendamento pode ser reatribuído; um prazo mínimo antes do atendimento ("appointment lead time") impede reatribuições de última hora; e cada reatribuição aparece no registro de atividade do agendamento, com profissional original, novo profissional e motivo.
- A ajuda da **waitlist** permite escolher entre "You pick" (revisão manual) e "Automatically book" (notificar clientes quando uma vaga abre); a prioridade pode ser "First in line", "Highest value" ou "Offer to all", com a primeira a reservar garantindo o horário; clientes podem entrar na lista online e pedir qualquer horário preferido ou só dentro do horário de funcionamento.
- A página de recursos afirma que o calendário "prevents double-booking", que os horários exibidos aos clientes respeitam a disponibilidade da equipe e que agendamentos em grupo alinham durações para evitar sobreposição; também cita recursos/equipamentos que não podem ser reservados duas vezes, políticas de cancelamento, depósitos e lembretes automáticos.

### Inferências para o Studio Flora

- Em salões com mais de uma profissional, uma estratégia para conflito é **remanejar** quem não exigiu profissional específica, em vez de recusar a nova cliente. No Studio Flora, o caso é mais estreito: Lia e Ana pedem Bia, então não há para onde remanejar sem mudar a preferência da cliente.
- A ideia de registrar o motivo de uma alteração é útil para a recepção e para a profissional confiarem na agenda; no nosso recorte, o registro de cancelamento já aparece na Story `cancelar-libera`.
- A waitlist resolve vaga de última hora, mas tem regras de prioridade e notificação que o salão pequeno precisaria saber operar. É candidata a versão posterior, não ao primeiro recorte.
- O Fresha mostra que "prevenir sobreposição" é promessa comum de mercado; para o Studio Flora, o diferencial a testar é a clareza do conflito para a cliente que perde a vaga.

### Lacunas

- A documentação não explica o mecanismo de concorrência (duas clientes confirmando o mesmo horário no mesmo instante) nem a interface de erro vista pela cliente.
- Não fica claro se a cliente é avisada quando seu agendamento é reatribuído para outra profissional; a página só diz que o serviço, preço e duração são iguais.
- Não verificamos se o Fresha opera no Brasil com as mesmas condições nem como um salão pequeno brasileiro usaria os recursos.
- São páginas oficiais do fornecedor, sem teste independente.

## 3. Bonitta (Brasil)

**URL primária consultada**

- https://bonitta.app

### Achados verificáveis

- A página inicial afirma "Bloqueio de conflitos: duas clientes nunca caem no mesmo horário da mesma profissional".
- A mesma página anuncia "Encaixe e lista de espera: quando alguém cancela, o horário é oferecido para quem está esperando".
- Diz que cada profissional tem "seu horário, folga e intervalo respeitados na agenda" e que a recepcionista gerencia todas as agendas em uma única tela.
- Promete agendamento online 24h em que a cliente escolhe serviço, profissional e horário sem criar conta nem baixar aplicativo, e confirmação/lembrete pelo WhatsApp oficial da Meta.
- A descrição da assistente por IA diz que ela "consulta a agenda real e só agenda depois que a cliente confirma".

### Inferências para o Studio Flora

- O posicionamento é próximo do nosso: salão pequeno, agenda única, autoatendimento sem atrito e recepção no controle.
- O bloqueio de conflito é vendido como promessa de primeira linha; isso reforça que a reserva atômica é o risco central a demonstrar no protótipo, não um detalhe de implementação.
- A lista de espera aparece como resposta natural ao cancelamento; para o Studio Flora, fica como pergunta aberta e possibilidade de release futura.

### Lacunas

- A fonte é uma página de marketing, sem central de ajuda ou documentação técnica que descreva a regra de conflito.
- Não há informação sobre sobreposição parcial, comportamento em cliques simultâneos nem sobre o que a cliente vê quando perde o horário.
- A promessa "nunca caem no mesmo horário" não foi testada por nós nem acompanhada de evidência pública.

## Síntese comparativa

| Tema | Trinks | Fresha | Bonitta | Leitura para o Studio Flora |
| --- | --- | --- | --- | --- |
| Agenda por profissional | Sim, colunas por profissional na ajuda | Sim, disponibilidade por membro da equipe | Sim, cada profissional com horário, folga e intervalo | A agenda única por profissional é ponto de partida, não diferencial |
| Bloqueio de sobreposição | Validação automática no balcão, inclusive contra ausências | "Prevents double-booking" e recursos sem duplicidade | Promete bloquear conflitos | Precisa ser regra compartilhada entre autoatendimento e recepção |
| Sobreposição parcial | Não detalhada | Não detalhada | Não detalhada | Lacuna do benchmark e risco a testar com 18h–18h45 x 18h30 |
| Duas confirmações simultâneas | Não documentado | Não documentado | Não documentado | Risco central da hipótese; precisa de teste com duas sessões |
| Alternativa ao horário ocupado | Fila de espera e remarcação | Reatribuição automática e waitlist | Lista de espera e encaixe | Nosso primeiro recorte prioriza alternativa imediata sem reescolher serviço |
| Cancelamento libera vaga | Sim, status cancelado libera a agenda | Sim, waitlist notifica a vaga | Sim, lista de espera é acionada | Story `cancelar-libera` cobre a regra básica; waitlist fica para depois |
| Balcão e autoatendimento | Ambos na mesma agenda | Calendário único com equipe e clientes | Recepcionista vê todas as agendas | A recepção precisa ver a reserva feita online e não pode sobrepor |
| Profissional vê o próprio dia | App Trinks Profissional com agenda | Ferramentas de escala e disponibilidade da equipe | Cada profissional com sua agenda | Visão `Meu dia` entra como leitura da mesma agenda |
| Gestão/ocupação | Relatórios e gestão no sistema | Relatórios de agenda e desempenho | Relatórios e caixa | Primeira leitura de ocupação deve ser simples, sem financeiro no recorte inicial |

## Decisões de produto informadas pelo benchmark (não são prova)

1. Uma única agenda para autoatendimento, balcão e profissional.
2. A duração inteira do serviço ocupa a agenda; sobreposição parcial é recusada.
3. A confirmação de reserva precisa ser atômica entre dois canais; a segunda tentativa recebe conflito e não grava.
4. Quem perde o horário mantém serviço e profissional e escolhe a próxima vaga sem reiniciar.
5. A recepção opera com a mesma regra da cliente; encaixe fora da duração não é silencioso.
6. Lista de espera, sinal, lembretes automáticos e relatórios financeiros ficam fora do primeiro recorte, como perguntas e releases posteriores.

## Lacunas de pesquisa e próximos testes

- Rodar o primeiro ensaio com duas sessões simultâneas (Lia e Ana confirmando 18h) e uma tentativa da recepção de encaixar 18h30 sobre 18h–18h45; registrar sobreposições, reservas confirmadas e conclusão da alternativa.
- Observar se a cliente entende "18h não está mais livre" e se escolhe 18h45 sem reescolher serviço/profissional.
- Perguntar à recepção se a recusa de sobreposição parcial atrapalha um encaixe real ou se ela precisa de um caminho explícito de exceção.
- Decidir, com evidência de uso, entre mostrar o primeiro horário de amanhã e oferecer lista de espera quando não há vaga hoje.
- Nenhuma entrevista foi feita; nenhuma hipótese deste documento foi validada no Studio Flora.

## Fontes

- Trinks, "Como funciona cada parte e cada interação na página de Agenda?": https://ajuda.trinks.com/menu-agenda
- Trinks, "Agenda": https://ajuda.trinks.com/agenda
- Trinks, "Agendamento Online Para Salão de Beleza": https://negocios.trinks.com/agendamento-online-para-salao-de-beleza/
- Fresha, "Set up booked appointment reassignment": https://www.fresha.com/help-center/knowledge-base/calendar/101735-set-up-dynamic-reassignment-for-appointments
- Fresha, "Manage waitlist settings": https://www.fresha.com/help-center/knowledge-base/calendar/23-set-up-and-manage-your-waitlist
- Fresha, "Salon Scheduling Software": https://fresha.com/for-business/features/scheduling
- Bonitta, página inicial: https://bonitta.app
