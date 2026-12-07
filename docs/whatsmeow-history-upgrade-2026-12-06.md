# Chatwoot 4.20.3 e sincronização do WhatsApp

## Interface e sincronização

- A dica de canal na barra lateral abre após 200 ms, metade do atraso da entrega inicial. O nome e o identificador ficam em linhas separadas. Telefones brasileiros preservam os dígitos recebidos e aparecem no formato `+55 63 99264-5568` ou `+55 63 9264-5568`.
- O painel distingue a janela automática da data de importação manual. Sincronizar e pausar usam apenas a ação correspondente, enquanto Salvar preferências aplica o período e a automação.
- A contagem em destaque representa registros de histórico processados pelo conector. O contador anterior de mensagens disponíveis incluía mensagens e atividades já existentes na caixa. A tela sinaliza falhas e solicitações sem resposta do WhatsApp.
- A auditoria da caixa principal da captura observou importação ativa configurada para sete dias e solicitações que ficaram sem resposta. O WhatsApp fornece histórico em lotes conforme disponibilidade. Os testes de início, pausa e salvamento usaram dados sintéticos.

## Adaptação do fork

- Base de produção anterior `10f60eae29b81d26ee9eb4cd8938ccbfce50bff1`. Incorporação de [Chatwoot 4.20.3](https://github.com/chatwoot/chatwoot/releases/tag/v4.20.3), commit oficial `bd8fd880b44165deb1e44b1e832764747929e88b`.
- O fork mantém os canais Whatsmeow e Telegram pessoal, pipelines, MarcoXIA, revisão de lotes, preferências de citação, recursos e campanhas Cloud com confirmação de consentimento. A imagem segue a base Docker oficial com FFmpeg usado pelo fork.
- O [ensaio de migração e a validação do fork](https://github.com/marcosenz0/chatwoot-whatsmeow/actions/runs/47713020511) partiram do esquema 4.18 implantado. Passaram 573 testes de frontend, 776 exemplos Rails, lint, compilação e publicação da imagem. O Chromium confirmou a dica em 437 ms no código 4.20.3, os controles de sincronização e o layout de 390 px.
- O `Dockerfile` na raiz agora coincide com `docker/Dockerfile` para manter compatíveis os fluxos do fork que ainda compilam pela raiz.

## Preparação da implantação

- As cópias PostgreSQL da principal, MX e MD foram exportadas separadamente em formato custom e validadas com `pg_restore -l`. As credenciais ficaram nos ambientes existentes.
- A primeira troca na principal usou uma imagem intermediária 4.18 com a interface nova. A janela de espera terminou durante a inicialização e a imagem anterior foi reposta. O HTTP 200 da principal foi confirmado às 20h14 no horário de Araguaína. A janela de verificação do pacote completo foi ampliada antes da nova tentativa.
- O Swarm adicionou metadados de arquitetura ao resolver o manifesto da imagem intermediária. Os comparativos de configuração tratam esses metadados como parte da referência de imagem.

## Publicação e conferência

- Imagem comum `fork-25a78d76e3fc1a6d6095853d66b096ce46c39bcc`. Manifesto `sha256:4e4f29421a185bf8ba2ff07383d310aceb86de079ff9a9220e31a1096e2b8ad3`. Image ID Linux AMD64 `sha256:2a0cbe0c0df3c8d8d82895bd73b3267fac810da3e32781adc15644f9854e7682`.
- A ordem foi principal, MX e MD. Cada par web/Sidekiq recebeu a mesma referência e manteve o pin no EasyPanel. Os três `/health` e `/api` responderam HTTP 200 na 4.20.3. O JavaScript e o CSS publicados tiveram hashes idênticos nas três origens.
- As 48 migrações foram verificadas em cada banco. As consultas autenticadas leram o estado do histórico de sete caixas Whatsmeow e consultaram pipelines, assistentes e lotes de revisão em quatro contas. Os assets publicados continham a interface nova.
- Foram comparadas 38 configurações Swarm e 34 registros no EasyPanel. A auditoria confirmou os seis pins da aplicação, as configurações existentes e os mesmos seis containers de integração. As impressões digitais das sessões WhatsApp e Telegram coincidiram antes e depois, inclusive os estados desconectados e o estado de erro Telegram pré-existente no MD.
- Os backups separados ficaram na VPS. O pin anterior dos aplicativos era `fork-10f60eae29b81d26ee9eb4cd8938ccbfce50bff1`. Um eventual retorno de imagem deve considerar as migrações 4.20.3 já aplicadas e manter as bases em uso.

## Correção da lista de mensagens e da dica de canal

- As conversas reportadas na principal continham 465 e 13 registros de mensagem, respectivamente. O endpoint de mensagens respondeu HTTP 200 com a primeira página de ambas. As verificações da publicação inicial cobriram as APIs e a interface de configurações. A lista de mensagens da conversa não foi aberta durante aquela validação.
- A mesclagem com a timeline de campanhas passou cada mensagem em `entry.message`, mas a seleção ainda buscava o ID no nome anterior. A referência inválida interrompia a renderização mesmo com seleção desativada. O componente agora usa o ID da mensagem da entrada em ambas as operações de seleção.
- Os links de canal usam a dica formatada do componente e dispensam o título nativo do navegador. Os links sem componente próprio mantêm o título.
- O [fluxo de validação da correção](https://github.com/marcosenz0/chatwoot-whatsmeow/actions/runs/47718182683) passou 573 testes de frontend, 776 exemplos Rails, lint, compilação e publicação. O Chromium reproduziu as duas timelines vazias na imagem anterior e conferiu a renderização das duas conversas na imagem publicada. Na conversa mais longa, rolar para cima carregou e exibiu a página anterior. Uma conversa em cada uma das instâncias MX e MD também exibiu as mensagens após a troca. Os testes de navegador interceptaram as escritas da interface.
- O teste de interface com o CSS do Chatwoot encontrou uma única dica em 219–222 ms, incluindo 390 px e temas claro e escuro. A verificação do componente confirmou a seleção por ID ao intercalar mensagens e campanhas.
- Principal, MX e MD receberam a imagem `fork-35bb2b53738a5cde840060c2560fc0e298b4ce78` no web e no Sidekiq. O manifesto tem digest `sha256:835c5c20386d185f7fd246225c88d0d2fc20b16216151e17f2606dcca4157993` e o Image ID é `sha256:f258354589fc7d26843758b4b7449d17e7a97332233149c7d8a66b3bf890af6b`.
- As três origens responderam HTTP 200 na versão 4.20.3 e serviram arquivos JavaScript e CSS com hashes iguais. A auditoria comparou 38 configurações no Swarm e 34 registros no EasyPanel. Os seis containers de integração e as impressões digitais das sessões permaneceram iguais durante a troca da imagem. Durante a partida dos serviços, houve respostas lentas e timeouts de webhooks na principal. A nova rodada de saúde retornou HTTP 200 nas três origens.
