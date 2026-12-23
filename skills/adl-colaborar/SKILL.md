---
name: adl-colaborar
description: Colaborar em uma sala do ADL, compartilhar uma Story, conferir convites e permissões ou enviar uma análise à equipe para revisão.
---

# Colaborar na sala

Siga o [protocolo comum](../../docs/protocolo-agentes.md). Em sessão de agente, use somente o conector da sala.

1. Abra `adl_team_context` sem parâmetros. Confira Story, versão, papel e propostas existentes. Para consultar a decisão use `section: "memory"`. Para abrir uma prova use `sourceId`. Continue pelo `nextOffset` em `offset` quando precisar de outro trecho.
2. Se a pessoa pediu uma contribuição e o papel permite, envie `adl_team_suggest` com `field: "analysis"`, `baseVersion` igual a `story.version`, um `id` único e `text` com achado, fonte e recomendação. Em nova tentativa da mesma operação, mantenha ID e conteúdo. Um leitor apenas consulta.
3. Reabra com `suggestionId` e confira autoria, texto e estado. O agente não muda o aceite nem aprova a própria contribuição. Se o acesso expirou, preserve o que ainda está local.

## Para quem administra a sala

Com autorização, siga o [guia da equipe](../../docs/equipe.md). Use `node adl.mjs equipe recorte` para escolher a Story, fontes e alvos editáveis. Antes de convidar, confira tudo que ficará visível, inclusive anexos. Inclua memória só com as provas autorizadas. Use convites individuais com prazo e o papel mínimo. Guarde o link fora do chat. Para revisar, compare a base, a versão vigente e a proposta. Confira o resultado na origem. Revogar bloqueia novos acessos e preserva as cópias já baixadas.
