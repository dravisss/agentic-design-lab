# Evoluir objetos e páginas do ADL

Use o terminal na pasta de trabalho com o caminho absoluto do kit ou o MCP da instância. Descubra os objetos pelo ID. A mesma ficha pode aparecer em mais de um passo.

| Tarefa | CLI | MCP |
|---|---|---|
| Listar | `node "$KIT/adl.mjs" objetos listar "$ORIGEM" stories` | `adl_objects` com `{"op":"listar","source":"stories"}` |
| Ler objeto, corpo, blocos e referências recebidas | `node "$KIT/adl.mjs" objetos ler "$LINK"` | `adl_objects` com `{"op":"ler","id":"story-exemplo"}` |
| Aplicar lote | `node "$KIT/adl.mjs" objetos aplicar "$ORIGEM" lote.json` | `adl_objects` com os campos do lote e `"op":"aplicar"` |
| Status | `wiki status listar LINK` e `wiki status atribuir LINK "Em andamento" --revisao N` | `adl_story_status` com action, story e, na escrita, revision e value |
| Aceite | `wiki aceite LINK ARQUIVO --revisao N` | `adl_update_acceptance` com story, revision e accept |
| Passagem | `wiki context LINK`, `wiki source LINK ID`, `wiki checkpoint LINK ARQUIVO` | `adl_story_context`, `adl_read_source`, `adl_save_checkpoint` |

ORIGEM é o endereço local com a porta, sem fragmento. LINK é o endereço completo com /#p/ID. Omita a fonte em listar para ver todas as páginas, inclusive arquivadas. Confira project e revision. Para enviar JSON por stdin, substitua o arquivo por um hífen. Use apenas a CLI e as ferramentas públicas. Os comandos históricos de arquivos locais são de outra geração do Lab.

## Da descoberta à decisão

Exemplo de lote. Adapte project, revision e os IDs de origem com base na leitura. Defina IDs novos e estáveis, com letras, números, hífens ou sublinhados. Uma única gravação valida o conjunto na ordem escrita.

```json
{
  "project": "oficina",
  "revision": 1,
  "actions": [
    {"op":"criar","id":"pasta-visitas","parent":"investigacoes","kind":"Pasta","data":{"title":"Visitas à oficina"}},
    {"op":"criar","id":"observacao-fila","parent":"pasta-visitas","kind":"Evidência","data":{"title":"Chegada ao balcão"},"markdown":"Na simulação, duas pessoas chegaram ao mesmo tempo."},
    {"op":"criar","id":"decisao-fila","parent":"pasta-visitas","kind":"Decisão","data":{"title":"Distribuir senhas"},"markdown":"Testar senhas por ordem de chegada. A alternativa era agendar. Reabrir se houver espera acima de meia hora."},
    {"op":"ligar","id":"decisao-fila","target":"observacao-fila","name":"Evidência"},
    {"op":"ligar","id":"story-chegar","target":"decisao-fila","name":"Decisão"},
    {"op":"ligar","id":"story-chegar","target":"observacao-fila","name":"Evidência"},
    {"op":"criar","id":"release-piloto","source":"releases","data":{"title":"Piloto","outcome":"Atender por ordem de chegada"}},
    {"op":"criar","id":"story-senha","source":"stories","parent":"step-chegar","data":{"title":"Obter uma senha","rule":"Uma por visita","accept":"Ao chegar, a pessoa vê sua posição.","release":"release-piloto"}},
    {"op":"ligar","id":"story-senha","target":"story-chegar","name":"Desdobrada de"},
    {"op":"recorte","id":"journey-visita","target":"story-senha","include":true}
  ]
}
```

Releia os objetos com os links do recibo. Se houver conflito ou interrupção, liste novamente e compare os IDs e campos antes de reenviar. Use o valor de revision mais recente. O mesmo nome de relação para o mesmo destino é reaproveitado. Para tirar uma relação, use `{"op":"desligar","id":"story-senha","field":"ID-DA-RELACAO"}` com o ID de properties9.

## Trocar o plano e preservar a história

- Para acrescentar uma página, use parent igual a produto, marca, investigacoes ou outra página da área. Use markdown na criação para o corpo colaborativo. Ao revisar uma decisão, crie outra página e ligue-a à anterior com “Revisa”. Identifique a evidência original e o motivo da revisão.
- Para acrescentar ou editar uma seção da página, use `{"op":"bloco","id":"decisao-fila","block":"limites","title":"Limites","text":"Simulação com duas pessoas."}`. O mesmo block substitui a seção. Use target no lugar de text para referenciar outra ficha. O corpo colaborativo é independente dos blocos de página. Para guardar evidência versionada, use o corpo Markdown da fonte.
- Para uma propriedade textual, use `{"op":"propriedade","id":"decisao-fila","field":"risco","name":"Risco","value":"Fila longa"}`. Para os campos nativos, use `editar` com data parcial. Consulte `objetos --help` para os campos de cada fonte.
- Use source para registros de base. Em jobs, data.need guarda a necessidade. Ligue o Job ao Papel com name “Papel”. Em journeys, informe trigger e outcome e ligue o Job com “Job de origem” e o Papel com “Papel”. Um Passo usa source steps e parent da Jornada. Uma Story usa stories e parent do Passo. Ligue a Story a outro Passo para reutilizá-la. Use `recorte` com include false para retirar uma Story do primeiro ensaio.
- Use `{"op":"mover","id":"step-chegar","before":"step-atender"}` para ordenar irmãos ou parent para mudar de pai. Use `arquivar` e `restaurar` com o ID da ficha. Mova ou arquive os filhos primeiro. Releia as referências recebidas antes de arquivar.
- Confira a Story nas duas vistas pelos links fornecidos por `wiki status listar LINK`. Para passar o trabalho, abra `wiki context`, escolha uma página ligada em topics e leia as fontes com `wiki source`. Use as versões devolvidas no [checkpoint](wiki.md). Informe resultado, limites e próxima ação. Passe o link da Story.

## Atualizar uma página aberta no editor

Leia a página com `objetos ler LINK`. Copie project, revision e object.version. Para acrescentar uma observação, envie este formato a `node adl.mjs objetos escrever "$ORIGEM" corpo.json`. Em `adl_objects`, acrescente `"op":"escrever"`.

```json
{"project":"oficina","revision":8,"id":"observacao-fila","version":"HASH_DA_LEITURA","mode":"append","markdown":"Na segunda rodada, ninguém esperou mais de dez minutos."}
```

Prefira append. Use replace para substituir todo o corpo Markdown após revisar o texto e conferir se há elementos ricos que a conversão pode perder. Para mudar só um bloco da ficha, use bloco. Se a versão ou revisão mudou, releia e concilie a diferença antes de gravar. Reabra a página para verificar o resultado. Um checkpoint preserva a evidência lida pelo agente anterior.

## Experimentar uma tela

Use a ação `html` em uma página comum. Ligue a página à Story com `ligar`. Em cada nova versão, use outro bloco. Exemplo de uma ação dentro de `actions`:

```json
{"op":"html","id":"previa","block":"teste-1","title":"Confirmação","html":"<button onclick='this.textContent=\"Confirmado\"'>Reservar</button>"}
```

Use HTML autocontido até 500 KB e dados fictícios. A prévia roda em iframe isolado. Se o envio for interrompido, releia a página antes de repetir. Um anexo pode ter sido enviado sem a gravação do bloco. Não inclua segredos no HTML.
