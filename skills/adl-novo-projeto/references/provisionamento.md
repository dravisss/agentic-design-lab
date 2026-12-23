# Provisionamento local do Design Lab

Use a raiz real do kit. Na instalação do Codex, resolva o link simbólico da skill com `cd -P` antes de subir dois diretórios.

```bash
cd -P "$HOME/.codex/skills/adl-novo-projeto"
cd ../..
python3 scripts/metanoia.py status
```

O registro local é `~/.agentic-design-lab/metanoia.json`. Consulte os nomes, IDs e pastas antes de criar. Os números das portas são alocados pelo gerenciador. Só use uma pasta de trabalho autorizada e já existente.

## Criar ou retomar

```bash
python3 scripts/metanoia.py new "$ID" "$NOME" "$PASTA"
# Para um projeto existente, use apenas
python3 scripts/metanoia.py start "$ID"
```

O ID começa por letra minúscula e pode ter números e hífens. O comando new cria o lançador em `$PASTA/metanoia-local/Abrir Design Lab.command`, um cluster PostgreSQL por socket Unix, perfis locais, raiz, visão e bases iniciais vazias. A origem de revisão é a porta seguinte. O banco, a chave local, os logs e as sessões ficam fora do código. Perfis locais são próprios deste ambiente de desenvolvimento. Não publique nem exponha as portas na rede.

Se a criação for interrompida, confira o registro e os logs antes de retomar por ID. O instalador recusa semear uma base ocupada. Não apague dados para resolver um erro.

## Uma versão para todos

- A interface vem de `app/metanoia/`. Servidor e editor vêm de `runtime/metanoiadocs-lab/` na raiz do kit. No checkout de desenvolvimento, esse diretório inclui as fontes do editor. Consulte `node adl.mjs projeto verificar` para localizar o runtime em uso. Use as dependências já instaladas do kit e do runtime, Node 22.13 ou posterior, Python 3 e PostgreSQL compatível com os clusters locais.
- A versão vigente é a das fontes locais do kit e do fork. Não buscar automaticamente a ponta de um repositório remoto. O gerenciador identifica o código do editor pelo conteúdo e reutiliza uma única compilação para todos os projetos.
- Depois de alterar o código comum, rode `python3 scripts/metanoia.py sync` uma vez. Esse comando inicia os projetos registrados e reinicia somente serviços gerenciados desatualizados. Ao criar ou abrir um projeto o gerenciador também confere os demais ativos. Recarregue as abas antigas depois de concluir edições em curso.
- Para validar uma versão em um único projeto ativo, use `python3 scripts/metanoia.py sync --only ID`. Durante esse ensaio, `status` pode indicar divergência nas outras instâncias até a próxima sincronização geral.
- Use `python3 scripts/metanoia.py status` para conferir os identificadores. Uma divergência ativa retorna erro. A rota `/version` em cada origem mostra o ID e a versão carregada. Uma instância desligada recebe a versão vigente ao iniciar.
- Para verificar todos os projetos iniciados, use `node scripts/metanoia-check.mjs`. O teste abre sessões locais, compara os arquivos servidos, navega pela interface e testa a recusa de cookies e documentos cruzados. Não edita o conteúdo. Confira também a visão em `/#p/visao` e o registro correspondente depois de escrever.
- Não usar os antigos prepare.py, provision.mjs ou prepare-backend.sh para criar instâncias. Não importar dados de demonstração para outros projetos.

A interface atual ainda é o shell do Design Lab com o editor e o servidor do fork. Cada projeto começa sem exemplos de outras bases. Verifique os percursos do próprio projeto no canvas do Story Map e de Camadas.
