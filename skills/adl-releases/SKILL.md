---
name: adl-releases
description: Planeja ou reconstrói em retrospecto as versões de um produto no Design Lab. Use para escolher um resultado por release, organizar Stories de uma ou mais jornadas, registrar dependências e demonstrar o que já foi materializado e o que ainda precisa de aceite.
---

Siga o [protocolo comum](../../docs/protocolo-agentes.md) no canal autorizado. As instruções de escrita direta abaixo valem apenas para quem tem esse acesso.

## Conferência de fechamento

Confira as Stories obrigatórias na origem e as provas da versão entregue. Procure propostas concorrentes, decisões em revisão e alterações ainda locais nos recortes a que tiver acesso. Uma fila vazia em um dispositivo não comprova o estado dos demais. Registre o alcance da verificação. Se o resultado depender de uma mudança pendente, mantenha a release aberta. Separe refinamentos opcionais, releia o estado final e indique o que ficou para a próxima versão.

# Organizar releases no Design Lab

Confirme o projeto. Abra a visão, as jornadas, os recortes de primeiro ensaio, as Stories e as releases existentes. Comece pelo resultado que uma pessoa deve conseguir alcançar usando a versão. Um recorte de ensaio é um candidato de escopo. Uma release pode reunir Stories de várias jornadas quando juntas entregam esse resultado.

## Planeje ou reconstrua a versão

1. **Defina o resultado.** Nomeie o Papel beneficiado, o contexto e o que passa a ser possível. Dê à versão um nome que ajude a identificar a entrega.
2. **Escolha as Stories.** Inclua as capacidades que precisam chegar juntas. Reuse uma ficha compartilhada por mais de uma jornada. Registre as dependências, o trabalho manual que sustenta o percurso e os complementos que podem entrar depois.
3. **Escreva um aceite de ponta a ponta.** Dê a situação inicial, uma tarefa completa e o resultado que alguém consegue verificar. Mantenha os aceites específicos nas fichas das Stories.
4. **Apure o estado com evidência.** Em retrospectos, procure versões salvas, artefatos, testes e ações observadas no produto. Vincule a fonte e diga o que ela demonstra. Identifique separadamente capacidades verificadas, partes materializadas com aceite pendente, apoio manual ou por skill e trabalho proposto. Uma Story registrada e seu exemplo de aceite documentam a intenção. Registre uma release como entregue quando houver evidência do seu resultado de ponta a ponta. Use datas históricas onde houver fonte.
5. **Feche a passagem para a próxima versão.** Indique o menor teste que falta ou o refinamento que pode alterar o escopo. Preserve a diferença entre o que funciona e o que ainda depende de ensaio.

## Registre e confira

Use a base **Releases** e reaproveite fichas existentes. Registre nome, resultado esperado, critério de sucesso, estado e evidências. Em retrospectos, identifique o agrupamento como reconstrução e mantenha no corpo as lacunas de aceite. Relacione as jornadas cobertas e associe cada Story à versão que contém sua entrega. Use relações de dependência para referenciar capacidades de outra versão.

Para associar Stories à versão, consulte [Objetos e relações](../../docs/objetos.md), `node adl.mjs objetos --help` ou `adl_objects`. Ao mudar uma Story de Release, confira tanto a origem quanto o destino. Os vínculos **Story do primeiro ensaio** permanecem na Jornada como referência do cenário de teste. Consulte os status do projeto antes de classificar o andamento de cada Story.

No lote de objetos, crie a versão com `source: "releases"`, ID no formato `release-SLUG` e os campos `title`, `outcome`, `success` e `state` em `data`. Depois use `editar` na Story com o ID completo da Release em `data.release`. Para retirar a Story de uma versão, use `"none"` nesse campo.

Reabra a Release e confira as Stories no Story Map e em Camadas. Verifique o escopo, a Story compartilhada quando houver, a origem das evidências e os aceites pendentes. Entregue os links do retrospecto e explicite quais versões ou partes seguem em revisão.
