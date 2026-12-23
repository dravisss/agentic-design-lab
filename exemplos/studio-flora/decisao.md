# Studio Flora — domínio, arquitetura e proposta de reserva por intervalo

**Recorte:** exemplo público fictício de salão pequeno, com uma agenda, recepção e autoatendimento.
**Status:** proposta documentada para revisão. A escolha técnica está justificada e foi exercitada em SQLite; não houve validação com pessoas do salão nem com clientes.
**Data do recorte:** 23/12/2026.
**Fontes internas lidas:** `plano-inicial.json`, `conflito.py`, `skills/adl-dominio/SKILL.md` e `skills/adl-arquitetura/SKILL.md`. Nenhum projeto real, credencial ou arquivo externo privado foi acessado. Nada foi instalado nem publicado.

---

## 1. O caso e a falha da restrição por início idêntico

### 1.1 Caso concreto

Quarta-feira, 23 de dezembro. Bia é a profissional procurada por Lia e Ana. O serviço escolhido é **Corte**: 45 minutos, R$ 80. A agenda já tem um atendimento das 17h às 17h45 com Clara. Lia pede 18h pelo autoatendimento; Ana pede 18h pela recepção. As duas conversam com a mesma agenda da Bia.

O plano pede que apenas uma receba a confirmação e que a outra veja as 19h livres. A pergunta de modelagem é: **o que exatamente uma reserva ocupa?** O horário de início ou um intervalo?

Variações que testam a mesma regra:

- Ana pede 18h30 depois de Lia confirmar 18h. Os inícios são diferentes, mas o corte de Lia vai até 18h45; 18h30–19h15 cruza 15 minutos.
- Ana pede 18h45. O atendimento de Lia termina exatamente às 18h45; os intervalos se encostam, sem cruzar.
- Ana pede 18h com **Nina**, outra profissional. O mesmo instante é válido porque a exclusividade é por profissional, não pelo salão inteiro.
- Lia cancela 18h. O intervalo volta a ficar livre e o histórico da reserva cancelada não pode bloquear Ana.
- A resposta da confirmação se perde na rede e a requisição é repetida. A repetição não pode criar uma segunda reserva nem devolver um conflito falso se a primeira já foi confirmada.

### 1.2 O que a restrição existente não faz — leitura de `conflito.py`

`conflito.py` cria:

```sql
CREATE TABLE reservas(
  cliente TEXT,
  profissional TEXT,
  horario TEXT,
  UNIQUE(profissional, horario)
)
```

Depois dispara, em 20 rodadas com barreira, duas threads — Lia e Ana — executando:

```sql
INSERT OR IGNORE INTO reservas VALUES (?, 'Bia', '2026-12-23 18:00')
```

O teste passa e imprime “20 disputas de horário, uma reserva por rodada”. O que ele prova é estreito: duas inserções com **a mesma string de início** e a mesma profissional não coexistem. Isso é verdadeiro e insuficiente para a promessa do produto.

Por que a restrição por início idêntico falha:

1. **Não existe duração no modelo.** A tabela só guarda `horario`. O corte de 45 minutos existe apenas na conversa e na interface; o banco não sabe que 18h termina às 18h45. O início de Ana em 18h30 é outro texto (`2026-12-23 18:30`) e, portanto, outra chave única. As duas reservas entram.
2. **A falha não é apenas uma corrida.** Mesmo sem concorrência, uma execução sequencial da regra antiga aceitaria 18h e depois 18h30. O `UNIQUE` não está errado por falta de lock; está errado porque representa a regra errada. A barreira e o `INSERT OR IGNORE` dão aparência de robustez concorrente a uma regra que já é insuficiente em série.
3. **A disponibilidade é ingênua também.** Uma consulta que só olha `horario` igual ao início procurado oferece 18h30 como livre depois de Lia ocupar 18h. O defeito aparece na confirmação e na oferta de alternativas, não só no insert.
4. **`INSERT OR IGNORE` esconde o motivo.** Retornar zero linhas mistura “pedido repetido”, “conflito com outra cliente” e “dado inválido”. Sem chave de idempotência, a aplicação não distingue uma repetição segura de um segundo pedido legítimo.
5. **Texto de horário não é tempo.** A comparação é de string; o teste não cobre virada de dia, fuso, horário de verão ou ordenação, porque nem sequer tem um intervalo.

### 1.3 O que a prova reproduziu

`prova.py` recria o esquema antigo e o novo com SQLite stdlib. A execução real registrada em `resultados-prova.json` (Python 3.11.3, SQLite 3.40.1, macOS arm64, `journal_mode=wal` no esquema novo) mostrou:

| Verificação | Resultado real observado |
| --- | --- |
| **Antes** — Lia e Ana pedem Bia 18h em 20 rodadas concorrentes | 20/20 rodadas com exatamente uma reserva às 18h. A restrição antiga funciona para início idêntico. |
| **Antes** — Lia 18h e Ana 18h30 em 20 rodadas concorrentes | 20/20 rodadas com duas reservas ativas e sobreposição de 15 minutos entre 18h–18h45 e 18h30–19h15. |
| **Antes** — disponibilidade depois de Lia ocupar 18h | A consulta ingênua oferece 18h30, 19h e 19h30 como livres. |

**Conclusão da investigação:** o defeito central é de modelagem do domínio. Uma reserva precisa ocupar um intervalo semiaberto `[início, fim)`, e a restrição precisa impedir que dois intervalos confirmados da mesma profissional se cruzem. A concorrência só amplifica o defeito; a correção precisa valer também para pedidos sequenciais e para os dois canais.

---

## 2. Modelo de domínio enxuto, linguagem e limites

### 2.1 Sequência narrada (Domain Storytelling)

1. **Lia**, pelo autoatendimento, escolhe **Corte** e **Bia** e tenta confirmar 18h.
2. O sistema calcula o fim a partir da duração do serviço (18h + 45 min) e pede ao banco uma reserva confirmada para Bia em `[18h, 18h45)`.
3. **Ana**, pela recepção, tenta confirmar 18h para a mesma Bia. O banco recusa porque a reserva confirmada de Lia cruza o novo intervalo.
4. O sistema devolve a Ana um conflito reconhecível e calcula alternativas usando o mesmo predicado de intervalo. Ana mantém o serviço escolhido e escolhe 19h; a nova reserva é confirmada em `[19h, 19h45)`.
5. Se Lia cancelar depois, a reserva passa a `cancelada`, deixa de ocupar o intervalo e continua no histórico.

Esse é o recorte. A interface pode mudar de timeline para lista, de autoatendimento para recepção, mas a regra acima deve continuar verdadeira.

### 2.2 Conceitos e identidade

| Conceito | Identidade e responsabilidade | Dados no recorte | Onde a regra se aplica |
| --- | --- | --- | --- |
| **Reserva** | Agregado com identidade própria; nasce como tentativa de atendimento e muda de status ao longo do tempo. | `id`, `clienteId`, `profissionalId`, `servicoId`, `inicio`, `fim`, `status`, `canal`, `chaveIdempotencia` | A reserva confirmada ocupa `[inicio, fim)` da profissional. O status é a transição que liga e desliga a ocupação. |
| **Intervalo** | Objeto de valor dentro da reserva; não tem identidade separada. | `inicio`, `fim`; `fim > inicio` | É a unidade da regra de sobreposição e da disponibilidade. |
| **Serviço** | Identidade de catálogo; sua duração define o tamanho do intervalo. | `id`, `nome`, `duracaoMin`, `precoCentavos` | No recorte, Corte = 45 min, R$ 80. O preço e a duração são exibidos; o `fim` é calculado na confirmação. |
| **Profissional** | Identidade do recurso cuja linha do tempo é exclusiva. | `id`, `nome` | Bia e Nina têm agendas independentes; o mesmo intervalo pode existir para as duas. |
| **Cliente** | Identidade de quem pede o atendimento, independente do canal. | `id`, `nome` | Lia e Ana são clientes distintas; o canal é uma propriedade do pedido, não da cliente. |
| **Agenda da profissional** | Não é uma tabela nem um agregado separado: é a **fronteira de consistência** formada pelas reservas confirmadas de uma profissional. | conjunto de reservas confirmadas | A invariante “não há sobreposição” é mantida em conjunto para toda reserva da mesma profissional. “Ocupado” é derivado, não é um campo próprio. |
| **Tentativa de reserva / pedido** | Não precisa de persistência própria no recorte; carrega a seleção de serviço e a chave de idempotência do pedido. | `servicoId`, início desejado, `chaveIdempotencia`, `canal` | Se o pedido falhar por conflito, a seleção de serviço pode continuar na sessão/interface e a cliente escolhe outro início. A nova tentativa é outro pedido, com nova chave. |

**Decisão de modelagem:** `fim` é armazenado na reserva, calculado na confirmação a partir da duração do serviço. Isso preserva o intervalo acordado mesmo se o catálogo mudar depois. O preço ainda não é copiado para a reserva; isso é uma pendência explícita na seção 10.

**O que precisa continuar sendo a mesma coisa:** uma reserva mantém a identidade quando muda de status (`confirmada` → `cancelada`), aparece em outra vista ou é consultada pela recepção; um serviço mantém a identidade quando aparece na reescolha de horário; uma profissional mantém a agenda exclusiva quando outro canal a consulta; uma cliente mantém a identidade ao alternar entre autoatendimento e recepção.

### 2.3 Linguagem do trabalho

| Termo | Significado no recorte | Não confundir com |
| --- | --- | --- |
| **Início** | Instante em que o atendimento começa (ex.: 18h). | “Horário” solto, que pode significar início, vaga ou intervalo inteiro. |
| **Intervalo da reserva** | `[início, fim)`, semiaberto: inclui o início, exclui o fim. | Duração isolada (45 min) ou um rótulo de slot. |
| **Reserva confirmada** | Reserva com status `confirmada`; ocupa o intervalo e bloqueia sobreposição. | Pedido ou tentativa ainda não confirmada. |
| **Sobreposição** | Dois intervalos da mesma profissional se cruzam: `a.inicio < b.fim` e `a.fim > b.inicio`. | Início idêntico; sobreposição é mais ampla. |
| **Borda contígua** | Um intervalo termina exatamente quando o outro começa (ex.: 17h15–18h e 18h–18h45). | Sobreposição; contiguidade é permitida pela regra semiaberta. |
| **Reescolha** | Depois de um conflito, a cliente mantém o serviço escolhido e muda apenas o início. | Recomeçar o agendamento ou escolher outro serviço. |
| **Agenda única** | Um só conjunto de reservas para o salão, com exclusividade por profissional; recepção e autoatendimento leem e escrevem nela. | Uma agenda separada por canal ou por interface. |
| **Chave de idempotência** | Identificador do pedido de confirmação; permite repetir a mesma requisição com segurança. | Identificador da reserva; a chave do pedido pode existir antes de a reserva existir. |
| **Canal** | Origem do pedido: `autoatendimento` ou `recepção`. | Prioridade ou autoridade diferente: os dois canais obedecem à mesma regra. |

O termo “horário” era ambíguo no código antigo (ora início, ora slot). No modelo, falamos sempre de **início** e de **intervalo**.

### 2.4 Limites e fronteiras

- **Contexto delimitado único: “Agenda do salão”.** No recorte de salão pequeno, catálogo de serviços, profissionais e reservas compartilham a mesma regra e a mesma consistência; separar em serviços distintos agora adicionaria custo sem necessidade demonstrada. Um limite de modelo não pede um serviço separado.
- **Fronteira de consistência:** as reservas confirmadas de uma profissional formam o conjunto que precisa ser mantido em conjunto. A fronteira é por profissional, não pelo salão inteiro: Bia e Nina podem atender às 18h ao mesmo tempo.
- **O que cruza a fronteira:** identidade da cliente, identidade e duração do serviço, identidade da profissional, início desejado, canal e chave de idempotência. A interface chama uma operação de confirmação; o banco interpreta a regra de sobreposição. A disponibilidade exibida é uma **projeção** da mesma regra, não uma segunda fonte de verdade.
- **Fora do recorte:** pagamento, sinal, comissão, notificação, estoque, fidelidade, relatórios e integração com calendário externo. Uma reserva confirmada pode vir a gerar eventos para esses contextos, mas nenhum deles precisa entrar no modelo agora.
- **Gatilhos para separar contextos ou rever a fronteira:** múltiplas unidades com catálogos/agendas próprios; equipe diferente por serviço; espelho em calendário externo com regras próprias; pagamento antecipado e política de reembolso; necessidade de reservar profissional + sala/equipamento em conjunto. Nenhum desses está demonstrado no recorte.

### 2.5 Regras reconhecíveis em exemplos

| Regra | Enunciado verificável | Exemplos e resultado esperado |
| --- | --- | --- |
| **R1 — Ocupação** | Uma reserva confirmada de Corte (45 min) às 18h ocupa `[18h, 18h45)` na agenda da profissional escolhida. | Bia, 18h → ocupa até 18h45. |
| **R2 — Aceitação** | Nova reserva confirmada para a mesma profissional é aceita se e somente se não existe reserva confirmada dela com `existente.inicio < novo.fim` e `existente.fim > novo.inicio`. | Contra `[18h, 18h45)` de Bia: 18h15 e 18h30 são recusados; 18h44 é recusado por 1 min; 18h45 encostado é aceito; 17h15–18h encostado antes é aceito; 18h para Nina é aceito. |
| **R3 — Canais equivalentes** | Recepção e autoatendimento obedecem à mesma regra e à mesma agenda; não há prioridade entre canais. Quem obtém a confirmação atômica primeiro vence; o outro recebe conflito e alternativas calculadas pela mesma R2. | Lia (autoatendimento) e Ana (recepção) às 18h: exatamente uma confirma; a outra vê apenas opções que não cruzam reservas confirmadas. |
| **R4 — Cancelamento** | Cancelar uma reserva confirmada muda seu status para `cancelada`; ela deixa de ocupar o intervalo, mas permanece no histórico. Reativar ou alterar um intervalo deve revalidar R2. | Lia cancela 18h → Ana confirma 18h. Reativar a reserva antiga de Lia enquanto Ana está confirmada é recusado. Cancelar duas vezes é idempotente e não muda o histórico. |
| **R5 — Reescolha preserva o serviço** | Depois de um conflito, a interface mantém o serviço escolhido e oferece novos inícios; a cliente não precisa selecionar o corte novamente. No domínio, isso gera uma nova tentativa com o mesmo `servicoId` e novo início. | Ana em conflito às 18h escolhe 19h sem trocar Corte, 45 min, R$ 80. |
| **R6 — Repetição segura** | Repetir o mesmo pedido com a mesma `chaveIdempotencia` e o mesmo conteúdo devolve a reserva existente, sem criar outra. Reusar a chave com outro conteúdo (ex.: outro início) é recusado. | Repetir “chave idem-1, Lia, Bia, 18h” devolve a reserva original; “idem-1, Lia, Bia, 19h” é recusado; duas requisições simultâneas com a mesma chave resultam em uma reserva. |
| **R7 — Intervalo válido** | `fim` deve ser estritamente maior que `inicio`; a duração vem do serviço no momento da confirmação. | Intervalo invertido (`19h` até `18h`) é rejeitado pelo `CHECK`; serviço com duração positiva gera intervalo válido. |

### 2.6 Vigente, decisão de modelagem e hipótese

- **Vigente no plano (`plano-inicial.json`):** Corte custa R$ 80 e dura 45 min; 17h já está ocupado e 18h e 19h são livres; Bia é a profissional escolhida; Lia e Ana pedem 18h ao mesmo tempo; só uma recebe confirmação e a outra vê 19h; se as 18h ficarem ocupadas, a cliente pode escolher 19h sem selecionar o corte de novo; o salão trabalha com uma única agenda.
- **Decisão de modelagem (esta proposta):** reserva ocupa `[início, fim)`; sobreposição é o predicado de R2; a regra vale igualmente nos dois canais; a restrição é garantida no banco com gatilho + transação serializada + chave de idempotência; cancelamento preserva histórico; disponibilidade usa o mesmo predicado.
- **Hipótese de uso (não validada):** a confirmação imediata dispensa mensagem para o salão; a cliente entende a lista de alternativas e escolhe outro horário sem refazer o serviço; a recepção e o autoatendimento podem compartilhar a mesma agenda sem atrito. O protótipo testa a coerência da hipótese na interface; não prova que pessoas reagirão assim.

---

## 3. Regra de intervalos

### 3.1 Definição

Uma reserva confirmada `r` ocupa o intervalo **semiaberto** `[r.inicio, r.fim)` da profissional `r.profissionalId`:

```text
fim = início + duração do serviço        (Corte: 18h + 45 min = 18h45)
Sobreposição(a, b) ⇔ a.profissionalId = b.profissionalId
                     ∧ a.inicio < b.fim
                     ∧ a.fim > b.inicio
```

A reserva é recusada quando o predicado de sobreposição é verdadeiro contra qualquer reserva `confirmada` da mesma profissional. Dois intervalos que apenas se tocam não se sobrepõem: `a.fim = b.inicio` torna `a.fim > b.inicio` falso.

### 3.2 Por que `[início, fim)` e não `[início, fim]`

- É a convenção usada em calendários: na RFC 5545, o `DTEND` de um `VEVENT` é um fim **não inclusivo** (`non-inclusive end`), e um evento que termina às 18h45 libera o instante 18h45.
- Em PostgreSQL, ranges semiabertos são o padrão adotado por construtores como `tstzrange(inicio, fim, '[)')` e o operador de sobreposição `&&`; a documentação de range types usa justamente o exemplo de reservas para isso.
- No domínio do salão, evita a pergunta “18h45 é conflito ou encaixe?”: o atendimento termina às 18h45, então outro atendimento pode começar às 18h45. Encostar é permitido; cruzar não.
- Um intervalo vazio ou invertido (`fim <= início`) é inválido e nunca deve ser confirmado.

### 3.3 Exemplos verificados contra `[18h, 18h45)` de Bia

| Novo intervalo para Bia | Resultado | Motivo |
| --- | --- | --- |
| `[18h, 18h45)` | recusar | início idêntico e sobreposição total |
| `[18h15, 19h)` | recusar | cruza 18h15–18h45 (30 min) |
| `[18h30, 19h15)` | recusar | cruza 18h30–18h45 (15 min) |
| `[18h44, 19h29)` | recusar | cruza 18h44–18h45 (1 min) |
| `[18h45, 19h30)` | aceitar | borda contígua depois |
| `[17h15, 18h)` | aceitar | borda contígua antes |
| `[18h, 18h45)` para **Nina** | aceitar | profissional diferente; agenda independente |
| `[18h, 18h45)` depois de Lia cancelar | aceitar | a reserva cancelada não ocupa mais o intervalo |
| `[19h, 18h)` | recusar | intervalo inválido (`fim <= início`) |

### 3.4 Disponibilidade e grade

A disponibilidade é derivada da mesma regra: um início candidato `s` está livre para a profissional `p` se não existe reserva confirmada de `p` que satisfaça `inicio < s + duração` e `fim > s`.

A grade de 30 minutos do protótipo é uma **apresentação** (a noite tem inícios a cada 30 min: 17h, 17h30, 18h, 18h30, 19h, 19h30). Ela não substitui a regra: um início em 18h30 é recusado porque cruza `[18h, 18h45)`, e um início em 18h45 seria aceito se a recepção o oferecesse. `prova.py` usa uma grade de 15 minutos na consulta de disponibilidade apenas para exercitar 18h15, 18h30, 18h45 e 19h; o gatilho não depende de grade.

### 3.5 Representação de tempo e limites

- Na prova, o tempo é texto local de largura fixa (`YYYY-MM-DD HH:MM`) em um único dia fictício; a comparação lexicográfica funciona porque o formato é fixo. É suficiente para o recorte, mas **não** cobre fuso, horário de verão, virada de dia, virada de ano nem durações que atravessem dias.
- Em produção, a decisão pendente é armazenar instantes em UTC (ou com offset explícito) mais o fuso/configuração do salão, ou usar `timestamptz`/`tstzrange` no PostgreSQL. O modelo deve tratar a duração como propriedade do serviço e o intervalo como dado da reserva.
- Se o salão adotar tempo de limpeza/tolerância entre atendimentos, o intervalo ocupado passa a ser `[início, fim + tolerância)`; isso é mudança de regra e exige revisão explícita (ver gatilhos).

---

## 4. Alternativas com fontes primárias públicas

### 4.1 Cenário comum de avaliação

Lia (autoatendimento) e Ana (recepção) pedem Bia para Corte de 45 min com inícios iguais ou parcialmente sobrepostos (18h e 18h30/18h15). Requisitos observáveis: exatamente uma reserva confirmada por profissional em qualquer intervalo sobreposto; a outra recebe conflito reconhecível; a lista de alternativas não contém horário sobreposto; repetir o mesmo pedido não duplica; cancelar libera o intervalo. Limite do recorte: salão pequeno, uma agenda local, sem instalação.

### 4.2 Opções reais

**A. Manter `UNIQUE(profissional, horario)` e acrescentar uma checagem na aplicação (ler, verificar, inserir).**
- Mecanismo: restrição por início idêntico no banco + consulta de sobreposição no código.
- Ganho: mudança pequena; preserva o teste de `conflito.py`.
- Limite: com duas requisições concorrentes, ambas leem antes de qualquer inserção e ambas inserem em inícios diferentes; a checagem não é atômica. Sem lock/transação que serialize, a corrida continua. Mesmo serializada, qualquer escrita fora da aplicação (script, importação, painel) fura a regra.
- Fonte primária: SQLite, `CREATE TABLE` / `UNIQUE constraints` — https://www.sqlite.org/lang_createtable.html.

**B. Checagem na aplicação sob transação de escrita serializada (`BEGIN IMMEDIATE`) sem gatilho no banco.**
- Mecanismo: no SQLite, `BEGIN IMMEDIATE` inicia uma transação de escrita e bloqueia os demais escritores; com `busy_timeout`, as requisições se serializam; a aplicação consulta sobreposição e insere na mesma transação.
- Ganho: simples, uma única fonte de lógica em código, funciona no SQLite sem trigger; as transações são serializáveis e há no máximo um escritor por vez.
- Limite: a invariante depende de toda escrita passar pela aplicação e usar o mesmo caminho; um `INSERT` direto no banco, um script de manutenção ou outro código pode violar a regra. A consulta precisa ser repetida em cada caminho de escrita. A documentação do SQLite afirma que as transações são serializáveis porque os writes são serializados, com um único escritor por vez; isso vale para o arquivo local e não para vários hosts em rede.
- Fontes primárias: SQLite, *Isolation In SQLite* — https://www.sqlite.org/isolation.html (transações serializáveis, single writer, `BEGIN IMMEDIATE`); SQLite, *Write-Ahead Logging* — https://www.sqlite.org/wal.html (“there can only be one writer at a time”; WAL não funciona em filesystem de rede); SQLite, *Transaction* — https://www.sqlite.org/lang_transaction.html.

**C. Restrição de sobreposição no banco SQLite: gatilhos `BEFORE INSERT` e `BEFORE UPDATE` + `BEGIN IMMEDIATE` + chave de idempotência única + `CHECK(fim > inicio)`. (Escolhida para este recorte.)**
- Mecanismo: o gatilho consulta reservas confirmadas da mesma profissional com `inicio < NEW.fim AND fim > NEW.inicio` e executa `RAISE(ABORT, 'CONFLITO_AGENDA')`; o índice único em `chave_idempotencia` cuida da repetição; `CHECK(fim > inicio)` barra intervalo inválido. O gatilho de `UPDATE` cobre cancelamento/reativação e alteração de intervalo. A transação `BEGIN IMMEDIATE` serializa o caminho de escrita e elimina a janela de leitura/inserção entre threads.
- Ganho: a regra vale para qualquer escrita que passe pelo banco, inclusive se um segundo trecho de código esquecer a checagem; não depende de o desenvolvedor lembrar a consulta em cada caminho; o teste concorrente com 2 e 8 threads passa; o SQLite já vem no ambiente.
- Limite: gatilho é específico do SQLite e menos declarativo que uma exclusion constraint; não é portável diretamente para PostgreSQL; o predicado precisa ser mantido igual ao da consulta de disponibilidade (risco de deriva, mitigado por teste); SQLite serializa escritas em um único host (WAL não serve em rede); desativar gatilhos/restaurar dump exige cuidado; erros do gatilho precisam ser mapeados para um conflito de domínio.
- Fontes primárias: SQLite, *CREATE TRIGGER* — https://www.sqlite.org/lang_createtrigger.html; SQLite, *Isolation In SQLite* — https://www.sqlite.org/isolation.html.

**D. Exclusion constraint no PostgreSQL com range `tstzrange` e `btree_gist`.**
- Mecanismo:
  ```sql
  CREATE EXTENSION btree_gist;
  CREATE TABLE reservas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    profissional_id text NOT NULL,
    inicio timestamptz NOT NULL,
    fim timestamptz NOT NULL,
    status text NOT NULL CHECK (status IN ('confirmada', 'cancelada')),
    chave_idempotencia text NOT NULL UNIQUE,
    CHECK (fim > inicio),
    EXCLUDE USING gist (
      profissional_id WITH =,
      tstzrange(inicio, fim, '[)') WITH &&
    ) WHERE (status = 'confirmada')
  );
  ```
- Ganho: a não sobreposição é uma restrição declarativa do banco, sem gatilho manual; intervals semiabertos são nativos; o predicado parcial `WHERE status = 'confirmada'` deixa canceladas fora; o índice GiST dá suporte à checagem inclusive sob inserções concorrentes; é o alvo natural quando houver múltiplos servidores ou mais concorrência de escrita.
- Limite: exige PostgreSQL em produção, backup/operação e a extensão `btree_gist`; a instalação não foi feita neste exercício, então esta opção é avaliada pela documentação, não executada aqui; há custo de migração do SQLite e de modelagem de fuso (`tstzrange`/`timestamptz`). A aplicação precisa mapear a violação da exclusion constraint (`exclusion_violation`) para conflito de domínio; se optar por `SERIALIZABLE`, também precisa tratar falhas de serialização com nova tentativa.
- Fontes primárias: PostgreSQL, *Constraints — Exclusion Constraints* — https://www.postgresql.org/docs/current/ddl-constraints.html; PostgreSQL, *Range Types — Constraints on Ranges* — https://www.postgresql.org/docs/current/rangetypes.html; PostgreSQL, *btree_gist* — https://www.postgresql.org/docs/current/btree-gist.html (o exemplo combina escalar `room` com range `during` usando `EXCLUDE USING GIST`).

**E. Blocos discretos de tempo (slots) com `UNIQUE(profissional, bloco)`.**
- Mecanismo: Corte de 45 min ocupa três blocos de 15 min; uma tabela de ocupação recebe uma linha por bloco dentro de uma transação; a chave única por profissional + bloco impede sobreposição.
- Ganho: conceito simples e portável entre bancos; a consulta de disponibilidade é trivial; não precisa de range.
- Limite: acopla o domínio a uma granularidade fixa (15 min). Durações arbitrárias (50 min, 70 min) precisam arredondar para cima e desperdiçam capacidade; buffers e serviços que atravessam blocos geram mais linhas e mais complexidade; mudar a granularidade exige migrar dados; a regra de “início + duração” fica escondida na conversão para blocos.
- Fonte primária: SQLite, `CREATE TABLE` / `UNIQUE` — https://www.sqlite.org/lang_createtable.html; PostgreSQL, *Constraints — Unique Constraints* — https://www.postgresql.org/docs/current/ddl-constraints.html.

**F. Calendário com intervalo semiaberto como convenção (não é uma restrição por si só).**
- A RFC 5545 documenta o fim não inclusivo de um evento (`DTEND` é `non-inclusive end`), o que sustenta a escolha `[início, fim)` independentemente do banco. É uma referência de semântica, não um mecanismo de atomicidade.
- Fonte primária: RFC 5545, §3.6.1 — https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1.

### 4.3 Quadro de decisão para o cenário comum

| Opção | Impede 18h vs 18h? | Impede 18h vs 18h30? | Sob concorrência real? | Complexidade / limite principal |
| --- | --- | --- | --- | --- |
| A — UNIQUE início + checagem no app | sim | depende do app e da serialização | não por si só | regra espalhada; corrida leitura-escrita; escrita direta fura |
| B — app com `BEGIN IMMEDIATE` | sim | sim, se todo mundo usar o mesmo caminho | sim no SQLite local | depende da disciplina da aplicação; sem barreira no banco |
| C — gatilho SQLite + `BEGIN IMMEDIATE` | sim | sim | sim no SQLite local | específico do SQLite; predicado duplicado na consulta; um escritor |
| D — exclusion constraint PostgreSQL | sim | sim | sim, no banco | exige PostgreSQL e migração; não executada aqui |
| E — blocos de 15 min com UNIQUE | sim | sim | sim, no banco | granularidade fixa e arredondamento; mais linhas |

A opção A generaliza o que está em `conflito.py` (que tem só o `UNIQUE`, sem a checagem no app) e foi refutada para a promessa “uma cliente por profissional por vez”. A opção B seria suficiente se o salão tivesse uma única aplicação disciplinada e nunca escrevesse fora dela; não é a mais forte para a regra central. A C foi escolhida para o exemplo porque mantém a regra no banco sem instalar serviço novo e é demonstrável com SQLite stdlib. A D é a evolução preferida quando o salão sair do arquivo único ou precisar de mais de um escritor. A E foi descartada pelo custo de granularidade.

---

## 5. Escolha, tradeoffs e gatilhos de revisão

### 5.1 Decisão (formato ADR resumido)

**Contexto.** Salão pequeno, uma agenda local, dois canais de entrada (recepção e autoatendimento), serviço de 45 min, pedidos concorrentes e a falha comprovada da restrição por início idêntico. É necessário garantir que duas reservas confirmadas da mesma profissional não se sobreponham, sem transformar o salão em um sistema distribuído.

**Decisão proposta.**

1. Modelar **Reserva** com intervalo semiaberto `[inicio, fim)` e status `confirmada | cancelada`; usar `servicoId` e calcular `fim = inicio + duracaoMin` na confirmação.
2. Manter **um contexto** “Agenda do salão”; a consistência da não sobreposição é por profissional.
3. No SQLite, garantir a regra no banco com:
   - gatilho `BEFORE INSERT` e `BEFORE UPDATE` que executa `RAISE(ABORT, 'CONFLITO_AGENDA')` quando existe reserva confirmada da mesma profissional com `inicio < NEW.fim AND fim > NEW.inicio`;
   - `CHECK (fim > inicio)`;
   - `chave_idempotencia TEXT NOT NULL UNIQUE` para repetição segura;
   - transação `BEGIN IMMEDIATE` em toda confirmação, com `PRAGMA busy_timeout` e mapeamento do erro `CONFLITO_AGENDA` para um conflito de domínio.
4. Calcular a disponibilidade com **o mesmo predicado**; a grade de 30 min do protótipo é apenas apresentação.
5. Tratar recepção e autoatendimento como canais equivalentes: ambos chamam a mesma confirmação; nenhum tem prioridade; a primeira transação que confirma ocupa o intervalo.
6. Em conflito, não criar reserva; devolver o motivo reconhecível e a lista de inícios livres; a interface mantém o serviço escolhido para a reescolha; a nova tentativa é um novo pedido com nova chave de idempotência.

**Consequências positivas.** A invariante não depende de lembrar uma checagem em cada rota; o teste concorrente e os testes sequenciais passam; cancelamento e repetição têm comportamento explícito; a interface pode oferecer alternativas coerentes sem um segundo modelo de disponibilidade.

**Consequências negativas e custos.** O SQLite permite um escritor por vez; isso é aceitável no salão pequeno, mas vira gargalo se houver muitos escritores simultâneos ou vários servidores. O gatilho é específico do SQLite e não é tão legível/declarativo quanto uma exclusion constraint. O predicado aparece no gatilho e na consulta de disponibilidade; qualquer mudança futura precisa atualizar os dois e ser coberta por teste. O banco não corrige sozinho fuso horário, política de cancelamento, preço histórico nem idempotência de payload diferente. `INSERT OR IGNORE` deixa de ser usado na confirmação porque esconderia o motivo do conflito.

**Alternativas descartadas agora.** Manter apenas `UNIQUE(profissional, horario)` (não representa duração); checagem apenas na aplicação sem transação (corrida); blocos de 15 min (granularidade rígida); PostgreSQL com exclusion constraint (melhor garantia declarativa, porém exige operação e migração que não se justificam no recorte de um salão pequeno). A opção D permanece como alvo de evolução documentado; não foi executada neste ambiente porque não houve instalação.

**Estado.** Proposta técnica recomendada para revisão; a escolha definitiva cabe a quem opera o salão. Não há validação de usuários.

### 5.2 Gatilhos de revisão

| Gatilho observável | O que revisar |
| --- | --- |
| Mais de um processo/servidor escrevendo na agenda, ou necessidade de compartilhar o banco em rede | Migrar para PostgreSQL com exclusion constraint (opção D) ou outro mecanismo com garantia no servidor; WAL do SQLite é local e não funciona em filesystem de rede. |
| A recepção ou o autoatendimento precisa de prioridade, fila de espera, encaixe ou reserva provisória | Rever R3 e o status da reserva (ex.: `pendente` com expiração, `fila`); o modelo atual só tem `confirmada` e `cancelada`. |
| Surge tempo de limpeza, tolerância ou deslocamento entre atendimentos | Alterar o intervalo ocupado para `[inicio, fim + tolerancia)` e recalcular a disponibilidade; nova prova de sobreposição. |
| Serviços com durações variáveis, intervalos que atravessam a meia-noite ou múltiplos dias | Revisar representação de tempo e testes; a prova atual só cobre um dia local. |
| O salão passa a ter várias unidades, salas, equipamentos ou profissionais que atendem em conjunto | Revisar a fronteira de consistência: a exclusividade por profissional deixa de bastar; modelar recursos adicionais e constraint por recurso. |
| Preço ou duração do serviço muda depois de reservas confirmadas | Decidir se a reserva guarda snapshot de preço/duração; revalidar intervalos existentes quando a duração mudar. |
| Cancelamento com prazo, sinal, reembolso ou no-show entra no escopo | Ampliar o agregado e a máquina de status; a transição simples `confirmada → cancelada` não cobre política comercial. |
| Repetição de requisição chega com o mesmo token e conteúdo diferente, ou o cliente muda de horário e reaproveita o token | Manter rejeição de payload divergente; a reescolha deve gerar nova chave; testar contrato de API. |
| Uso real mostrar que os clientes esperam ver a grade de outra forma ou que a recepção cria exceções manuais | Reabrir a hipótese de uso e a interface; não usar o protótipo como prova de usabilidade. |

---

## 6. Diagrama

### 6.1 Modelo de domínio e fronteira

```mermaid
classDiagram
  direction LR
  class Cliente {
    +id
    +nome
  }
  class Profissional {
    +id
    +nome
  }
  class Servico {
    +id
    +nome
    +duracaoMin
    +precoCentavos
  }
  class Reserva {
    +id
    +clienteId
    +profissionalId
    +servicoId
    +inicio
    +fim
    +status
    +canal
    +chaveIdempotencia
    +confirmar()
    +cancelar()
  }
  Cliente "1" --> "*" Reserva : faz
  Profissional "1" --> "*" Reserva : atende
  Servico "1" --> "*" Reserva : define duração
  note for Reserva "Invariante da Agenda:\npara a mesma profissional,\nreservas confirmadas não se sobrepõem\n(a.inicio < b.fim e a.fim > b.inicio)\nIntervalo semiaberto [inicio, fim)"
```

```text
Contexto único: Agenda do salão

  Lia (autoatendimento) ─┐
                         ├─▶ confirmação de reserva ─▶ SQLite: reservas confirmadas
  Ana (recepção) ────────┘                              │
                                                        ├─ gatilho de sobreposição (BEFORE INSERT/UPDATE)
                                                        └─ chave de idempotência única
  Consulta de horários livres ────────────── usa o mesmo predicado de intervalo
```

### 6.2 Vista dinâmica — disputa das 18h e reescolha

```mermaid
sequenceDiagram
  autonumber
  actor Lia as Lia (autoatendimento)
  actor Ana as Ana (recepção)
  participant App as Aplicação de reservas
  participant DB as SQLite (agenda única)

  Lia->>App: pedir(Bia, Corte, 18h, chave L1)
  Ana->>App: pedir(Bia, Corte, 18h, chave A1)
  App->>DB: BEGIN IMMEDIATE + INSERT Lia
  DB-->>App: confirmada (18h–18h45)
  App-->>Lia: reserva confirmada
  App->>DB: BEGIN IMMEDIATE + INSERT Ana
  DB-->>App: CONFLITO_AGENDA (gatilho de intervalo)
  App->>DB: consultar horários livres (mesmo predicado)
  DB-->>App: 19h, 19h30
  App-->>Ana: conflito + alternativas, Corte preservado
  Ana->>App: escolher 19h (novo pedido, chave A2)
  App->>DB: BEGIN IMMEDIATE + INSERT Ana 19h
  DB-->>App: confirmada (19h–19h45)
  App-->>Ana: reserva confirmada
  Note over App,DB: Antes da correção, UNIQUE(profissional, horário) só barrava<br/>o início idêntico 18h; 18h30 tinha outro texto e era aceito.
```

**Leitura do diagrama.** A vista dinâmica deixa visível que a regra é aplicada dentro da transação de escrita: a segunda requisição não “vê livre e insere”; ela recebe a recusa do gatilho e só depois consulta alternativas com o mesmo predicado. A reescolha é um novo pedido, com nova chave; o que permanece igual é o `servicoId` (Corte) e a identidade da cliente, não a chave do pedido anterior.

---

## 7. Ligação com a Story de garantir atendimento

A Story que sustenta a garantia de atendimento no plano é **“Garantir a reserva das 18h”** (`plano.json`, jornada `corte`, passo `confirmar`, Story id `reserva`), ligada ao Job **“Garantir um horário depois do trabalho”** (`agendar`) e ao Job **“Evitar duas clientes no mesmo horário”** (`organizar`). O aceite dela é: *“Se Lia e Ana pedirem as 18h ao mesmo tempo, só uma recebe a confirmação. A outra vê as 19h livres.”*

| Origem em `plano-inicial.json` | O que pede | Como a decisão sustenta | Evidência real |
| --- | --- | --- | --- |
| Job `organizar` — “Evitar duas clientes no mesmo horário” | Confiar que cada profissional atende uma pessoa por vez. | R2 e R3; invariante de intervalo garantida no banco; canais equivalentes. | `prova.py`: `depois_disputa_atomica_2` (30/30), `depois_disputa_atomica_8` (15/15), `depois_sobreposicao_parcial` (20/20). |
| Story `reserva` — “Garantir a reserva das 18h” (Job `agendar`, jornada `corte`) | Só uma recebe a confirmação; a outra vê as 19h livres; saber que o horário está garantido antes de sair de casa. | Confirmação atômica sob `BEGIN IMMEDIATE` + gatilho; conflito explícito; alternativas calculadas pelo mesmo predicado; 19h livre quando 18h foi ocupada. | `depois_disputa_atomica_2`: uma confirmada e um conflito por rodada; `depois_sobreposicao_parcial`: disponibilidade após 18h devolve 18h45, 19h, 19h15, 19h30 e não devolve 18h30; protótipo: 19h selecionável e confirmação sem sobreposição. |
| Story `alternativa` — “Escolher outra vaga” | Se as 18h ficarem ocupadas, escolher 19h sem selecionar o corte de novo. | R5: a seleção do serviço fica na tentativa/interface; o domínio recebe novo pedido com o mesmo `servicoId` e novo início. | Protótipo: chip “Corte · 45 min · R$ 80” permanece e Ana escolhe 19h sem refazer o serviço; `prova.py` cobre 19h disponível e a repetição segura com nova chave. Não há teste com pessoas. |
| Jornada `corte` — `escolher` / Story `servico` | Ver preço de R$ 80 e duração de 45 min. | Serviço com duração e preço; `fim` calculado a partir da duração. | `prova.py`: Corte 45 min, `fim` 18h45; protótipo exibe R$ 80 e 45 min. |
| Jornada `corte` — `horario` / Story `livres` | 17h ocupado; 18h e 19h livres. | Disponibilidade derivada do mesmo predicado, não de um campo “ocupado” independente. | Protótipo inicial: Clara 17h–17h45 ocupado; 18h e 19h aparecem livres na regra de intervalo. |
| Story `profissional` | Ao escolher Bia, ver apenas horários dela. | Exclusividade por profissional; agenda independente para Nina. | `prova.py`: `depois_outra_profissional` confirma Bia 18h e Nina 18h no mesmo salão. |

**Limite da ligação:** a Story é atendida no nível da regra e do comportamento do protótipo; a hipótese de que a cliente entende e aceita a reescolha sem recarregar o serviço não foi validada com pessoas.

---

## 8. Prova real, resultados e limites

### 8.1 Como repetir

Na pasta `engenharia`:

```text
python3 prova.py
```

O script usa apenas Python 3.11.3 e SQLite 3.40.1 da biblioteca padrão, cria um banco temporário com `tempfile`, usa `threading.Barrier` + `ThreadPoolExecutor` e grava `resultados-prova.json` ao lado. Não usa rede, credenciais, instalação ou publicação. A execução registrada no arquivo foi em 2026-12-23T16:12:15+00:00, macOS-26.2-arm64, com `journal_mode=wal` no esquema depois.

### 8.2 Resultados observados (execução real)

| Teste | Rodadas | Observado |
| --- | --- | --- |
| `antes_inicio_identico` | 20 | 20/20 com exatamente 1 reserva para 18h. |
| `antes_sobreposicao_parcial` | 20 | 20/20 com 2 reservas e sobreposição de 15 min; disponibilidade ingênua lista 18h30, 19h e 19h30. |
| `depois_disputa_atomica_2` | 30 | 30/30 com 1 confirmada e 1 conflito; nenhuma rodada com 2 reservas ativas. Nesta execução, Lia venceu 5 e Ana 25 — a ordem varia com o lock, o total confirmado não. |
| `depois_disputa_atomica_8` | 15 | 15/15 com 1 confirmada e 7 conflitos entre 8 clientes simultâneos, alternando canais. |
| `depois_sobreposicao_parcial` | 20 | 18h15 e 18h30 recusados em sequência; 20/20 rodadas concorrentes Lia 18h vs Ana 18h15 com uma só confirmada; após 18h, disponibilidade não oferece 18h15 nem 18h30, oferece 18h45 e 19h. |
| `depois_borda_contigua` | 1 | 18h45–19h30 e 17h15–18h aceitos; 18h44–19h29 recusado; intervalo invertido recusado por `CHECK constraint failed: fim > inicio`. |
| `depois_outra_profissional` | 1 | Bia 18h e Nina 18h confirmadas simultaneamente; 1 reserva ativa em cada agenda. |
| `depois_cancelamento` | 1 | Cancelamento por Ana recusado como não autorizado; cancelamento por Lia efetivado; segundo cancelamento devolve `ja_cancelada`; Ana confirma 18h depois; histórico tem 1 cancelada + 1 confirmada; reativação da cancelada barrada por `CONFLITO_AGENDA`. |
| `depois_repeticao_segura` | 20 | Repetição sequencial devolve `repetida` com o mesmo id; chave com outro horário devolve `erro_chave_idempotencia`; 20/20 rodadas concorrentes com mesma chave terminam com 1 reserva e respostas `confirmada` + `repetida`. |

**Resumo do arquivo:** 9 testes, 9 aprovados, 0 falhas, conforme `resultados-prova.json`.

### 8.3 Limites da prova

- Prova in-process: threads no mesmo processo e host, arquivo SQLite local. Não cobre HTTP, queda de conexão, processo morto, múltiplos servidores, latência de rede nem carga.
- SQLite é single-writer; a serialização dos writes sustenta a atomicidade. A prova não mede throughput nem comportamento sob contenção alta; `busy_timeout` e rollback foram exercitados em operação normal.
- O gatilho é específico do SQLite; a opção PostgreSQL com exclusion constraint foi avaliada por documentação, não executada aqui. Migrar exige instalação, que ficou fora do escopo.
- Tempos são texto ISO local fixo em um único dia fictício; não cobre fuso, horário de verão, virada de dia, ano bissexto nem duração variável.
- Não há servidor HTTP, autenticação ou autorização completa: `canal` é um campo e a recusa de cancelamento por outra cliente é uma checagem simples de demonstração, não um modelo de permissões.
- A prova verifica os casos enumerados, não elimina o risco de o predicado do gatilho e o da consulta de disponibilidade divergirem em uma mudança futura. Um teste de contrato entre eles ou uma view única seria evolução natural.
- O protótipo HTML não lê o banco criado por `prova.py`; é uma simulação no navegador.

---

## 9. Protótipo

**Arquivo:** `prototipo.html` — documento autônomo, sem dependências externas, sem requisição de rede, sem gravação de dados.

### 9.1 Marca e proposta de interface

O Studio Flora aparece como salão de bairro, com marca em SVG inline (flor de seis pétalas em terracota/verde, centro mostarda), tipografia serifada nos títulos e texto de sistema; tom acolhedor e direto (“cabelo com calma”). A composição dá prioridade ao que precisa ser comparado: regra no topo, agenda da Bia à esquerda e os dois pedidos à direita; em telas estreitas vira uma coluna. Não há modais nem navegação escondida; os controles são nativos (radios, checkbox, botões).

### 9.2 Estados e jornadas cobertos

1. **Antes da descoberta** (`regra-antes`): o pedido conjunto às 18h faz Lia confirmar e Ana receber conflito. A lista de alternativas da regra antiga mostra **18h30, 19h, 19h30**. Escolher 18h30 registra a reserva de Ana e revela a **sobreposição** de 15 min com Lia na agenda e no alerta; escolher 19h por acaso não sobrepõe, mas a regra antiga continua oferecendo 18h30. Com a noite lotada (Duda às 19h), a regra antiga ainda oferece 18h30 e 19h30, ambas sobrepostas.
2. **Depois da descoberta** (`regra-depois`): Lia confirma 18h; Ana recebe conflito e vê **19h e 19h30** (18h30 não aparece, pois cruzaria 18h–18h45). Ana escolhe 19h e a agenda fica **sem sobreposição**; a mensagem de sucesso e o cartão dela confirmam o **Corte de 45 min por R$ 80 preservado**, sem pedir para escolher o serviço de novo.
3. **Falta de alternativas**: marcar “Lotar o resto da noite (Duda às 19h)” e usar a regra depois da descoberta. Quando Ana perde as 18h, a agenda não tem outro início livre: o estado mostra “conflito”, explica os bloqueios (17h30 contra Clara, 18h30 contra Lia/Duda, 19h/19h30 contra Duda), mantém o serviço escolhido e informa que a recepção pode oferecer outro dia ou outra profissional. O botão de disputa fica desabilitado e “Recomeçar” continua disponível.
4. **Comparação**: alternar a regra reinicia apenas os pedidos e a agenda, preservando a opção “noite lotada”; o painel “Como a regra de intervalo muda o resultado” detalha as duas contas.

### 9.3 Checagem técnica feita (sem validação de usuários)

- Renderização inicial verificada em Chrome headless (DOM): timeline e lista coerentes, sem recursos externos.
- Fluxos automatizados em harness local no navegador headless (fora do repositório): antes → disputa → escolha 18h30 com sobreposição; depois → disputa → escolha 19h com sucesso; depois + noite lotada → sem alternativas; antes + noite lotada → alternativas sobrepostas.
- Sem rolagem horizontal em larguras de 320, 360, 390, 768 e 1280 px; alvos de toque medidos em 320 px com pelo menos 44 px para botão principal, secundário e labels de opção; fonte base 16 px.
- Verificações de marcação: `lang="pt-BR"`, um `h1`, landmarks `header/main/footer`, `fieldset/legend` no grupo de regra, `aria-live` no anúncio, `role="alert"` no aviso de sobreposição, foco visível, respeito a `prefers-reduced-motion`.
- **Não houve teste com leitor de tela, teclado físico de dispositivo móvel, pessoas do salão ou clientes.** Não se afirma conformidade WCAG nem validação de usabilidade. O protótipo é uma hipótese de apresentação, não uma prova de que a decisão de produto foi aceita.

---

## 10. Pendências

1. **Validação com pessoas:** revisar vocabulário, alternativas e mensagens com a recepção e com clientes; não foi feito nenhum teste de usabilidade. A hipótese da confirmação imediata sem mensagem permanece aberta.
2. **Decisão de fuso e armazenamento de tempo:** escolher entre UTC/offset, hora local do salão, `timestamptz`/`tstzrange`; definir tratamento de horário de verão e virada de dia. A prova usou texto local de um dia só.
3. **Preço e duração históricos:** decidir se a reserva guarda snapshot de preço e duração; definir o que acontece com reservas existentes se o catálogo mudar.
4. **Política de cancelamento e autoria:** definir prazo, quem pode cancelar (cliente, recepção, profissional), no-show e evento de notificação. A prova só demonstra a transição básica e a checagem simples de cliente.
5. **Fila/encaixe/prioridade entre canais:** o modelo atual não tem estado pendente, expiração nem prioridade; se a recepção precisar segurar horário, a regra muda.
6. **Evolução PostgreSQL:** quando houver mais de um escritor ou servidor, migrar para exclusion constraint com `tstzrange` e `btree_gist`; a opção não foi executada neste ambiente (sem instalação).
7. **Camada HTTP/autenticação/observabilidade:** o recorte não tem API, sessão, logs nem métricas; falta definir contrato de erro de conflito (`409`/motivo), alternativas e idempotência na borda.
8. **Acessibilidade e QA visual com pessoas:** revisar com leitor de tela e dispositivos reais; a checagem foi técnica e local.
9. **Operação:** backup/restauração, migração de dados de um eventual sistema atual, monitoramento e teste de carga não estão cobertos.

---

## Fontes primárias e referências consultadas

### Técnicas (consultadas em 23/12/2026; links verificados por leitura pública)

- SQLite. *Isolation In SQLite*. https://www.sqlite.org/isolation.html — transações serializáveis, single writer, `BEGIN IMMEDIATE` bloqueando outros escritores, WAL com snapshot isolation.
- SQLite. *Write-Ahead Logging*. https://www.sqlite.org/wal.html — “there can only be one writer at a time”; WAL na mesma máquina e não em filesystem de rede.
- SQLite. *CREATE TRIGGER*. https://www.sqlite.org/lang_createtrigger.html — gatilhos por linha, `WHEN`, `NEW`, `OLD`.
- SQLite. *CREATE TABLE* (UNIQUE constraints). https://www.sqlite.org/lang_createtable.html — restrição única por colunas; base da restrição antiga.
- SQLite. *Transaction*. https://www.sqlite.org/lang_transaction.html — `BEGIN`, `COMMIT`, `ROLLBACK`.
- PostgreSQL Global Development Group. *Constraints — Exclusion Constraints*. https://www.postgresql.org/docs/current/ddl-constraints.html — `EXCLUDE USING gist`.
- PostgreSQL Global Development Group. *Range Types — Constraints on Ranges*. https://www.postgresql.org/docs/current/rangetypes.html — exemplo de reserva com `EXCLUDE USING GIST (during WITH &&)`, bounds inclusivos/exclusivos.
- PostgreSQL Global Development Group. *btree_gist*. https://www.postgresql.org/docs/current/btree-gist.html — operadores GiST para escalares combinados a ranges em exclusion constraints.
- IETF. *RFC 5545 — Internet Calendaring and Scheduling Core Object Specification (iCalendar)*, §3.6.1. https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1 — `DTEND` como fim não inclusivo (`non-inclusive end`).

### Método (referências das skills lidas)

- Domain Storytelling. *Quick Start Guide*. https://domainstorytelling.org/quick-start-guide
- Evans, Eric. *Domain-Driven Design Reference* (2015). https://www.domainlanguage.com/wp-content/uploads/2016/05/DDD_Reference_2015-03.pdf
- C4 model. *Diagrams* e *Dynamic diagrams*. https://c4model.com/diagrams · https://c4model.com/diagrams/dynamic
- arc42. *Quality scenarios*. https://faq.arc42.org/questions/C-10-2/
- Software Engineering Institute. *The Architecture Tradeoff Analysis Method*. https://www.sei.cmu.edu/library/the-architecture-tradeoff-analysis-method/
- Software Engineering Institute. *Attribute-Driven Design Method Collection*. https://www.sei.cmu.edu/library/attribute-driven-design-method-collection/
- Nygard, Michael. *Documenting Architecture Decisions* (2011). https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
