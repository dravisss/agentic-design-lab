---
name: adl-novo-projeto
description: Cria e verifica um projeto independente do Agentic Design Lab usando a versão local compartilhada do MetanoiaDocs. Use quando a pessoa pedir um Lab novo, inclusive para um produto que já existe.
---

Siga o [protocolo comum](../../docs/protocolo-agentes.md) no canal autorizado. As instruções de escrita direta abaixo valem apenas para quem tem esse acesso.

Consulte o [ADL Manager](../../docs/manager.md) com `node adl.mjs manager status`. Para usar um endereço estável, inicie com `node adl.mjs manager iniciar` e use os links devolvidos. Para retomar pela pasta, use `node adl.mjs manager abrir PASTA --story ID`. Se houver mais de um candidato, confirme o produto antes de escolher com `--projeto ID`. Preserve o mesmo ADL_HOME no MCP e na CLI. A parada protegida é `node adl.mjs manager parar ID`. Só ative o início no login por escolha explícita da pessoa.

Cada projeto tem dados, sessão e origem próprios. Todos usam a mesma interface e o mesmo fork do MetanoiaDocs. Nunca copie shell, servidor ou editor para um projeto, nem aplique patches locais de portas. Mudanças de interface devem ser feitas uma vez na fonte comum.

1. Confirme nome, identificador curto e pasta existente. Consulte o registro com `node adl.mjs projeto status` na raiz do kit. Retome com `node adl.mjs projeto iniciar ID` quando o projeto já existir.
2. Para criar e preencher a base a partir de um brief, siga [Do brief ao Story Map](../../docs/comecar-adl.md). Use `node adl.mjs projeto modelo`, `projeto validar` e `projeto novo` para gravar a visão editável e as fichas ligadas na mesma criação. Importe apenas o material autorizado para esse projeto.
3. Quando pedirem somente a base, use `node adl.mjs projeto novo ID "Nome" PASTA`. Para preparar o runtime local ou diagnosticar a criação, consulte [o roteiro de provisionamento](references/provisionamento.md).
4. Reabra a visão, confira as fichas no Story Map e em Camadas quando houver planejamento e verifique o isolamento. Entregue os links da saída do comando. O lançador fica em `metanoia-local/` dentro da pasta do projeto.

Para evoluir o projeto criado, preserve a origem e os links recebidos. Leia [Objetos e relações](../../docs/objetos.md) e use `node adl.mjs objetos --help` ou `adl_objects`.
