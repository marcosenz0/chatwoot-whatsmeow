# Conversas e continuidade do funil em 28/12/2026

## O que muda no painel

- A lista comum, a expandida e a conversa aberta exibem um, dois e três pontos imediatamente depois de “digitando”, em um ciclo de 1,2 segundo. Com movimento reduzido, os três pontos ficam visíveis. A indicação de gravação de áudio continua separada.
- Os cartões mostram somente o horário local da última mensagem pública do dia ou a data completa em dias anteriores. Ao passar o mouse, aparecem a data e a hora dessa mesma mensagem. Conversas sem mensagem pública ficam sem horário. A data de abertura foi preservada no banco e nos relatórios.
- A conta usa a ordem por mensagem pública mais recente. O servidor e o navegador usam `last_message_at` e o número da conversa para desempatar. Fixadas continuam no topo e as outras opções de ordenação continuam disponíveis. No histórico, mensagens recebidas fora de ordem são posicionadas pela data e pelo identificador sem forçar rolagem para o fim.
- Em português do Brasil, o cartão da origem mostra “Cliente de anúncio” e “Ver anúncio”. O título genérico e a ação usam as traduções compartilhadas de indicação de anúncio. O idioma segue o painel.
- Na inspeção da principal, 368 registros de vídeo tinham links para Reels e 142 para páginas de publicação. A resposta do exemplo era HTML com bloqueio de incorporação e sem vídeo direto nos metadados públicos. A página correspondente não estava conectada à conta do Chatwoot. O link externo foi mantido. Nenhum vídeo foi copiado, anexado ou cadastrado na biblioteca.

## Preparação e implantação

A versão de partida da aplicação era `fork-8c99c3adcd6cff8ed0a4cb0bbc5e90f605169759`. A rotina existente `Migration::BackfillConversationLastMessageAtJob` foi executada em lotes limitados a 100 registros, com limite superior explícito em cada execução. Esse procedimento usa a última mensagem pública da própria conta e só avança o campo quando a data está ausente ou é anterior. A configuração geral da principal usa tarefas em memória, por isso uma tarefa assíncrona iniciada por um processo curto pode terminar com ele. A conferência compara o campo de cada conversa com o máximo de `messages.created_at` das mensagens públicas, excluindo as atividades. Só depois da conferência foi habilitada a opção `last_message_sort`. O perfil administrador da principal que usava a ordem anterior passou a usar `last_message_at_desc`.

Na principal, a fila em memória podia perder trabalho quando o processo web terminava. Em produção, `EventDispatcherJob`, `WebhookJob` e `SendReplyJob` usam o Sidekiq nas filas existentes `critical`, `medium` e `high`. MX e MD já tinham o Sidekiq como padrão. As outras tarefas mantêm os respectivos adaptadores. O fluxo de mensagens recebidas no conector e suas tentativas internas por identificador foram preservados. Nenhuma regra do funil foi reescrita.

Os testes em ambiente local usaram dados sintéticos no Chrome com os componentes Vue e a folha de estilos do painel, inclusive a 390 px, com movimento reduzido, troca de idioma e eventos fora de ordem. No ensaio de troca em uma rede isolada do Swarm, o serviço temporário recebeu 400 requisições com sucesso, 234 na versão de partida e 166 na substituta.

## Procedimento para uma próxima atualização

1. Conferir imagem de origem, filas, sessões, capacidade para uma réplica adicional e compatibilidade dos esquemas. Guardar os identificadores e as configurações por instalação em local privado. Baixar a imagem aprovada antes de alterar os serviços.
2. Atualizar um serviço por vez com `start-first`, primeiro o Sidekiq e depois a aplicação. Validar o processo novo em paralelo com o antigo, na porta 7433 para o Sidekiq e em `/health` e `/api` para a aplicação. O teste de saúde inicial usa intervalo de dois segundos e o prazo de encerramento é de 60 segundos. Usar uma janela sem chamadas, publicação de Status ou mensagens recém-alteradas. Durante a troca web, disponibilizar os arquivos estáticos com nomes versionados de ambas as versões nas duas réplicas, sem sobrescrever os manifestos.
3. Monitorar as respostas públicas e a rota interna do conector durante a troca. Conferir a imagem efetiva antes de gravar a referência no EasyPanel. Conferir novamente depois. Validar a principal antes do MX e da MD. Uma publicação pelo painel pode recriar as opções do Swarm, então verificar a ordem de atualização e os testes de saúde a cada nova versão.
4. Em caso de falha, preservar o processo saudável e examinar as filas e os identificadores de entrega antes de qualquer nova tentativa. Uma reversão da aplicação deve usar o mesmo processo de sobreposição, com a versão anterior e sem restaurar bancos sobre mensagens novas. Reverter a imagem antiga na principal também retira a escolha explícita de Sidekiq para esses três trabalhos.


## Resultado da publicação

A [validação 52301623261](https://github.com/marcosenz0/chatwoot-whatsmeow/actions/runs/52301623261) passou com 720 testes do painel e 879 do Rails, lint dos arquivos selecionados, compilação e publicação da imagem. O ESLint registrou avisos sem erros. A imagem verificada nos seis serviços foi `fork-1eda7675559300ec77bc44bfa39cf93ba45a2784`, ID `sha256:16fc9910253400e5e93cb58600a68226577b0b6080c8005d42163dfabe5c3854`. As janelas abaixo vão do início da atualização do Sidekiq ao fim da atualização web, em horário de Brasília. As amostras públicas alternam entre `/health` e `/api` durante cada troca. As internas usam o endereço do serviço web durante a transição.

| Instalação | Janela em 28/12 | Respostas públicas HTTP 200 | Testes internos com sucesso | Conversas com horário divergente antes | Depois |
| --- | --- | ---: | ---: | ---: | ---: |
| chatwoot.marcoswt.com.br | 10:38:28 a 10:41:33 | 345/345 | 100/100 | 1.987 | 0 |
| chatwootmx.marcoswt.com.br | 10:42:49 a 10:44:43 | 263/263 | 100/100 | 93 | 0 |
| chatwootmd.marcoswt.com.br | 10:46:38 a 10:48:34 | 265/265 | 100/100 | 249 | 0 |

- A verificação final cobriu 2.557 conversas nas quatro contas. Foram conferidas também as três primeiras páginas de cada instalação via API autenticada, 225 cartões no total, com ordem correta, sem repetições entre páginas e sem diferenças em relação ao horário da última mensagem pública no banco.
- A versão anterior reproduziu a subida indevida de uma conversa com atividade administrativa recente. No Chrome, o painel compilado de cada instalação passou pelo mesmo cenário com dados sintéticos. Atividade interna, nota privada e evento antigo não moveram o cartão para o topo. Mensagem recebida e resposta enviada o moveram. O indicador de digitação sumiu quando a mensagem chegou. Os arquivos JavaScript e CSS conferidos nos três domínios coincidiram byte a byte com os da imagem.
- O Sidekiq tinha consumidores das três filas. Em cada instância, três trabalhos sintéticos foram enfileirados e retirados de uma fila isolada sem consumidor, sem execução. Os contadores de falhas e de trabalhos esgotados permaneceram nos valores iniciais. Não havia tentativas aguardando nem trabalhos na fila na leitura final.
- Entre o início e o fim da atualização da principal, o conector entregou oito notificações de mensagens, todas com HTTP 200, sem repetição. As oito entradas estavam gravadas. Houve também uma saída do funil com identificador do provedor. Nenhuma nova entrada de anúncio ocorreu nessa janela. Depois da troca, às 10:45, entrou um novo contato de anúncio na oferta de drenagem. O funil confirmou os seis primeiros envios com identificadores do provedor e os seis constavam como entregues no Chatwoot. A verificação foi feita apenas por leitura. Nenhuma mensagem de teste foi disparada para clientes.
- A conferência de 27 configurações do EasyPanel e 31 serviços do Swarm mostrou apenas as seis trocas de imagem e os ajustes operacionais da atualização. Os seis conectores WhatsApp e Telegram, suas sessões, as regras, os webhooks e os lotes de IA foram preservados. O MX pessoal permaneceu conectado. O Chatwoot oficial ficou fora da atualização.

## Limites observados

Não houve indisponibilidade nas amostras nem perda observada nas entradas da janela. A fila protege os trabalhos já enfileirados diante da troca do processo web. Falhas do Redis, indisponibilidade do destinatário e interrupções entre medições continuam possíveis. Um trabalho concluído pelo Sidekiq por si só não comprova que uma integração aceitou a solicitação.

Os registros anteriores e posteriores à troca incluem respostas 404 e 502 de destinos do n8n e 503 do destino da campanha de Natal. Não foram encontradas falhas de webhook para a oferta de drenagem da caixa verificada nesse período. As integrações externas foram mantidas sem alterações ou reenvio de eventos. O PostgreSQL já apresentava um aviso de divergência da versão de collation. Não foram alterados os índices nem a configuração de ordenação do banco.
