---
name: adl-offline
description: Preparar uma cópia do ADL, trabalhar sem rede, recuperar sugestões locais e sincronizar a fila com a sala após reconectar.
---

# Trabalhar sem rede

Siga o [protocolo comum](../../docs/protocolo-agentes.md). A cópia representa o último recorte baixado.

1. Abra `adl_sync_ler` sem parâmetros. Confira Story, versão, papel, fontes disponíveis e fila. Use `section: "memory"` para a decisão ou `source` com o ID da prova. Continue com `offset` igual a `nextOffset` quando necessário.
2. Se houver pedido de contribuição e autorização, confira a fila para evitar repetição. Use `adl_sync_sugerir` com `text` contendo análise, fonte e próxima verificação. Releia `adl_sync_ler` com `section: "queue"` e confira o ID e o texto. Informe que ficou no dispositivo. O agente MCP não transmite nem aprova.
3. Se a cópia está desatualizada ou faltam anexos, relate esse limite. Preserve a fila se houver revogação.

## Para quem opera a cópia

Consulte o [guia offline](../../docs/sync.md). Antes de viajar, use `node adl.mjs sync preparar` com convite por entrada segura, abra a cópia e confira fontes e anexos. Após reiniciar, use `sync abrir` com o mesmo nome. Ao reconectar, use `sync atualizar`, compare as mudanças e, quando autorizado, `sync enviar`. Repita o envio da fila existente se perder o recibo. Atualize outra vez para conferir a revisão. Não apague a cópia com pendências.

Para reconciliar inventário e biblioteca após mudanças no código, use adl-sincronizar.
