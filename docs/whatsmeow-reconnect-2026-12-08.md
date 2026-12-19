# Recuperação dos conectores WhatsApp em 8 de dezembro de 2026

## Causa e correção

- Os conectores em produção anunciavam a versão Web `2.3000.1044834443`. O WhatsApp recusou a sessão na conexão com `Client outdated (405)`. O Chatwoot refletiu as caixas como desconectadas, e o endpoint do perfil da caixa 28 devolveu HTTP 422 por sessão indisponível.
- O conector consulta a versão Web publicada pelo WhatsApp antes de restaurar as sessões. A consulta tem limite de oito segundos. Se ela falhar, o conector registra o ocorrido e usa a versão integrada à biblioteca. O processo aplica o valor antes de criar clientes para evitar alterações concorrentes de configuração. Uma nova rotação de versão após a inicialização requer reinicializar o conector.
- O [gate do conector](https://github.com/marcosenz0/chatwoot-whatsmeow/actions/runs/48059861835) passou os testes Go do conector, HyperMeow e Meowcaller, detector de condições de corrida, vet, build Docker e publicação. A correção mantém a biblioteca e o esquema existentes.

## Publicação e verificação

- Principal, MX e MD rodaram a mesma imagem `whatsmeow-447ff1e85a3cdcf3f1cd377c264f5830dcc4f645`, manifesto `sha256:eab92a4aeb8dd6532818caf672092a31da25e67b177fe47372253f3ad396de19`. A auditoria de 31 serviços no Swarm conferiu que as alterações se limitaram à referência de imagem dos três conectores. As referências também foram persistidas no EasyPanel.
- Principal restaurou as caixas 15, 27 e 28. MX restaurou a caixa 1. MD restaurou a caixa 8. As cinco identidades de dispositivo continuaram iguais, sem novo pareamento. A caixa 10 da principal e a caixa 6 do MD já não tinham sessão pareada. As três caixas verificadas na principal e as caixas verificadas no MX e MD passaram a constar conectadas também no banco do Chatwoot.
- A consulta autenticada do perfil da caixa 28 passou de HTTP 422 para HTTP 200 com os campos de perfil e informações comerciais. Os logs dos conectores novos confirmaram a restauração das cinco sessões sem erro 405 no período observado. A validação usou apenas leituras.
- As cópias de recuperação das tabelas de sessão ficaram no servidor com acesso restrito e foram conferidas com `pg_restore -l`.
- A reconexão trouxe um pico de webhooks e o VPS apresentou contenção de CPU. Houve timeouts de entrega enquanto o Chatwoot processava a fila. A prioridade de CPU dos dois workers de fundo foi reduzida por menos de dois minutos e restaurada. A principal e o MD voltaram a responder HTTP 200, e o perfil da caixa 28 respondeu HTTP 200 novamente após a retomada.
- A conferência final observou a fila HTTP do MX vazia. As três instâncias responderam HTTP 200 em `/health` e devolveram os serviços de fila e dados como operacionais em `/api`. No recorte de webhooks observável, persistiram 367 de 367 registros do MX, 101 de 101 do MD e 136 de 143 da principal. Os sete IDs pendentes da principal não tinham entrada na fila de histórico consultada. O recorte mede somente os webhooks que chegaram aos logs durante a verificação.
