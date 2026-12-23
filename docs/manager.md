# Abrir e retomar um projeto com o ADL Manager

Para conectar um agente, consulte [modo pessoal e delegação por Story](delegacao.md). Um link sozinho autoriza consulta. Sem canal disponível, devolva uma proposta com referência e verificação pendente.


O Manager mantém uma entrada local por usuário e instalação. Você pode deixar apenas esse processo disponível. Um projeto parado volta a consumir recursos quando alguém abre seu link. Cada produto mantém banco, sessões e armazenamento próprios.

## Primeira vez

Depois de [preparar o kit](release-adl.md#instale-e-confira), use o terminal na raiz dele. Para uma instalação independente, configure a mesma variável `ADL_HOME` no terminal, no MCP e no ambiente que inicia o Manager.

```sh
node adl.mjs projeto verificar
node adl.mjs manager iniciar
node adl.mjs manager status
```

Abra o endereço de `origem` do Manager para ver os projetos. A listagem não inicia as bases. No JSON, cada projeto tem links `projeto` e `revisao`, e origens `origem` e `origemRevisao`. A primeira execução reserva uma porta de loopback e cria o registro privado manager.json. Ele contém a autorização local. Não o publique nem o copie para outro computador. Se a porta estiver ocupada, libere-a e tente de novo. O Manager preserva a porta dos favoritos.

Uma instalação anterior precisa [atualizar os serviços](recuperacao.md) antes de usar a nova origem. Conclua as edições em abas antigas e coordene uma pausa. Antes de iniciar o Manager pela primeira vez, use `node adl.mjs projeto atualizar ID ARQUIVO-NOVO.zip` para cada projeto desatualizado. Ao mudar da porta direta para o host novo, a sessão e as preferências locais do navegador começam separadas. Os dados gravados permanecem no banco.

## Login opcional no Mac

```sh
node adl.mjs manager login status
node adl.mjs manager login ativar
node adl.mjs manager login desativar
```

Ativar inicia o processo nesta sessão e registra um LaunchAgent de usuário para o próximo login. Desativar remove o registro. Para encerrar o processo atual, use `node adl.mjs manager encerrar`. Encerrar o Manager mantém os bancos ativos. Antes de mover o kit, desative a entrada antiga. Depois configure-a a partir da nova pasta.

## Da pasta ao produto

```sh
node adl.mjs manager vincular oficina /caminho/da/worktree
node adl.mjs manager abrir /caminho/da/worktree --story story-reserva
node adl.mjs manager abrir . --projeto oficina --story story-reserva --revisao
node adl.mjs manager desvincular oficina /caminho/da/worktree
```

Use os IDs reais do projeto e da Story. O comando abrir inicia o Manager e a base escolhida e devolve a URL. Quando duas pastas cadastradas abrangem o mesmo diretório, confira os candidatos e repita com `--projeto ID`. Cancelar deixa os vínculos intactos. Desvincular remove apenas uma associação extra. Um clone ou worktree sem vínculo explícito não herda a base.

## Passar a Story a outro agente

Copie a barra do navegador. A URL no formato `http://adl-CHAVE.localhost:PORTA/#p/ID` é local a esta instalação. O fragmento guarda a página ou o recorte. O perfil de revisão tem outro host. Nunca calcule a porta de revisão. Abra o endereço devolvido pelo registro.

```sh
node adl.mjs wiki context "$LINK"
node adl.mjs wiki mcp "$ORIGEM_DE_REVISAO"
```

O segundo comando é o processo stdio que o harness inicia. Forneça a origem sem fragmento e use o mesmo registro do projeto. Para restringir o agente à leitura, defina `ADL_WIKI_READ_ONLY=1`. A seleção do perfil não substitui essa restrição. No MCP, peça `adl_story_context` com o link, depois `adl_read_source` com o ID do checkpoint. Consulte [a wiki](wiki.md) para recuperar uma versão anterior.

## Parar e reabrir

```sh
node adl.mjs manager parar oficina
node adl.mjs manager status
```

A parada consulta as abas conectadas pelo Manager, verifica gravações e aguarda a confirmação do editor colaborativo. Se receber um impedimento, volte à aba, confira a alteração, reaplique o rascunho quando necessário e tente novamente. Não feche uma aba com trabalho pendente. Ao parar, a página oferece **Reabrir**. O favorito também funciona. Com o Manager desligado, use `node adl.mjs manager iniciar` antes de abrir o link.

As abas em portas diretas antigas não participam da verificação de rascunhos do Manager. Salve e feche essas abas antes da transição. As rotas diretas servem para compatibilidade. Evite parar serviços pelo provisionador interno. Uma queda abrupta do computador pode perder alterações que só existem na memória da aba.

Para recuperar uma cópia, use [backup e restauração](recuperacao.md). A cópia recebe endereço próprio. Verifique a Story e o histórico pelo endereço devolvido.

## Verificação no checkout

`node scripts/manager-check.mjs` usa Chrome, duas oficinas e outro registro descartável para a restauração. A prova percorre criação, vínculos, abertura concorrente, edição em dois perfis, falha de rede, bloqueio de parada, retomada via MCP e restauração. Execute também `node --test tests/manager-*.test.mjs` para o login em HOME temporário e os testes do transporte.
