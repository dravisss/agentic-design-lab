# Studio Flora · O que testar em cada entrega

As três entregas são propostas. As fichas mostram o planejamento do salão fictício. A prova técnica cobre o conflito de reservas e o protótipo simula as escolhas de Ana. Ainda precisamos testar a experiência com clientes e a recepção.

## 1. Releases propostas

| Release proposta | Resultado para quem | Stories incluídas | Critério de sucesso de ponta a ponta | Depende de | Estado |
| --- | --- | --- | --- | --- | --- |
| `release-agenda-unica` — Agenda única | Cliente e recepção compartilham a mesma agenda: duas pessoas disputando as 18h com Bia terminam com uma única reserva confirmada, e a recepção não consegue encaixar 18h30 sobre um corte das 18h às 18h45. | `servico`, `livres`, `reserva`, `retomada`, `agenda-recepcao`, `sobreposicao-parcial` | Com Lia e Ana confirmando 18h no mesmo instante e a recepção tentando 18h30: zero sobreposições na agenda de Bia; exatamente uma confirmação para 18h; a outra cliente vê a lista atualizada e, quando a grade oferece 19h, confirma 19h sem reescolher serviço nem profissional; a recepção recebe recusa e só vê 18h45 se estiver livre. Sem alternativa livre, o resultado esperado é 'sem horário hoje', não uma reserva inventada. | — | Proposta; sem evidência de uso |
| `release-balcao-completo` — Balcão sem beco | Cliente e recepção sabem o que fazer quando hoje não tem vaga ou quando um atendimento é cancelado, sem furar a agenda. | `sem-vagas`, `cancelar-libera` | Com a agenda de Bia cheia, a cliente vê o primeiro horário de amanhã às 9h mantendo corte e Bia selecionados; depois de cancelado o corte das 18h, a vaga das 18h às 18h45 volta a aparecer livre e pode ser reservada. | `release-agenda-unica` | Proposta; sem evidência de uso |
| `release-leitura-equipe` — Leitura e decisão da equipe | Bia confere o próprio dia e responde se um encaixe cabe; a gestão lê a ocupação e fecha um turno ocioso sem depender da recepção. | `meu-dia`, `responder-encaixe`, `ocupacao-semana`, `fechar-turno` | Bia vê o corte das 18h às 18h45 e o próximo atendimento às 19h30, responde que 18h45–19h30 é a única faixa que cabe para um encaixe de 45 min e, sem faixa livre, diz que não cabe hoje. A ocupação mostra 5 cortes reservados e 3 faixas livres na terça; a gestão fecha o turno após as 18h45 quando não há reserva nele e o fechamento é recusado se houver reserva. | `release-agenda-unica` | Proposta; sem evidência de uso |

Fora das três releases (perguntas e candidatos para depois, não comprometidos): lista de espera, sinal/PIX, lembretes automáticos por WhatsApp, bloqueio de ausência pela própria profissional, comissão, estoque e relatório financeiro. O benchmark mostra que esses recursos existem no mercado, mas o primeiro ensaio não precisa deles para testar o risco da agenda única.

## 2. Vínculos propostos

### Jornada → Job → Papel → Stories

| Jornada | Job | Papel de referência | Stories por passo | Primeiro ensaio local da jornada | Release global |
| --- | --- | --- | --- | --- | --- |
| `corte` | `garantir-horario` | `cliente` | `escolher`: `servico`; `horario`: `livres`, `sem-vagas`; `confirmar`: `reserva`, `retomada` | `servico`, `livres`, `reserva`, `retomada` | `release-agenda-unica`; `sem-vagas` vai para `release-balcao-completo` |
| `balcao` | `encaixar-balcao` | `recepcao` | `consultar`: `agenda-recepcao`; `encaixar`: `sobreposicao-parcial`, `cancelar-libera` | `agenda-recepcao`, `sobreposicao-parcial` | `release-agenda-unica`; `cancelar-libera` vai para `release-balcao-completo` |
| `dia-profissional` | `conferir-dia` | `profissional` | `conferir`: `meu-dia`; `responder`: `responder-encaixe` | `meu-dia`, `responder-encaixe` | `release-leitura-equipe` |
| `ocupacao` | `decidir-turno` | `gestao` | `ler`: `ocupacao-semana`; `decidir`: `fechar-turno` | `ocupacao-semana`, `fechar-turno` | `release-leitura-equipe` |

### Primeiro ensaio local da jornada x prioridade global por Release

O campo `recorteMinimo` de cada Story define o **primeiro ensaio local da jornada**: o mínimo observável para percorrer aquela jornada isolada, como o formato do kit exige. Ele não é a prioridade global de entrega. A prioridade global é dada pela ordem das releases em `releases.json`:

1. `release-agenda-unica`
2. `release-balcao-completo`
3. `release-leitura-equipe`

Assim, `dia-profissional` e `ocupacao` têm seus primeiros ensaios locais definidos (`meu-dia` + `responder-encaixe`; `ocupacao-semana` + `fechar-turno`), mas esses ensaios ficam na última release porque a prioridade global é o risco de conflito na agenda única, compartilhado entre cliente e recepção. O **primeiro ensaio global** é a união dos recortes locais de `corte` e `balcao`: `servico`, `livres`, `reserva`, `retomada`, `agenda-recepcao`, `sobreposicao-parcial` — seis Stories na `release-agenda-unica`. O recorte local de uma jornada não a promove para a primeira entrega.

### Justificativa do recorte mínimo por risco

O maior risco é o **horário fantasma**: o horário aparece livre, mas duas confirmações simultâneas gravam dois atendimentos, ou a recepção grava um encaixe que invade parte de outro. Por isso o primeiro ensaio global cobre:

- o serviço de 45 min e seu preço (`servico`), porque a duração é o que gera o bloqueio;
- a disponibilidade que respeita a duração inteira (`livres`);
- a confirmação atômica entre Lia e Ana (`reserva`);
- a volta da cliente que não conseguiu as 18h, sem reescolher serviço ou profissional e sem prometer horário (`retomada`);
- a leitura da mesma agenda pela recepção (`agenda-recepcao`);
- a recusa de sobreposição parcial no balcão (`sobreposicao-parcial`).

Ficam fora do primeiro ensaio global, como complemento, `sem-vagas`, `cancelar-libera`, `meu-dia`, `responder-encaixe`, `ocupacao-semana` e `fechar-turno`. Retirar uma das seis do primeiro ensaio deixa de tornar observável algum trecho do risco central descrito na hipótese.

### Hipóteses → o que as testaria

| Hipótese registrada | Onde testaria | Evidência necessária | Estado |
| --- | --- | --- | --- |
| `garantir-horario`: "A confirmação imediata dispensa a mensagem de confirmação com a recepção?" | `release-agenda-unica` | A cliente conclui a reserva sem contato manual e não procura a recepção para confirmar. | Não testada |
| `conferir-dia`: "A profissional usa a própria visão do dia no lugar de perguntar à recepção?" | `release-leitura-equipe` | Bia confere o próprio dia e responde sobre o encaixe sem consultar a recepção sobre a própria agenda. | Não testada |
| `decidir-turno`: "A leitura semanal de ocupação muda alguma decisão de divulgação ou de turno, ou serve apenas para conferir?" | `release-leitura-equipe` | Registro de uma decisão de divulgação ou de fechamento de turno que mudou por causa da leitura; se nenhuma mudar, a hipótese cai. | Não testada |

## 3. O que mudou durante o desenho

Na primeira versão, o sistema verificava se alguém já tinha reservado o mesmo horário de início. Isso impedia duas reservas às 18h, mas aceitava outra às 18h30 mesmo que a primeira acabasse às 18h45. A prova reproduz o erro e testa uma alternativa que considera a duração inteira.

O primeiro mapa deixava para depois a escolha de outra vaga. No mapa revisado, esse retorno faz parte do primeiro ensaio. O protótipo mantém o serviço e a profissional e atualiza as opções. Na grade do app, os horários começam a cada meia hora. O balcão pode consultar um encaixe exato às 18h45.

## 4. Próxima investigação

Simule uma noite lotada. Depois da tentativa, pergunte à pessoa para qual horário ela acredita ter uma reserva e o que faria em seguida. Observe se consegue buscar outra data sem perder o serviço. Registre separadamente o que aconteceu e as mudanças de produto que isso sugere.
