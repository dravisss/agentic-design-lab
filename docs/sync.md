# Trabalhar sem rede com uma cópia do projeto

No MCP, consulte `adl_skills` sem argumentos e passe o valor de `channelSkill` para `adl_read_skill` no campo `skill`. A resposta inclui o [protocolo comum](protocolo-agentes.md) e a orientação do canal. As duas consultas leem apenas o kit.

O projeto pessoal fica no seu computador. Para colaborar em uma equipe, peça um [convite para a sala](equipe.md). O convite delimita uma Story, os documentos, as outras Stories, as relações e os anexos que você pode consultar. Quem prepara a sala escolhe também quais fichas aceitam propostas.

## Antes de sair

No terminal do kit, use a origem da equipe sem o fragmento do convite. Se o convite chegar por um canal local, guarde-o fora do projeto, em arquivo acessível somente ao seu usuário. O arquivo deve conter apenas o link ou a credencial, em uma linha. Não o inclua em prompts nem no histórico do terminal.

```sh
node adl.mjs sync preparar flora https://equipe.exemplo.org < "$CONVITE"
node adl.mjs sync abrir flora
```

Abra o endereço local devolvido e mantenha o terminal em execução enquanto usa a página. A cópia continua disponível quando o servidor da equipe sai do ar. Para retomar após fechar o terminal ou reiniciar o computador, repita `sync abrir flora`. `sync listar` mostra as cópias do seu usuário.

Confira a versão da Story e abra as fontes antes de sair. Cada nome identifica uma cópia de uma sala para um único participante. Para levar outro recorte, use outro nome. O sincronizador não percorre o seu disco em busca de projetos.

## Durante o trabalho

Escolha a ficha em **Onde sugerir**, faça a proposta e espere “Guardada neste dispositivo”. A página salva enquanto você escreve. No terminal, use o mesmo nome e o mesmo `ADL_HOME`. A leitura inclui a versão de partida, os IDs autorizados, o que está disponível e a fila de contribuições.

```sh
node adl.mjs sync ler flora
node adl.mjs sync sugerir flora accept "Confirmar apenas se houver 45 minutos livres."
node adl.mjs sync sugerir flora analysis "Repetir o teste com dois pedidos simultâneos."
node adl.mjs sync sugerir flora rule "Exibir o preço do corte." --alvo story-servico
node adl.mjs sync sugerir flora document - --alvo flora-roteiro < roteiro.md
node adl.mjs sync sugerir flora link '{"name":"Prova","target":"flora-teste"}' --alvo story-servico
node adl.mjs sync sugerir flora html '{"title":"Horários","html":"<p>18h</p>"}' --alvo flora-experimento
```

A proposta de documento contém o Markdown completo. Preserve o texto anterior ao editá-lo. Um HTML aprovado acrescenta um novo bloco. Os arquivos ficam disponíveis para baixar como dados inertes, com sufixo .txt. Inspecione o conteúdo antes de executar qualquer HTML.

### Com um agente

Para atribuição independente, peça um convite de agente. Prepare outra cópia com a credencial dele. No cliente MCP, configure o executável `node` e os argumentos `/caminho/do/kit/adl.mjs`, `sync`, `mcp` e o nome da cópia. Dê acesso apenas ao processo MCP dessa cópia, sem shell, sem outras ferramentas e sem credencial da equipe. O processo usa o mesmo `ADL_HOME` da preparação.

- `adl_sync_ler` consulta a versão baixada, a decisão vigente autorizada e um resumo da fila local. Para detalhes, passe `{"source":"flora-decisao"}` ou `{"section":"queue"}`. Repita com `offset` igual a `nextOffset` até receber `null`. As seções são `story`, `sources`, `memory`, `links`, `attachments`, `queue` e `suggestions`.
- `adl_sync_sugerir` recebe `{"text":"..."}` e registra uma análise local. O agente não aprova nem transmite.

Ao usar MCP na cópia da designer, o agente terá acesso a **tudo que ela baixou e a seus rascunhos**. Nesse caso, sua contribuição é identificada como análise local da titular. Na CLI, `--agente NOME` também é apenas um rótulo de origem. Ele não comprova outra identidade.

## Ao reconectar

```sh
node adl.mjs sync atualizar flora < "$CONVITE"
node adl.mjs sync enviar flora < "$CONVITE"
node adl.mjs sync atualizar flora < "$CONVITE"
```

1. **Atualizar** verifica o convite e traz a versão da equipe, preservando as sugestões locais. Confira as diferenças.
2. **Enviar para revisão** revalida o acesso e transmite as contribuições pendentes. Se houver conflito, a pessoa responsável compara base, proposta e versão atual na sala. O envio não substitui a versão oficial.
3. **Atualizar** mostra o resultado da revisão. Uma sugestão recebida pode estar em revisão, em conflito, aceita ou recusada. Se a conexão cair depois da gravação, repita o envio da fila existente. O identificador da operação é preservado. Criar outra sugestão gera outro identificador.

Na interface, cole o convite apenas para atualizar ou enviar. O processo aceita também `ADL_EQUIPE_TOKEN`. O token da equipe não é gravado no banco da cópia.

## Limites e retenção

- A sincronização é explícita e por recorte. Não há espelhamento automático dos bancos nem execução de uma cópia do servidor. A primeira versão aceita sugestões em Stories, Markdown de páginas comuns, novos vínculos e anexos HTML em páginas autorizadas. Arquivar, remover vínculos e apagar fontes continuam sendo ações da base de origem.
- Fontes e anexos compartilham um orçamento de 4 MiB brutos por recorte. Um anexo externo, corrompido ou acima do espaço restante aparece indisponível. Novos blocos HTML aceitam até 500 KB e o Markdown até 100 mil caracteres. A edição simultânea da mesma ficha passa por revisão, inclusive para alterações de campos diferentes.
- A cópia usa o diretório privado `sync` de `ADL_HOME` (por padrão `~/.agentic-design-lab`). O arquivo SQLite local não tem criptografia própria. Use uma conta protegida e criptografia de disco. O backup do projeto principal não inclui a fila local.
- Revogar o acesso bloqueia o servidor e novos envios. A equipe não apaga à distância o que já estava em um computador desconectado. A cópia local é preservada para recuperação. Após conferir a política da equipe e resguardar o trabalho permitido, `node adl.mjs sync excluir flora --confirmar` remove a cópia e seus rascunhos neste dispositivo, sem afetar a sala.
