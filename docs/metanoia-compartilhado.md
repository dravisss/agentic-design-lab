# Interface compartilhada do Design Lab

A pasta `app/metanoia/` é a fonte da interface para Projeto, ADL e projetos novos. O fork irmão metanoiadocs-lab fornece a API, o editor e a sincronização. O gerenciador de projetos fornece a identidade e seleciona o banco. A pasta prototipos/horizontes-9-auditoria é a referência histórica da revisão do Projeto.

A partir da raiz do kit, use `python3 scripts/metanoia.py status` para conferir o que está rodando, `python3 scripts/metanoia.py sync` para aplicar mudanças em todos os projetos e `node scripts/metanoia-check.mjs` para testar a interface e o isolamento. Veja o [roteiro da skill](../skills/adl-novo-projeto/references/provisionamento.md).

O identificador de versão inclui os arquivos da interface, do servidor e da compilação do editor. Após alterar qualquer arquivo, sincronize os processos. A interface de cada origem lê a configuração pelo servidor local e obtém a árvore de páginas no banco correspondente. O acervo histórico e a geração dos exemplos do Projeto são exclusivos desse projeto.

## Story Map e Camadas

Na interface compartilhada, abra Mapa ou use `/#stories` e `/#camadas`. O desenho vem do mesmo canvas em todos os projetos. A ficha de uma story continua única quando atende a mais de um passo. As outras ocorrências recebem um rótulo e os totais contam IDs distintos. Em projetos sem releases, as relações de primeiro ensaio podem organizar duas faixas. Essa leitura não cria releases. Quando houver releases, elas passam a organizar o mapa.

Para inserir no corpo colaborativo editável de uma página, digite `/story` ou `/camadas` e escolha o comando. O bloco BlockSuite `metanoia:storymap` armazena modo e ID de jornada no documento. Ele abre o canvas da própria origem em uma janela incorporada, com zoom independente. O link de tela cheia leva ao mesmo modo e jornada. Em leitura protegida ou fora do editor do Lab, o bloco exibe uma indicação estática. Não exporta uma cópia dos dados do mapa.

O modelo do bloco fica em `web-react/src/editor/storyMap.ts` no fork. A adaptação dos vínculos para o canvas fica em `app/metanoia/canvas.js`. Para conferir a persistência, alterne o modo e a jornada em uma página de teste, recarregue e abra a mesma ficha pelo bloco e pela vista principal.
