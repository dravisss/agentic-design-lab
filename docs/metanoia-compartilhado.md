# Interface compartilhada do Design Lab

No desenvolvimento, a fonte da interface compartilhada fica em `apps/lab/`. O kit instalado oferece esses arquivos em `app/metanoia/`. O runtime versionado em `runtime/metanoiadocs-lab/` fornece a API, o editor e a sincronização. O gerenciador de projetos fornece a identidade e seleciona o banco. As referências históricas de desenvolvimento ficam no acervo privado.

A partir da raiz do kit, use `python3 scripts/metanoia.py status` para conferir o que está rodando, `python3 scripts/metanoia.py sync` para aplicar mudanças em todos os projetos e `node scripts/metanoia-check.mjs` para testar a interface e o isolamento. Veja o [roteiro da skill](../skills/adl-novo-projeto/references/provisionamento.md).

O identificador de versão inclui os arquivos da interface, do servidor e da compilação do editor. Após alterar qualquer arquivo, sincronize os processos. A interface de cada origem lê a configuração pelo servidor local e obtém a árvore de páginas no banco correspondente. O acervo histórico e a geração dos exemplos da instalação histórica são exclusivos desse projeto.

## Story Map e Camadas

Na interface compartilhada, abra Mapa ou use `/#stories` e `/#camadas`. O desenho vem do mesmo canvas em todos os projetos. A ficha de uma story continua única quando atende a mais de um passo. As outras ocorrências recebem um rótulo e os totais contam IDs distintos. Em projetos sem releases, as relações de primeiro ensaio podem organizar duas faixas. Essa leitura não cria releases. Quando houver releases, elas passam a organizar o mapa.

Para inserir no corpo colaborativo editável de uma página, digite `/story` ou `/camadas` e escolha o comando. O bloco BlockSuite `metanoia:storymap` armazena modo e ID de jornada no documento. Ele abre o canvas da própria origem em uma janela incorporada, com zoom independente. O link de tela cheia leva ao mesmo modo e jornada. Em leitura protegida ou fora do editor do Lab, o bloco exibe uma indicação estática. Não exporta uma cópia dos dados do mapa.

O modelo do bloco fica em `runtime/metanoiadocs-lab/web-react/src/editor/storyMap.ts` na fonte de desenvolvimento. No desenvolvimento, `apps/lab/canvas.js` associa as fichas aos passos e `apps/lab/vista.js` abre a ocorrência indicada pela rota. A função `revealSelectedStory` em `vista.js` enquadra esse cartão quando a ficha abre. No kit, ambos ficam em `app/metanoia/`. Para conferir a persistência, alterne o modo e a jornada em uma página de teste, recarregue e abra a mesma ficha pelo bloco e pela vista principal.

### Abrir a ficha em uma jornada longa

A abertura da ficha reduz a largura disponível e pode mudar a altura das faixas de Stories. Depois desse ajuste, o canvas mede a ocorrência selecionada no passo ativo e desloca a câmera verticalmente apenas o necessário para mantê-la entre o cabeçalho e os controles de rodapé. O zoom permanece o mesmo. Em telas estreitas, a ficha ocupa a largura da janela e mostra o passo atual na navegação da jornada.

O ensaio `scripts/check-embedded-map.mjs` abre por link a última Story de um passo com quinze fichas, verifica sua posição em Mapa e Camadas, abre a ficha por clique e confere o retorno do foco com Escape. Ele repete a navegação móvel em 390 px.
