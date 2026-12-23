# Trabalhar em uma sala de equipe

No MCP, consulte `adl_skills` sem argumentos e passe o valor de `channelSkill` para `adl_read_skill` no campo `skill`. A resposta inclui o [protocolo comum](protocolo-agentes.md) e a orientação do canal. As duas consultas leem apenas o kit.

Uma pessoa abre uma sala a partir de uma Story. Cada participante recebe um convite individual, acompanha as mudanças no navegador e pode contribuir conforme seu papel. A pessoa responsável compara as propostas e escolhe o que incorporar ao projeto. O registro distingue quem sugeriu de quem aprovou.

## Escolher o que compartilhar

No computador que hospeda o ADL, abra a Story e copie seu link para a variável `LINK`. Use `ORIGEM` para o endereço do projeto sem o trecho a partir de `#`. Para conferir uma jornada do Studio Flora, rode o inventário abaixo. Omita a jornada para consultar o projeto inteiro. Essa consulta não publica nada.

```sh
node adl.mjs equipe recorte "$ORIGEM" journey-corte
```

A Story principal compartilha título, regra e aceite. Para incluir uma jornada, passos, outras Stories, documentos e provas, selecione os IDs em `--fontes`. Confira os textos e anexos antes de convidar alguém. Todos os participantes veem as fontes, as relações entre itens autorizados, o nome dos autores e as propostas da sala. Um documento pode conter informações sensíveis no próprio texto ou HTML.

No exemplo abaixo, use o link de `story-reserva`. A pasta da sala deve ser privada, exclusiva e persistente. O servidor cria a pasta se necessário. Em sistemas Unix ela precisa ter permissão 700.

```sh
export ADL_EQUIPE_DIR="$HOME/.adl-equipe/flora"
node adl.mjs equipe servir "$LINK" --porta 8700 --nome Carla \
  --fontes journey-corte,step-escolher,story-servico,flora-roteiro,flora-experimento,flora-decisao,flora-teste \
  --editaveis story-servico,flora-roteiro,flora-experimento
```

A Story de partida já admite propostas. `--editaveis` permite propor alterações nos itens adicionais indicados. Para mudar a seleção, encerre a sala e use uma pasta nova. Objetos criados posteriormente não entram sozinhos no recorte.

Para compartilhar memória aprovada, inclua `--memoria` e autorize em `--fontes` o tópico e todas as provas de cada decisão a compartilhar. Se faltar uma prova da decisão vigente, ela fica indisponível e uma decisão anterior não assume seu lugar. Confira também as observações, motivos e próximos passos registrados nessas decisões.

## Convidar e revisar

Em outro terminal do servidor, defina a mesma variável `ADL_EQUIPE_DIR`. Reserve o link de `painel` à pessoa responsável. O painel também permite convidar e revogar.

```sh
export ADL_EQUIPE_DIR="$HOME/.adl-equipe/flora"
node adl.mjs equipe painel
node adl.mjs equipe convidar designer "Ana" --horas 8
node adl.mjs equipe convidar agent "Revisão de reservas" --horas 2
node adl.mjs equipe convidar reader "Equipe de atendimento"
```

Envie somente o campo `link` ao destinatário por um canal privado. Quem possuir o link pode agir em nome daquele convite. A identificação é por credencial, sem verificação externa da identidade. A duração padrão é de 24 horas, com intervalo de 1 a 720 horas.

| Papel | O que pode fazer |
| --- | --- |
| reader | Consultar o recorte e acompanhar as propostas. |
| agent | Consultar e enviar análises para revisão. |
| designer | Propor análises, regras, aceites e mudanças nas fontes editáveis. |
| owner | Convidar, revogar, revisar e incorporar alterações. |

Abra o convite no navegador. O rascunho da Story fica salvo no dispositivo. Ao enviar, a equipe acompanha a proposta e a revisão na mesma tela. Se a versão mudou, compare a original, a vigente e a proposta. Escreva a resolução antes de incorporar uma alteração em conflito. Aceitar uma análise registra a decisão na sala e mantém intacta a regra da Story.

Para encerrar o acesso, use o painel ou `node adl.mjs equipe revogar ID` com o `actor.id` do convite. O servidor bloqueia novas consultas e envios, inclusive de sessões abertas. A revogação preserva a autoria e não apaga o que já foi baixado ou salvo em outro dispositivo. Consulte [a cópia local e o trabalho offline](sync.md).

## Conectar um agente ou usar o terminal

No cliente, configure `ADL_EQUIPE_ORIGIN` com o campo `origin` e `ADL_EQUIPE_TOKEN` com o campo `token` pelo mecanismo de segredos do agente. Não coloque o link, o token ou a pasta administrativa em prompts, repositórios ou logs. Para um agente de análise, use um convite `agent` e disponibilize apenas o MCP da sala.

```sh
node adl.mjs equipe mcp
```

O conector stdio exige uma credencial explícita. `adl_team_context` traz um resumo e a versão da Story. Consulte uma fonte por `sourceId`, uma proposta por `suggestionId` ou uma seção por `section` (`story`, `sources`, `suggestions`, `links` ou `memory`). Continue com `offset` igual a `nextOffset` até receber `null`. Use `adl_team_suggest` com `field` igual a `analysis`, `baseVersion` igual a `story.version`, um `id` único e o texto em `text`.

Pela CLI, leia com `node adl.mjs equipe ler`. Um exemplo de arquivo para `node adl.mjs equipe sugerir analysis proposta.json` seria o seguinte.

```json
{
  "id": "reserva-teste-01",
  "baseVersion": "SUBSTITUA_PELA_VERSAO_LIDA",
  "text": "O teste cobre duas reservas simultâneas. Falta conferir se a pessoa percebe que ficou sem horário."
}
```

Reutilize o mesmo ID e conteúdo ao reenviar. Com convite de designer, use também `accept` ou `rule` para Stories. Para outra fonte, inclua `targetId` e a versão dessa fonte. Use `document` para substituir o Markdown de uma página, `link` para criar uma relação ou `html` para incluir um anexo. Nesses dois últimos casos, `text` contém JSON serializado com `name` e `target` ou `title` e `html`, respectivamente. O limite por HTML é de 500 KB.

No servidor, `node adl.mjs equipe revisar revisao.json` recebe `id` da proposta, `action` igual a `accept` ou `reject`, `version` vigente do alvo e, para resolver um conflito de edição, `text` com a versão final. Os comandos de proposta e revisão aceitam `-` para ler da entrada padrão. Confira a resposta e releia o objeto no ADL.

## Hospedar sem depender do computador da autora

Mantenha o projeto de referência e o serviço da sala no mesmo servidor, com armazenamento persistente. Planeje a transferência com o [guia de recuperação](recuperacao.md). Mantenha o ADL e seu banco privados. Exponha apenas a sala em HTTPS. O exemplo local acima escuta em 127.0.0.1. Para acesso remoto, acrescente estas opções ao comando de inicialização, usando endereço e certificado próprios.

```sh
--host 10.0.0.8 --origem https://equipe.exemplo.org:8700 --cert /etc/adl/cert.pem --chave /etc/adl/chave.pem
```

O endereço de acesso e o cabeçalho Host devem corresponder à origem configurada. Para uma autoridade certificadora privada, configure a confiança no navegador e use `NODE_EXTRA_CA_CERTS` nos clientes Node. Preserve HTTPS e a validação do certificado.

Execute um servidor por pasta de sala. Use Ctrl+C para encerrar e reinicie com a mesma origem, pasta, Story e recorte. Preserve a pasta em backup privado junto com o projeto. `owner.json` contém a credencial administrativa e `sala.json` guarda convites, versões e revisões. Após interrupção, o serviço recupera o bloqueio se confirmar que o processo morreu. Se o PID estiver ocupado ou incerto, confirme que a sala antiga foi encerrada antes de retirar `servidor.pid`. Não compartilhe essa pasta entre máquinas ou contêineres simultâneos.
