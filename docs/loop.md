# Como retomar uma rodada com qualquer agente

1. **Localize o trabalho.** O agente confere o projeto em `adl project list`, lê `adl guide ID` e verifica a pasta e a revisão em `adl context ID`. Quando souber a seção, use `--section SLUG` com context e review. Identifique o gesto que precisa melhorar, o que preservar e como observar a diferença.
2. **Explore em paralelo quando fizer sentido.** Uma pessoa ou agente pode reunir referências e outro preparar dados de teste. Para alternativas independentes use `adl checkout RODADA PASTA` em pastas distintas. Mantenha o mesmo caso de uso para comparar. Pesquisa e marca completa são opcionais.
3. **Integre uma rodada por vez.** O agente responsável confere o estado atual, registra o contexto com document e cria uma rodada com round, --src, --from e, quando houver comentários, --answers. Se houver conflito, releia o estado. Preserve as versões anteriores.
4. **Teste o que mudou.** Abra a origem e a alternativa no navegador. Reproduza o gesto comentado, confira o retorno, o estado vazio e a tela pequena. Se um teste falhar, registre a falha e corrija antes de recomendar a versão. Se a dúvida for de preferência, deixe as alternativas abertas.
5. **Devolva a decisão.** O agente responde com reply e fornece o link de compare. A pessoa experimenta, comenta no elemento e decide se resolve ou escolhe. Uma nova observação volta ao passo 1. Uma escolha leva à Entrega. Confira o ZIP em outra pasta.

## Ensaio de escala

Execute `npm run build` e `npm run test:browser` no kit fonte com Chrome. O ensaio isolado cria 48 projetos fictícios. Verifica a busca sem acentos, a abertura da seção 80, a troca de seção, a comparação entre duas das 48 rodadas, a retomada e a escolha em Entrega. Usa larguras de 1440 e 390 pixels e remove o índice temporário ao terminar.
