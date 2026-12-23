# Backup, atualização e recuperação do Design Lab

Use o kit completo e o mesmo `ADL_HOME` em que o projeto foi criado. Na pasta do kit, rode `node adl.mjs projeto verificar` e `node adl.mjs projeto status`. Confira o ID, a pasta e a origem local. O PostgreSQL precisa incluir `pg_dump` e `pg_restore` no PATH. Use as ferramentas da mesma versão principal do banco local.

## Guardar uma cópia

Espere os editores concluírem o salvamento. Use um arquivo novo em um diretório privado existente, fora do repositório e dos dados da instância.

```sh
node adl.mjs projeto backup feira "$PASTA_DE_COPIAS/feira.zip"
```

O arquivo contém um manifesto e uma cópia lógica consistente do PostgreSQL. Inclui os objetos, relações, documentos, anexos armazenados na base, comentários, versões e checkpoints. A cópia exclui as linhas de sessões e tokens de autenticação, API, calendário e notificações. Guarde-a como conteúdo privado do projeto. O ZIP é local e não tem criptografia.

Arquivos do produto, caminhos externos referenciados, capturas do acervo antigo e rascunhos exclusivos do navegador precisam de cópia separada. Um link absoluto escrito no texto continuará apontando ao endereço original.

## Atualizar o projeto

Prepare a versão nova do kit em outra pasta com as dependências instaladas. Feche as abas de edição depois de salvar, combine uma pausa com os demais participantes e execute na pasta da versão nova.

```sh
node adl.mjs projeto atualizar feira "$PASTA_DE_COPIAS/feira-antes-da-atualizacao.zip"
```

O comando grava primeiro o backup e aplica o runtime deste kit apenas ao ID indicado. Confira `versao`, `projeto`, `revisao`, `paginas`, `documentos`, `anexos` e `versoes`. O lançador gerado pelo ADL passa a usar o kit novo. Se `lancadorAtualizado` for falso, inicie pelo terminal com `node adl.mjs projeto iniciar feira` até conferir o lançador personalizado ou ausente.

## Restaurar em paralelo

Use uma cópia de confiança criada pelo próprio Lab. A verificação SHA-256 detecta divergência entre o arquivo e o manifesto. Um backup PostgreSQL pode executar instruções na restauração, por isso a origem importa.

```sh
mkdir "$PASTA_DE_PROJETOS/feira-recuperada"
node adl.mjs projeto restaurar "$PASTA_DE_COPIAS/feira.zip" feira-recuperada "Feira recuperada" "$PASTA_DE_PROJETOS/feira-recuperada"
```

Escolha um ID e um nome novos. A pasta deve existir e estar livre de registro e lançador do Lab. O gerenciador cria um banco separado, restaura a base em uma transação, confere a árvore e abre a instância antes de registrá-la. Se uma atualização falhar, use o backup anterior e o kit que funcionava para abrir uma cópia em paralelo.

Abra a nova origem de `projeto`. Preserve o trecho `/#p/ID` dos links das fichas e substitua a origem pela nova. Confira o mesmo aceite, as relações, o último checkpoint e uma evidência pela versão guardada. Compare os anexos e as duas vistas. Os comandos recusam reutilizar um arquivo de backup ou sobrescrever uma base registrada.

Quando terminar a conferência, salve as edições e use `node adl.mjs projeto parar feira-recuperada`. Isso libera o servidor, a interface e a memória compartilhada do PostgreSQL. O registro e os documentos ficam disponíveis para `node adl.mjs projeto iniciar feira-recuperada`. O backup de um projeto parado abre o banco temporariamente e o encerra depois da cópia.

## Repetir a validação

Rode `node scripts/check-recovery.mjs` na pasta do kit. Para testar a passagem entre duas versões, informe a pasta do kit anterior já instalado como argumento. O ensaio usa projetos fictícios em um registro temporário privado, verifica os dados antes e depois, testa recusas e encerra os serviços criados para o ensaio.
