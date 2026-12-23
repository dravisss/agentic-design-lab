// Hipóteses exclusivas do ensaio de escala. O primeiro campo de cada família é
// a entrega. Objetivo e restrição são compartilhados pelas ações da família.
const scaleFamilies = [
  [
    [
      "1|conferir se a remessa chegou inteira|A conferência usa a remessa original como referência.|Contar arquivos recebidos|Localizar gravações ausentes|Distinguir reenvios de novas entrevistas|Conferir duração de cada áudio|Inspecionar arquivos corrompidos|Reconhecer formatos incompatíveis",
      "1|saber quais falas exigem revisão humana|A revisão automática não altera o áudio de origem.|Filtrar transcrições incompletas|Ouvir trechos com ruído|Marcar silêncio prolongado|Localizar mudanças de idioma|Revisar nomes próprios|Corrigir a identificação de quem fala",
      "3|decidir se vale a pena repetir o processamento|O diagnóstico precisa apontar o instante da gravação.|Estimar perda de áudio|Destacar palavras duvidosas|Sugerir cortes de espera|Comparar motores de transcrição|Detectar vozes sobrepostas|Examinar a confiança por trecho",
      "5|distribuir a revisão da coleta|A lista de pendências respeita os acessos do projeto.|Atribuir entrevista a uma revisora|Consultar fila da equipe|Devolver coleta para correção|Notificar responsável por falha|Registrar revisão de qualidade|Encaminhar dúvida ao entrevistador",
    ],
    [
      "1|reconstituir o contexto da resposta|A localização deve sobreviver à troca de visualização.|Buscar frase exata|Saltar para o minuto da fala|Voltar à pergunta anterior|Destacar a resposta inteira|Navegar entre ocorrências|Identificar o turno de fala",
      "2|situar o excerto no conjunto de entrevistas|O recorte selecionado mantém a referência à entrevista.|Ver posição na linha do tempo|Isolar falas do participante|Exibir pausas na transcrição|Acompanhar o texto durante o áudio|Comparar dois trechos lado a lado|Localizar o excerto no mapa",
      "4|fundamentar uma citação sem identificar a pessoa|A citação pública usa o pseudônimo do participante.|Copiar fala com referência|Ocultar dados pessoais no trecho|Revisar a versão anonimizada|Preparar nota de tradução|Recortar citação longa|Conferir alterações na citação",
      "3|descobrir interpretações alternativas para uma passagem|Toda sugestão é rastreável ao material original.|Buscar paráfrases da resposta|Sugerir trechos de contraste|Localizar negações próximas|Comparar a tradução com o original|Explicar uma referência ambígua|Rever o recorte sugerido",
    ],
    [
      "2|entender a disposição espacial dos temas|Mudanças de enquadramento preservam o conjunto de dados.|Centralizar o grupo selecionado|Ampliar uma região do mapa|Enquadrar todas as narrativas|Exibir legendas dos eixos|Localizar um ponto pelo código|Desempilhar pontos coincidentes|Alternar nomes e códigos|Restaurar o enquadramento inicial",
      "2|comparar a presença de diferentes perfis|O mapa informa quantas falas foram ocultadas pelo filtro.|Colorir pontos por origem|Filtrar por período da coleta|Destacar entrevistas de uma região|Isolar narrativas sem grupo|Comparar duas seleções|Inverter a seleção do mapa|Mostrar densidade por região|Fixar uma seleção de referência",
      "3|investigar relações que a posição dos pontos sugere|Uma proximidade no mapa não confirma uma relação causal.|Investigar um ponto isolado|Sugerir uma narrativa central|Examinar fronteiras entre temas|Explicar proximidade entre pontos|Testar outra métrica de distância|Comparar duas projeções|Listar vizinhas de uma narrativa|Sinalizar agrupamentos instáveis",
      "4|levar uma leitura do mapa para a síntese|A figura registra a versão da projeção e os filtros utilizados.|Salvar uma vista comentada|Criar legenda para a figura|Exportar mapa vetorial|Anexar recorte ao relatório|Descrever a figura para leitores de tela|Numerar pontos citados|Destacar um percurso de leitura|Pré-visualizar a figura impressa",
    ],
    [
      "4|dar uma estrutura ao argumento|A mudança de ordem mantém as citações no bloco de origem.|Criar seção temática|Reordenar parágrafos|Agrupar achados relacionados|Dividir uma seção extensa|Reutilizar estrutura de relatório|Gerar sumário navegável",
      "4|deixar claro o que fundamenta cada conclusão|Uma fonte retirada deve ficar assinalada onde foi citada.|Inserir chamada de citação|Localizar achados sem fonte|Verificar referências quebradas|Rever a lista de entrevistados|Anotar limitações da amostra|Separar evidência de interpretação",
      "3|revisar criticamente uma síntese preliminar|Toda alteração sugerida precisa de aceite explícito.|Sugerir resumo executivo|Identificar generalizações|Confrontar um achado com exceções|Sinalizar conclusões redundantes|Propor títulos para seções|Verificar coerência de termos",
      "5|chegar a uma versão comum da síntese|A autoria de cada revisão fica ligada à versão comentada.|Mencionar colega em comentário|Comparar revisões de texto|Resolver discordância editorial|Sinalizar trecho em revisão|Convidar leitora externa|Fechar versão para publicação",
    ],
  ],
  [
    [
      "1|encontrar rapidamente uma pesquisa em andamento|A lista mostra apenas projetos acessíveis à conta.|Buscar projeto pelo nome|Ordenar por última coleta|Fixar projeto frequente|Retomar projeto recente|Consultar descrição do estudo",
      "1|iniciar um estudo com o contexto correto|Um projeto novo não deve herdar respostas de outro estudo.|Criar projeto vazio|Duplicar configuração de coleta|Escolher idioma da pesquisa|Definir período do estudo|Nomear a primeira etapa",
      "5|distinguir projetos de equipes diferentes|A identificação da equipe permanece visível após a troca.|Filtrar por organização|Identificar a equipe proprietária|Alternar entre espaços de trabalho|Solicitar entrada em projeto|Localizar estudos compartilhados",
      "0|organizar o ciclo de vida do estudo|O arquivamento mantém as fontes para consulta autorizada.|Arquivar projeto concluído|Restaurar projeto arquivado|Registrar motivo de suspensão|Separar estudos de treinamento|Programar revisão de encerramento",
    ],
    [
      "5|controlar quem recebe um convite|Cada endereço pode ter apenas um convite ativo por projeto.|Convidar uma lista de e-mails|Reenviar convite expirado|Cancelar convite pendente|Acompanhar entrega de convites|Definir prazo de entrada|Corrigir endereço do convite",
      "5|delimitar responsabilidades|Cada permissão vale somente no projeto selecionado.|Separar coleta e análise|Conceder acesso de leitura|Limitar acesso à gravação|Designar revisora de relatórios|Transferir a gestão da pesquisa|Conferir permissões por função",
      "5|manter a continuidade durante mudanças de equipe|A saída de uma pessoa preserva a autoria de contribuições anteriores.|Redistribuir tarefas abertas|Substituir responsável pela coleta|Suspender acesso temporário|Listar colaboradores inativos|Restabelecer acesso suspenso|Revisar histórico de participação",
      "0|coordenar equipes em pesquisas distintas|As etiquetas de equipe não concedem permissões adicionais.|Criar grupos de trabalho|Vincular pesquisadores a regiões|Definir dupla de revisão|Consultar disponibilidade da equipe|Organizar escalas de coleta|Exportar relação de colaboradores",
    ],
    [
      "1|explicar a participação antes da gravação|O convite publicado reflete a versão aprovada do texto.|Editar saudação inicial|Informar duração estimada|Adicionar contato da pesquisa|Explicar uso das falas|Definir mensagem de conclusão|Visualizar convite no celular",
      "1|controlar o período de participação|Os horários seguem o fuso definido para a pesquisa.|Definir data de abertura|Agendar encerramento da coleta|Pausar novos convites|Reabrir período de participação|Limitar entrevistas simultâneas|Reservar horários de entrevista",
      "3|adaptar a conversa às respostas recebidas|A adaptação respeita o roteiro aprovado e pode ser desativada.|Configurar perguntas de aprofundamento|Limitar repetições automáticas|Definir temas a evitar|Ajustar tom da entrevistadora|Testar conversa com dados fictícios|Rever desvios do roteiro",
      "0|oferecer canais adequados a públicos distintos|Uma alternativa acessível deve manter as condições do consentimento.|Configurar entrevista por texto|Adicionar tradução do convite|Escolher voz de leitura|Autorizar resposta assíncrona|Preparar versão de baixo consumo|Testar navegação por teclado",
    ],
  ],
  [
    [
      "1|decidir se desejo participar|A gravação permanece desligada antes da confirmação.|Ler o objetivo da pesquisa|Identificar quem conduz o estudo|Consultar tempo previsto|Conferir destino da gravação|Recusar participação|Abrir política de privacidade",
      "1|entrar na conversa sem perder o convite|O convite identifica a pesquisa mesmo após uma tentativa interrompida.|Verificar validade do convite|Escolher idioma da conversa|Testar saída de som|Trocar dispositivo de entrada|Reabrir convite no navegador|Pedir ajuda para começar",
    ],
    [
      "1|controlar o ritmo da entrevista|A sessão mantém a última pergunta confirmada.|Pedir repetição da pergunta|Pular pergunta sensível|Interromper minha resposta|Concluir uma resposta|Solicitar mais tempo",
      "1|continuar falando após uma interrupção|O retorno à sessão não duplica as respostas recebidas.|Reconectar após queda de rede|Trocar de microfone durante a conversa|Confirmar envio da última resposta|Identificar falha de som|Retomar após ligação telefônica",
      "3|compreender melhor o que foi perguntado|O esclarecimento preserva o sentido da pergunta original.|Solicitar explicação de um termo|Pedir um exemplo de resposta|Reformular a pergunta em linguagem simples|Corrigir uma interpretação automática|Recusar uma pergunta complementar",
      "0|participar na modalidade mais confortável|A mudança de modalidade exige indicação visível do que está sendo registrado.|Alternar áudio e texto|Aumentar tamanho das legendas|Reduzir velocidade da fala|Consultar transcrição parcial|Desativar retorno de voz",
    ],
    [
      "1|saber se minha participação foi recebida|A tela só confirma o recebimento depois de salvar a resposta final.|Verificar envio das respostas|Encerrar uso do microfone|Consultar protocolo da entrevista|Rever o aviso final|Fechar sessão compartilhada",
      "0|acompanhar o uso da minha contribuição|A identificação da participação não revela respostas de outras pessoas.|Solicitar cópia da participação|Pedir retirada da gravação|Informar erro na entrevista|Cadastrar interesse nos resultados|Consultar prazo de retenção",
    ],
  ],
  [
    [
      "1|construir uma sequência clara de perguntas|O roteiro publicado conserva a ordem das perguntas aprovadas.|Criar bloco de abertura|Adicionar pergunta livre|Reordenar tópicos do roteiro|Duplicar bloco de perguntas|Dividir uma pergunta composta|Finalizar roteiro com agradecimento",
      "1|ajustar o percurso a cada participante|Toda ramificação termina em uma etapa válida.|Definir pergunta obrigatória|Pular bloco por condição|Configurar resposta de escolha|Testar caminhos alternativos|Detectar ciclos no roteiro|Rever questões sem destino",
      "3|reduzir vieses no instrumento de pesquisa|As sugestões ficam separadas do texto original até a revisão.|Detectar perguntas indutivas|Sugerir formulação neutra|Revisar termos ambíguos|Estimar duração do roteiro|Identificar questões redundantes",
      "5|validar o roteiro antes de publicar|A equipe consegue recuperar a versão aplicada em cada entrevista.|Compartilhar roteiro para leitura|Comentar uma pergunta|Comparar versões do roteiro|Aprovar bloco revisado|Congelar roteiro da rodada",
    ],
    [
      "1|preparar uma seleção consistente para análise|O lote inclui apenas as entrevistas explicitamente selecionadas.|Marcar entrevistas em sequência|Filtrar entrevistas por canal|Selecionar apenas gravações completas|Excluir entrevistas de teste|Salvar seleção como lote|Rever itens fora do lote",
      "1|controlar o envio ao processamento|O envio repetido do mesmo lote não cria tarefas duplicadas.|Estimar créditos do lote|Confirmar tamanho da fila|Enviar entrevistas em blocos|Suspender tarefas pendentes|Retomar lote interrompido|Cancelar envio antes do início",
      "3|detectar problemas antes de interpretar os dados|Todo alerta identifica a entrevista afetada.|Localizar respostas muito curtas|Detectar transcrições idênticas|Revisar divergências de idioma|Identificar gravações truncadas|Separar entrevistas fora do tema|Inspecionar erros de segmentação",
      "5|dividir a conferência com outras pessoas|A revisão preserva a seleção e o histórico do lote.|Distribuir lote por revisora|Reservar entrevistas para conferência|Consultar revisão de uma colega|Sinalizar divergência de classificação|Devolver lote incompleto|Consolidar revisões do lote",
    ],
    [
      "2|reconhecer lacunas na amostra|Cada entrevista entra uma única vez no total de participantes.|Medir participação por região|Contar respostas por pergunta|Ver distribuição por perfil|Comparar períodos de coleta|Isolar entrevistas sem narrativas",
      "2|entender como a coleta virou material de análise|Cada indicador informa a base utilizada no cálculo.|Calcular falas por entrevista|Ver taxa de processamento|Comparar duração e volume de falas|Identificar entrevistas sem tema|Inspecionar valores ausentes",
      "4|explicar os limites de interpretação da pesquisa|Os indicadores publicados conservam o filtro de origem.|Exportar quadro da amostra|Registrar critérios de exclusão|Incluir data de corte|Descrever grupos sub-representados|Anexar memória de cálculo",
      "0|decidir onde aprofundar a coleta|As projeções ficam identificadas como estimativas.|Definir metas por perfil|Simular inclusão de entrevistas|Projetar esforço de coleta|Sinalizar queda de participação|Revisar metas após nova rodada",
    ],
  ],
  [
    [
      "2|organizar falas por afinidade|A composição original continua acessível após uma alteração manual.|Criar grupo a partir da seleção|Renomear tema emergente|Mover fala entre grupos|Mesclar grupos semelhantes|Dividir um grupo heterogêneo|Separar narrativas sem afinidade|Desfazer reorganização manual",
      "2|avaliar a consistência de um tema|Cada medida identifica as narrativas consideradas.|Medir dispersão do grupo|Inspecionar falas periféricas|Comparar tamanho dos grupos|Listar entrevistas por grupo|Destacar temas sobrepostos|Filtrar grupos pequenos|Examinar termos frequentes",
      "3|testar outra interpretação das afinidades|A versão sugerida fica separada do agrupamento em uso.|Sugerir nomes para temas|Recalcular grupos por similaridade|Testar outro número de grupos|Sugerir temas intermediários|Explicar fronteira de um grupo|Revisar justificativa de associação",
      "5|conciliar interpretações da equipe|A comparação mantém a autoria de cada hipótese.|Propor divisão de um tema|Votar em nomes de grupos|Comentar uma associação|Registrar discordância sobre um grupo|Comparar agrupamentos de analistas|Publicar agrupamento revisado",
    ],
    [
      "2|ler o mesmo conjunto por ângulos diferentes|A seleção é mantida ao mudar de perspectiva.|Sincronizar mapa e tabela|Comparar rede e dispersão|Ordenar grupos por volume|Colorir narrativas por sentimento|Destacar falas sem classificação|Alternar escala absoluta e relativa|Fixar os filtros das duas vistas",
      "2|investigar diferenças entre recortes|Os dois recortes exibem o tamanho de suas amostras.|Comparar regiões da pesquisa|Contrastar períodos de coleta|Separar participantes por função|Comparar entrevistas longas e curtas|Ver variação de sentimento|Isolar padrões exclusivos|Examinar interseção de recortes",
      "3|avaliar explicações para as diferenças observadas|Toda hipótese conserva os dois recortes de referência.|Sugerir fatores de contraste|Buscar exceções ao padrão|Reavaliar sentimento ambíguo|Verificar uso de ironia|Identificar termos polarizadores|Confrontar leitura automática e manual|Comparar explicações alternativas",
      "4|documentar o contraste encontrado|A publicação conserva as escalas e legendas escolhidas.|Salvar comparação de perspectivas|Exportar vistas lado a lado|Incluir ressalva metodológica|Vincular evidências de contraste|Destacar mudança entre períodos|Escrever leitura das diferenças|Inserir comparação em apêndice",
    ],
    [
      "2|entender como dois conceitos se conectam|Uma ligação mantém as referências a suas duas extremidades.|Selecionar um conceito na rede|Seguir conexões diretas|Isolar vizinhança de um nó|Examinar direção de uma ligação|Destacar caminho entre conceitos|Ocultar nós desconectados",
      "2|conferir a força de uma associação|A frequência de menções é apresentada separadamente do número de fontes.|Contar menções da relação|Filtrar ligações por frequência|Identificar entrevistas independentes|Inspecionar uma afirmação|Ver falas que contradizem a ligação|Distinguir associação e causalidade",
      "3|questionar uma hipótese de relação|A interpretação automática é identificada como proposta.|Sugerir relações indiretas|Rever conceitos equivalentes|Detectar ciclos na rede|Testar sentido inverso|Identificar fatores intermediários|Explicar origem da conexão",
      "5|produzir uma rede revisada em conjunto|As versões anteriores da rede permanecem disponíveis.|Propor nova ligação|Contestar vínculo sem evidência|Solicitar revisão de um conceito|Aprovar mapeamento de termos|Anotar hipótese concorrente|Compartilhar subgrafo comentado",
    ],
  ],
  [
    [
      "1|começar pelo ponto correto|A página inicial preserva o destino do convite.|Reconhecer o ambiente de pesquisa|Escolher idioma da entrada|Localizar ajuda de acesso",
      "0|usar a entrada em diferentes dispositivos|A interface continua utilizável sem mouse.|Ampliar texto de entrada|Navegar pelos atalhos de teclado|Consultar requisitos do navegador",
    ],
    [
      "1|chegar à área de acesso pelo endereço salvo|O atalho mantém o projeto vinculado sem expor credenciais.|Retomar acesso por favorito|Reconhecer redirecionamento de entrada|Atualizar endereço salvo|Recuperar destino do convite",
    ],
    [
      "1|receber o convite na conta certa|O envio depende de um endereço válido.|Revisar e-mail digitado|Corrigir domínio do e-mail|Trocar conta sugerida|Confirmar endereço de destino",
      "0|resolver uma demora no recebimento|A solicitação evita revelar a existência de contas de terceiros.|Consultar prazo de entrega|Repetir envio do link|Informar mensagem não recebida|Abrir orientações sobre spam",
    ],
    [
      "1|entrar com um link válido|O link é pessoal e vale para uma única confirmação.|Identificar link já usado|Solicitar novo link expirado|Confirmar conta no navegador|Retomar acesso interrompido",
      "0|evitar deixar uma sessão aberta por engano|A escolha de dispositivo compartilhado não é permanente.|Escolher sessão temporária|Rejeitar acesso em outra conta|Consultar dispositivo da sessão|Sair antes de abrir o projeto",
    ],
    [
      "1|compreender as condições antes de prosseguir|O aceite registra a versão integral apresentada.|Identificar versão dos termos|Ler condições de privacidade|Recusar termos atualizados",
      "0|consultar compromissos depois da entrada|O histórico distingue versões aceitas e pendentes.|Baixar termos aceitos|Consultar data do aceite|Comparar mudanças nos termos",
    ],
    [
      "1|manter meus dados atualizados|Os dados privados permanecem fora da ficha pública.|Corrigir nome de exibição|Rever endereço cadastrado|Escolher idioma da conta|Ajustar meu fuso horário",
      "5|controlar como apareço para a equipe|A prévia corresponde aos dados visíveis aos colaboradores.|Adicionar foto de perfil|Remover imagem pessoal|Editar apresentação profissional|Visualizar perfil como colega",
    ],
  ],
  [
    [
      "0|estimar o custo de uma pesquisa|A estimativa mostra moeda e intervalo de cobrança.|Comparar mensalidade e anuidade|Calcular custo por entrevista|Consultar limite de armazenamento|Simular consumo de créditos",
      "5|escolher uma assinatura para o grupo|O quadro identifica os limites de cada plano.|Conferir vagas de colaboração|Ver recursos para equipes|Comparar permissões administrativas|Consultar opções de suporte",
    ],
    [
      "0|evitar uma contratação incorreta|A última revisão mostra o total antes de confirmar.|Revisar período contratado|Conferir valor do desconto|Corrigir dados de cobrança|Voltar à seleção de plano",
      "0|acompanhar a confirmação do pagamento|Um pagamento pendente não é exibido como confirmado.|Acompanhar pagamento pendente|Consultar motivo de recusa|Retomar contratação interrompida|Baixar comprovante de assinatura",
    ],
    [
      "0|planejar a próxima cobrança|O valor previsto leva em conta o ciclo vigente.|Consultar data de renovação|Atualizar meio de pagamento|Conferir histórico de faturas|Baixar segunda via da fatura",
      "5|antecipar o impacto de uma mudança para a equipe|As condições atuais continuam válidas até a data indicada.|Comparar plano atual e proposto|Estimar custo de novas vagas|Agendar redução de plano|Revisar acessos após mudança",
    ],
    [
      "0|reconciliar uso e saldo do projeto|Cada movimentação identifica quantidade e origem.|Filtrar créditos por período|Conferir saldo após recarga|Separar bônus e compras|Localizar estorno no extrato",
      "0|prever quando será preciso comprar créditos|As projeções distinguem consumo confirmado e reserva.|Estimar saldo após processamento|Consultar validade dos bônus|Configurar alerta de saldo baixo|Ver créditos reservados",
      "5|distribuir o orçamento entre equipes|Cada transferência preserva o saldo total da organização.|Definir cota de um projeto|Rever consumo por equipe|Solicitar reforço de créditos|Transferir saldo entre projetos",
    ],
  ],
];
const scaleCases = [
  "De dez gravações enviadas, uma falhou. O resumo identifica as nove recebidas e a pendência pelo nome original.",
  "Depois de revisar um trecho, ainda consigo ouvir a mesma passagem no arquivo sem correções.",
  "Ao selecionar um alerta de qualidade, consigo ouvir o instante que motivou a sinalização.",
  "Uma revisora sem acesso à entrevista não recebe a tarefa nem tem acesso ao áudio.",
  "Ao trocar da leitura para o áudio, reencontro a resposta na mesma posição da entrevista.",
  "Quando abro outra perspectiva, o código do trecho ainda me leva à mesma entrevista.",
  "Ao abrir a prévia pública, vejo o pseudônimo no lugar do nome da pessoa entrevistada.",
  "Consigo abrir a fala original ao lado da sugestão e rejeitar a interpretação sem alterar a fonte.",
  "Depois de navegar pelo mapa, o total de falas e a seleção inicial continuam recuperáveis.",
  "Ao selecionar 12 de 40 falas, o mapa mostra 12 em foco e informa que as outras 28 ficaram de fora.",
  "Ao examinar dois pontos próximos, consigo conferir as falas sem que a interface conclua que uma causou a outra.",
  "Quando reabro a figura depois de mudar o mapa, encontro os filtros e a versão usados na publicação.",
  "Ao mover um bloco de texto, suas referências continuam ligadas ao mesmo achado.",
  "Uma entrevista removida deixa um aviso no lugar da citação afetada.",
  "Ao dispensar a sugestão de redação, recupero o parágrafo sem alterações.",
  "Depois de uma nova edição, consigo abrir a versão que recebeu o comentário e identificar sua autora.",
  "Uma pesquisa restrita a outra equipe fica fora dos resultados, mesmo quando procuro seu título exato.",
  "O novo estudo abre com a configuração escolhida e nenhuma entrevista coletada.",
  "Ao trocar entre dois projetos de mesmo nome, reconheço a organização responsável por cada um.",
  "Uma entrevista arquivada continua acessível pelo histórico aos responsáveis pela guarda.",
  "Ao tentar convidar duas vezes a mesma pessoa, encontro apenas um convite válido.",
  "Uma pessoa com acesso de leitura ao estudo A não recebe acesso ao estudo B.",
  "Depois da saída de uma analista, suas contribuições continuam com o crédito original.",
  "Uma pesquisadora adicionada a uma escala continua com os mesmos acessos que tinha antes.",
  "Ao testar o link enviado ao participante, encontro a última versão publicada e nenhuma edição pendente.",
  "Uma pessoa em outro fuso vê o mesmo instante de início convertido para seu horário local.",
  "Ao desativar a adaptação no teste, recebo as perguntas na ordem definida no roteiro.",
  "Ao alternar para a participação por texto, encontro as mesmas condições de consentimento.",
  "Antes da confirmação, o indicador de gravação do dispositivo permanece inativo.",
  "Após interromper a preparação, reabro o convite e encontro o mesmo nome de projeto.",
  "Depois de uma pausa, consigo reconhecer qual pergunta estava em andamento.",
  "Após a reconexão, a última resposta confirmada aparece uma única vez.",
  "A pergunta original continua disponível para comparação depois de um esclarecimento.",
  "Ao mudar de modalidade, reconheço qual conteúdo será registrado antes de prosseguir.",
  "Se a rede falhar no último envio, vejo uma pendência em vez de uma confirmação de recebimento.",
  "O protocolo da minha entrevista permite consultar apenas a minha participação.",
  "Na simulação do roteiro aprovado, cada pergunta aparece em sua posição prevista.",
  "Ao testar uma opção que pula um bloco, chego à pergunta prevista sem retornar à anterior.",
  "Uma sugestão descartada deixa a redação da pergunta intacta.",
  "Ao consultar uma entrevista antiga, recupero o roteiro usado naquela data.",
  "Após excluir um teste de uma seleção de seis entrevistas, encontro cinco itens na fila de envio.",
  "Uma segunda tentativa de envio mantém apenas uma tarefa por entrevista.",
  "Abro o alerta e encontro a entrevista sinalizada, com o trecho relevante em destaque.",
  "Ao compartilhar o lote, a colega recebe a mesma lista de entrevistas e consegue consultar revisões anteriores.",
  "Uma entrevista com doze falas contribui com uma única pessoa no total da amostra.",
  "Ao restringir o período, o denominador das métricas passa a considerar somente o intervalo escolhido.",
  "Depois que a coleta continua, a edição já publicada preserva os totais da data de corte.",
  "Uma simulação com mais dez entrevistas não muda o total efetivamente coletado.",
  "Ao retornar à versão anterior, reencontro cada narrativa no grupo em que estava.",
  "Consigo confrontar a contagem do grupo com a lista de falas que compõem a medida.",
  "Depois de testar outra classificação, ainda posso acessar o agrupamento em uso.",
  "Ao rever duas propostas, identifico qual analista assinou cada uma.",
  "Uma seleção de oito pontos no mapa corresponde às mesmas oito falas na outra perspectiva.",
  "Ao comparar dois recortes de tamanhos diferentes, vejo ambos os totais junto às respectivas medidas.",
  "Ao abrir uma hipótese salva, recupero as duas amostras que embasaram a interpretação.",
  "Na figura exportada, os intervalos e as cores correspondem aos recortes comparados.",
  "Ao abrir uma ligação, reconheço os conceitos de origem e destino mesmo depois de reorganizar a rede.",
  "Três menções vindas da mesma entrevista contam como três menções e uma fonte.",
  "Depois de recusar uma sugestão automática, a rede validada segue intacta.",
  "Ao revisar a rede, consigo recuperar as ligações existentes antes da última aprovação.",
  "Após concluir a entrada, chego ao estudo indicado no convite.",
  "Usando apenas o teclado, alcanço a ação principal e identifico o elemento em foco.",
  "Um atalho salvo leva ao projeto correto e não apresenta dados privados na tela de entrada.",
  "Um endereço sem domínio é indicado para correção antes de qualquer tentativa de envio.",
  "A orientação de entrega é a mesma para endereços cadastrados e desconhecidos.",
  "Ao reutilizar um link já confirmado, recebo orientação para solicitar outro.",
  "Ao voltar a um dispositivo compartilhado depois de sair, preciso iniciar uma nova sessão.",
  "Ao revisar meu consentimento, encontro a versão e a data que confirmei.",
  "Uma atualização ainda pendente permanece separada dos termos aceitos anteriormente.",
  "Depois de salvar os dados, a visualização da equipe continua sem as informações privadas.",
  "A prévia e a ficha exibida aos colegas mostram os mesmos campos públicos.",
  "Ao alternar o ciclo de cobrança, o cálculo exibe o valor e a unidade de tempo correspondentes.",
  "Consigo identificar quantas pessoas cada plano permite adicionar ao projeto.",
  "Antes da confirmação, o total corresponde ao ciclo escolhido e aos descontos aplicados.",
  "Durante a espera pelo pagamento, a compra permanece pendente e não há cobrança adicional.",
  "Uma alteração prevista para o mês seguinte é distinguida do valor já faturado.",
  "Ao agendar a mudança, a equipe conserva os recursos do ciclo vigente até a data informada.",
  "Uma recarga de cem créditos produz um único lançamento positivo de cem no extrato.",
  "Uma reserva de trinta créditos aparece separada dos créditos já utilizados.",
  "Uma transferência de vinte créditos entre dois projetos conserva o saldo total da organização.",
];
function scaleStories() {
  let family = 0;
  return scaleFamilies.flatMap((journey, j) =>
    journey.flatMap((families, s) => {
      const p = paths[j],
        step = p[5][s],
        screen = sid(step[0]).id;
      return families.flatMap((line, f) => {
        const example = scaleCases[family++];
        const [r, why, rule, ...titles] = line.split("|");
        return titles.map((title, i) => {
          const action = title[0].toLowerCase() + title.slice(1);
          return {
            id: "sim-" + [j, s, f, i].join("-"),
            j,
            s,
            title,
            description:
              "Como " + p[2] + ", quero " + action + " para " + why + ".",
            rule,
            accept: example,
            tech: step[7],
            screen,
            release: r === "0" ? "none" : "r" + r,
            simulated: true,
          };
        });
      });
    }),
  );
}
