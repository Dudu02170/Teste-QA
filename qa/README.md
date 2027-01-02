# Migração do exercício para JavaScript + Selenium
O arquivo main.py é um exercício de automação de um site externo, não um back-end próprio.
Esta suíte adiciona um Page Object em JavaScript, esperas explícitas e asserções, mantendo o Python original.
```sh
cd qa
npm install
npm test
```
Requer Node.js 22+ e Chrome. Trinta e dois cenários executam em uma fixture HTML local controlada: busca de Manaus com nome/nota/preço, ordenação, ausência de resultado, buscas consecutivas e substituição assíncrona de resultados.
A URL qa/fixtures/hotels.html?delay=250 mantém os cartões anteriores por 250 ms antes de substituir o resultado e sinaliza aria-busy durante a busca. O teste usa as esperas do Page Object, sem sleep fixo no cenário, e verifica conclusão, estado vazio e recuperação. O atraso é da fixture; não simula nem mede uma integração de rede real.
**A fixture valida a nova infraestrutura de automação. Ela não comprova o funcionamento do Trivago nem executa o main.py.**
Para adaptar ao site real, forneça os seletores verificados à classe HotelsPage. Os atributos data-testid da fixture não são alegados como existentes no Trivago. Não há integração real agendada.
JUnit e evidências nas falhas em reports/. GitHub Actions executa a fixture. Nenhuma reserva é feita.

## QA-TQA-001 — Ordem selecionada divergente dos cartões
Na versão `21df1ad`, escolher Recomendados depois de Avaliação mantinha a ordem por nota. Uma nova busca fazia o inverso: mantinha Avaliação selecionada, mas mostrava a ordem recomendada. O defeito foi reproduzido com o script real da fixture.

A renderização agora ordena uma cópia dos resultados, preservando a sequência recomendada e aplicando a opção atual após cada busca. O Page Object oferece `sortByRecommended`. Três regressões Selenium cobrem alternância repetida com preservação de nome/nota/preço, novas buscas atrasadas/estado vazio com a ordem selecionada e ordenação sem hotéis. Os cinco testes anteriores permanecem ativos.

Esta correção melhora a fixture do exercício e sua automação; não altera nem valida o Trivago real ou o Python original. O atraso continua somente local, sem serviço externo. Evidência final e logs do Actions devem ser conferidos no PR #1.


## QA-TQA-002 — Destino vazio pode deixar Page Object esperando uma busca não enviada
Com campo required vazio, o formulário não submete nem substitui os resultados; a espera do Page Object podia terminar em timeout, após limpar a consulta. Tipos não textuais também chegavam ao WebDriver sem diagnóstico útil.

search agora exige string não vazia após trim antes de tocar o driver. Erro TypeError explícito mantém consulta, ordenação e cartões anteriores. Strings válidas têm somente espaços externos removidos; destino sem hotéis continua retornando empty, sem ser confundido com argumento inválido. Não altera required, fixture, esperas ou asserções anteriores.

Dois cenários novos (10 no total): oito argumentos inválidos preservam todo o DOM consultado e permitem busca válida depois; espaços externos com busca atrasada, estado vazio e recuperação. Os oito anteriores permanecem. Sintaxe e reprodução isolada do método real com driver adaptado verificadas localmente; evidência Selenium/logs no PR #1/Actions. Fixture local, sem Trivago, main.py, reserva ou serviço externo. Executar cd qa && npm install && npm test.

## QA-TQA-003 — Ordenação durante busca aceita estado antigo redesenhado
Reconfirmado no método real de 48e8352 com driver adaptado: após substituir cartões pela ordenação, search aceitava resultados visíveis mesmo com a busca pendente. Apenas staleness não prova que a busca terminou. Não é evidência de Trivago ou de rede real.

O Page Object agora espera também a ausência do seletor busy, por padrão #results[aria-busy="true"], antes de aceitar cartões ou estado vazio. O seletor pode ser fornecido junto aos demais ao adaptar a uma página verificada; sem sinal correspondente permanece somente o contrato anterior de substituição/visibilidade. Fixture, required, ordenação e main.py não foram alterados.

Dois Selenium novos, total 12, preservando os dez anteriores: hotéis→vazio e vazio→hotéis com ordenação enquanto a busca está ocupada. O teste retém somente o callback de setTimeout de 250 ms da fixture, redesenha pelo select real, verifica que a Promise permanece pendente por 600 ms (mais de um intervalo de polling) e então libera a conclusão. Confere estado final, aria-busy=false, consulta, seleção e dados. Controle temporal é somente da fixture local; sem backend Java, serviço externo, reserva ou execução de main.py/Trivago. Verificação isolada antes/depois e sintaxe aprovadas; logs/resultado integral no PR #1/Actions.

## QA-TQA-004 — Busca antiga publica resultado sobre a consulta mais recente
Reconfirmado na fixture de 5f6209d: cada submit agendava callback sem identidade. Concluir uma busca antiga liberava aria-busy com a nova ainda pendente; se terminasse depois, substituía o resultado mais recente. Reprodução local do script real confirmou Manaus sobrescrevendo o vazio de Cidade inexistente.

A fixture agora associa uma versão a cada submissão e só a mais recente pode publicar rows/encerrar aria-busy. Não cancela requests de rede: não existe rede nessa fixture. Mantém seleção de ordenação, validação required, dados dos hotéis e Page Object.

Duas novas regressões Selenium, total 14, mantêm os 12 anteriores: callback antigo termina primeiro sem publicar/liberar busy; callback antigo termina depois sem substituir vazio atual. Usam formulário/select reais e fila explícita que retém somente os callbacks de 250 ms; liberação controlada em ambas as ordens, sem sleep fixo ou chamada de funções internas. Recuperação via Page Object confere nome/nota/preço e ordenação. Adaptadores, dependências e main.py permanecem intactos. Sintaxe/diff e reprodução local aprovados; resultado/logs no Actions/PR #1.

Limites: melhoria do exercício e fixture local, sem teste do Trivago, backend Java, reservas, requests reais ou serviço externo. Não implementa protocolo de concorrência no Page Object nem comprova cancelamento externo. Branch qa/test-automation, PR #1 em rascunho para revisão, fora da main e sem merge/force-push.

## QA-TQA-005 — Coleta aceita cartão antigo enquanto uma busca está ocupada
Reconfirmado no método real de 3082bf9 com driver mínimo: firstHotel lia nome/nota/preço de cartão visível mesmo com aria-busy=true. Também aguardava o timeout de cartão quando a pesquisa terminava legitimamente vazia. Agora espera ausência do seletor busy, recusa vazio visível com Error “Nenhum hotel disponível no resultado atual.” e repete a leitura completa apenas em StaleElementReferenceError. Demais erros propagam. Nova busca detectada durante a leitura exige nova espera. Formato name/rating/price e seletores configuráveis preservados.

Dois novos Selenium (16 no total, mantendo os 14 anteriores) retêm somente o callback local de 250 ms: coleta permanece pendente durante hotéis→vazio e vazio→hotéis, inclusive com ordenação redesenhando dados antigos; conclusão confere erro vazio explícito ou hotel completo, seleção/consulta/busy e recuperação. O teste observa ambas as Promises e libera a fixture no finally. A prova de não conclusão usa 600 ms como nos cenários anteriores; não é sleep para aceitar o sucesso. Fixture, adaptadores, suporte, dependências e main.py intactos.

Verificação isolada do método real antes/depois e sintaxe/diff locais; conferir resultado/logs no Actions/PR #1 antes de declarar aprovado. Sem runtime/site Trivago, backend Java, rede, reserva ou dados reais. O seletor busy deve representar o sinal de uma página real previamente verificada; sem esse sinal, não há garantia sobre carregamento não exposto no DOM. Não sincroniza chamadas concorrentes de search nem oferece snapshot atômico do DOM. Mesma branch qa/test-automation e PR #1 em rascunho, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## QA-TQA-006 — Formulário nativo diverge da validação de destino
Reconfirmado em 48a60f9: o Page Object já recusa texto vazio após trim, mas o formulário da fixture compara o destino bruto. Digitar espaços externos gera falso vazio; whitespace-only satisfaz required e dispara pesquisa. O script real isolado reproduziu ambos, com adaptadores mínimos (não navegador/site real).

Correção somente na fixture: trim para comparar destino, mantendo texto digitado; whitespace-only informa validade customizada antes de incrementar a versão da pesquisa ou alterar resultados/busy. Digitação posterior limpa o erro e permite submit válido; required original continua ativo. Consulta inválida não cancela uma busca válida já pendente. Page Object, dados dos hotéis, ordenação e main.py não mudam.

Dois Selenium novos, 18 no total, mantendo os 16 anteriores intactos. Exercitam formulário nativo com espaços/maiúsculas, erro/recuperação e resultado anterior preservado; submissão inválida durante callback retido conserva busy/resultado e permite concluir a busca válida. O segundo reutiliza o controle temporal local existente e a observação de 600 ms, sem sleep para aceitar sucesso. Nome/nota/preço, seleção e estado final continuam conferidos; callbacks liberados em finally. Sintaxe e sondagem do script real verificadas; resultado integral/logs devem ser conferidos no Actions/PR #1.

Limites: melhora o exercício e sua fixture local, sem Trivago, backend Java, requests reais, reservas, dados reais ou serviços novos. Validação nativa conferida somente no Chrome do CI; não prova comportamento de outros navegadores. Não é correção do site real ou do Python original. Mesma branch qa/test-automation, PR #1 em rascunho e fora da main; sem merge/force-push. Executar cd qa && npm install && npm test.

## Limpar a busca na fixture local
O botão Limpar busca usa reset nativo para esvaziar o destino e remover cartões/estado vazio, limpa o erro customizado e devolve foco ao destino. Mantém required e a ordenação escolhida. Se houver callback local pendente, incrementa a versão da pesquisa para que ele não restaure resultados nem encerre uma consulta nova. Não cancela requisição de rede, pois a fixture não faz rede.

Aceitação: limpar hotéis, resultado vazio ou destino inválido restaura estado inicial e permite pesquisar novamente com dados completos. Limpar durante atraso controlado remove busy; conclusão antiga antes/depois de nova consulta não publica cartões nem libera busy da consulta nova. Dois Selenium novos, 20 previstos, mantendo os 18 anteriores, Page Object, suporte/adaptadores/dependências e main.py intactos. Usam formulário/reset/select reais, callbacks locais retidos pelo helper existente e foco/validade no Chrome. Sintaxe e sonda do script real isolado aprovadas; conferir Actions/logs antes de declarar aprovado.

Limites: exercício/fixture local, sem Trivago, backend Java, reserva ou serviços externos. A limitação anterior de Promise pendente após limpeza é tratada em QA-TQA-007 abaixo; os cenários desta seção continuam usando o formulário nativo. Sem garantia de comportamento em outros navegadores. Mesma branch qa/test-automation, PR #1 em rascunho, fora da main e sem merge/force-push.

## Ordenação por menor preço na fixture
A opção Menor preço ordena numericamente uma cópia dos resultados; recomendação e avaliação mantêm as ordens anteriores. O Page Object oferece sortByLowestPrice com o seletor configurável existente. Seleção permanece após nova busca, vazio e limpeza, sem alterar o catálogo ou o protocolo de busca/espera.

Aceitação: dois Selenium novos, 22 previstos com os 20 anteriores intactos. Um hotel fictício de R$ 199,90/nota 7,5 é acrescentado somente nesses cenários, distinguindo preço de avaliação e recomendação. Conferem todos os dados/ordens, catálogo preservado, vazio/limpeza/reconsulta e pesquisa/coleta pendentes com callback local retido, liberado em finally. Suporte, dependências e main.py intactos. Resultado/logs no Actions/PR #1 antes de declarar aprovado.

Limites: ampliação do exercício/fixture local, sem Trivago, rede, reserva, backend Java, serviço ou dado real. Esperas usam sinais da fixture; não valida seletores de um site externo nem concorrência entre chamadas do Page Object. Mesma branch qa/test-automation/PR #1 em rascunho, fora da main.

## QA-TQA-007 — Limpeza encerrava a UI mas deixava pesquisa/coleta em timeout
Reconfirmado em c6fb383: reset remove cartões/vazio e libera busy, enquanto search e firstHotel continuam esperando um estado terminal que já não existe. O método search real com driver mínimo isolado reproduziu a espera sem conclusão; não é evidência de site real.

A fixture mantém data-reset-version no contêiner de resultados e incrementa somente ao limpar. Marca data-search-state=cleared até o próximo submit válido. O Page Object observa a revisão capturada no início: search retorna cancelled quando ela muda, e firstHotel rejeita com Busca limpa antes da coleta de hotel. O contador persiste durante nova consulta, evitando confundir a operação limpa com resultado da seguinte. Callbacks locais obsoletos continuam invalidados pela versão de pesquisa existente; não há cancelamento de rede.

Três Selenium novos (25 previstos, mantendo os 22 anteriores): hotéis/vazio → pesquisa/coleta pendentes → limpeza antes de liberar callback; primeira busca sem resultado anterior, limpeza e nova consulta nativa pendente. Conferem as duas Promises, foco/validade/seleção, contador, não publicação de callback antigo, estado final e recuperação com nome/nota/preço. Observação de pendência de 600 ms é uma asserção negativa já usada na suíte; não aceita sucesso por sleep. Callbacks são liberados em finally, e rejeições são observadas. Sintaxe e métodos reais isolados aprovados; execução integral/logs no Actions/PR #1 antes de declarar aprovado.

Contrato: search retorna results, empty ou cancelled; argumentos inválidos mantêm TypeError anterior. reset/cleared são seletores configuráveis, com atributos da fixture local; numa página sem esses sinais permanece o comportamento anterior, sem garantia de cancelamento. Não fornece snapshot atômico nem coordena buscas simultâneas sem limpeza. Não altera main.py, suporte, adaptadores, dependências ou asserções anteriores; sem backend Java, Trivago, serviço/requisição/reserva ou dados reais. Mesma branch qa/test-automation e PR #1 em rascunho, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## QA-TQA-008 — Chamadas simultâneas de search sobrescreviam a mesma consulta
Reconfirmado em 15beb66 com o método real e driver mínimo: duas chamadas no mesmo objeto chegam ao formulário e submetem dois destinos. O primeiro consumidor pode receber o estado da consulta seguinte. A reprodução isolada não executa navegador/Trivago.

search agora recusa uma segunda chamada válida no mesmo HotelsPage enquanto a primeira estiver pendente, antes de ler/tocar o driver. Não enfileira, cancela ou substitui a primeira. Erro explícito: Já existe uma busca em andamento nesta página. Aguarde a conclusão. O bloqueio é liberado em finally após results/empty/cancelled ou rejeição de WebDriver; validação de argumento continua anterior ao bloqueio e mantém TypeError. firstHotel e ordenação podem continuar observando a busca atual.

Aceitação: três Selenium novos, 28 previstos com os 25 anteriores intactos. Callback local retido mantém a primeira busca ocupada; chamada sobreposta e argumento inválido não alteram destino/cartões/busy/ordem/catálogo, depois a primeira termina vazia e outra funciona. Limpeza retorna cancelled e libera nova busca; seletor CSS realmente inválido propaga InvalidSelectorError e permite recuperação após fornecer o seletor correto no mesmo objeto. A falha é provocada somente no cenário novo; nenhuma asserção válida é removida. Fixture, suporte, adaptadores, dependências e main.py intactos.

Sintaxe e sondagem isolada antes/depois verificadas (duas submissões antes, uma depois). Resultado/logs integrais devem ser conferidos no Actions/PR #1. Limites: exclusão local somente nesta instância do Page Object; outras instâncias e alterações nativas do formulário não são coordenadas. Não oferece snapshot atômico, concorrência entre sessões ou cancelamento de rede. Fixture local, sem Trivago, backend Java, serviço externo, reserva ou dado real. Mesma branch qa/test-automation/PR #1 em rascunho, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## QA-TQA-009 — Coleta podia devolver hotel da consulta anterior após nova busca concluída
Reconfirmado em 475b77a com o método firstHotel real e driver mínimo: após ler o preço, outra pesquisa já concluída deixa busy=false e o método devolve o hotel antigo. Staleness não protege valores de texto já coletados. Reprodução isolada, sem Trivago.

A fixture publica data-search-version no contêiner, incrementado a cada submit válido/reset pelo contador existente. firstHotel compara a revisão antes/depois da leitura completa, além dos guardas busy/reset existentes; se mudou, descarta os textos e aguarda o estado atual. Nova consulta vazia mantém erro explícito; nova consulta com cartões entrega nome/nota/preço atuais. Seletor revision é configurável; sem atributo, mantém o comportamento anterior sem essa proteção adicional. search e suas regras de sobreposição/argumentos permanecem intactos.

Aceitação: dois Selenium novos, 30 previstos com os 28 anteriores intactos. Após getText real do preço, um wrapper do driver submete pelo formulário uma busca real da fixture, concluída antes de devolver esse texto à coleta. Casos hotéis→vazio e hotéis→outro destino verificam descarte do antigo, revisão incrementada, consulta/ordem/catálogo íntegros e recuperação. Hotel de São Paulo é fictício, acrescentado somente nesses cenários. Suporte, sandbox, dependências, main.py e asserções anteriores intactos. Conferir execução/logs no Actions/PR #1.

Limites: exercício/fixture local, sem Trivago, backend Java, rede, reserva ou serviços/dados reais. O wrapper controla o momento da submissão em torno de leituras WebDriver reais; não simula integração externa. Comparação detecta mudanças observadas durante a leitura, sem oferecer snapshot atômico ou coordenar sessões/instâncias/formulário nativo. Validação de seletores/protocolo no site externo e outros navegadores seguem pendentes. Branch qa/test-automation, PR #1 em rascunho, fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.

## QA-TQA-010 — Busca por destino sem acento não encontrava a cidade cadastrada
Reconfirmado em fe47b25: a fixture compara somente toLowerCase e considera São Paulo diferente de sao paulo ou da mesma grafia com acento decomposto. A correção normaliza ambos os lados para NFD, remove marcas U+0300–U+036F, trim e caixa. Mantém igualdade exata depois disso, sem busca por prefixo, remoção de pontuação ou compactação de espaços internos. Não modifica consulta digitada, cidade/nome armazenados ou rótulos apresentados.

Aceitação: dois Selenium novos, 32 previstos com os 30 anteriores intactos. Catálogo acentuado fictício acrescentado somente nos cenários novos: consultas composta/decomposta/sem acento/caixa/espaços externos, nota/preço/ordem preservados, seleção entre buscas, vazio para prefixo/pontuação/espaço interno, limpeza e recuperação para Manaus. Exercitam busca atrasada de 250 ms e firstHotel atuais, conferindo catálogo intacto. Só a função de comparação da fixture muda; Page Object, versão/reset/busy, timers, suporte, adaptadores, dependências e main.py permanecem intactos. Conferir execução/logs no Actions/PR #1.

Limites: melhoria da fixture do exercício local, sem Trivago real, backend Java, serviço externo, reserva ou dado real. Não é busca fonética, geográfica ou fuzzy; U+0300–U+036F é a faixa explícita suportada. Branch qa/test-automation/PR #1 em rascunho, fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.


## QA-TQA-011 — Nome de hotel era interpretado como HTML e confundia a coleta
Reconfirmado em d695938: render interpola h.name em innerHTML. Tags/entidades alteram a grafia apresentada; um nome com elemento data-testid=no-results cria um falso estado vazio que firstHotel considera antes dos cartões. A sondagem isolada do script real confirmou marcação interpolada; não é evidência de Trivago ou de execução de payload externo.

A fixture agora cria article/h2/span/p via DOM e preenche campos com textContent, incluindo o estado vazio. Mantém seletores, textos de status, preço, notas, catálogo, ordem e protocolo de busca/reset/busy/revisão. Não modifica o Page Object ou suas asserções para aceitar o falso estado. Sem sanitizar/escapar os dados armazenados: grafia literal fica preservada na apresentação.

Aceitação: dois Selenium novos, 34 previstos com os 32 anteriores intactos. Catálogo fictício apenas nos cenários novos: nomes com tags/aspas/entidades são literais em recomendação/nota/preço e após novas buscas; nome com seletor de vazio não cria elemento/estado falso e continua coletável, com limpeza, vazio legítimo e recuperação. Conferem nome/nota/preço e catálogo completo inalterado depois da preparação. Suporte, sandbox, dependências e main.py intactos. Sintaxe/sondagem locais e resultado integral/logs no Actions/PR #1 antes de declarar aprovado.

Limites: correção concreta da fixture do exercício, sem Trivago, backend Java, requests/reservas/serviços externos ou dados reais. Não é auditoria de segurança do site real nem valida esquema/tipos arbitrários do catálogo; outros navegadores e seletores/protocolo externos permanecem pendentes. Chrome local indisponível neste ambiente; Selenium integral no Actions. Branch qa/test-automation, PR #1 em rascunho, base main, ainda fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## QA-TQA-012 — Ordenar criava falso resultado vazio sem consulta concluída
Reconfirmado em 1d6b32d: render sempre cria no-results quando rows está vazio. Assim, trocar ordenação antes da primeira pesquisa ou depois de Limpar busca mostra Nenhum hotel encontrado. sem consulta concluída. Também ocorre durante a primeira pesquisa atrasada, enquanto busy ainda está true. A sondagem usa o script real com DOM mínimo; não é execução Trivago.

Correção somente na fixture: acompanha se existe uma consulta concluída. Sem ela, ordenar mantém a região de resultados vazia; reset limpa essa informação; somente callback da versão atual pode publicá-la. Uma consulta realmente concluída sem hotéis continua mostrando no-results em todas as ordens. Pesquisa subsequente com resultado anterior conserva os guardas busy/revisão/reset e a projeção anterior. Não muda catálogo, filtros, timers, seletores ou Page Object.

Aceitação: três Selenium novos, 37 previstos com os 34 anteriores e suas asserções intactos. Cobrem todas as ordens no início e após limpar hotéis/vazio, ausência de falso resultado, foco/revisões/busy/consulta/catálogo preservados, vazio legítimo e recuperação com nome/nota/preço. Callback retido pelo helper existente verifica pesquisa de hotéis/vazio pendente após início/limpeza, sem conclusão por ordenação; finally libera callback e observa a Promise. A observação negativa de 600 ms segue o padrão anterior, sem usar sleep para aceitar sucesso. Suporte, sandbox, dependências e main.py intactos; conferir resultado integral/logs no Actions/PR #1.

Limites: melhoria da fixture do exercício local, sem Trivago, backend Java, rede, reserva, serviço/dado real ou integração externa. Não altera os seletores/esperas do Python original ou valida outros navegadores. Branch qa/test-automation, PR #1 em rascunho, base main, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.


## Status acessível da consulta local
A fixture oferece search-status com role=status/aria-live=polite: orientação inicial, Buscando hotéis em destino..., contagem singular/plural ou nenhum hotel no destino concluído. Destino é texto literal, sem criar HTML. A contagem acompanha a consulta enviada, não um rascunho posterior; ordenar não muda quantidade/status. Reset recupera orientação inicial, e só o callback da revisão atual pode substituir o carregamento.

Aceitação: três Selenium novos (40 previstos, 37 anteriores intactos) cobrem estados inicial/singular/plural/vazio/limpeza, destino com tags/aspas, coleta e ordenação; busca pendente com cartões anteriores e edição de rascunho; callbacks obsoletos antes/depois do atual e após reset, versões/busy/foco/catálogo preservados, recuperação. Usa os helpers de retenção já existentes com finally; sem alterar Page Object, suporte, sandbox, dependências ou main.py. Sintaxe da fixture e specs aprovada; conferir resultado/logs no Actions/PR #1.

Limites: Chrome real com fixture local/dados fictícios; role/live conferidos no DOM, sem leitor de tela real, Trivago, Java/backend, reservas, rede ou serviço externo. Não altera os seletores/esperas do Python original nem valida outros navegadores. Branch qa/test-automation, PR #1 em rascunho e base main, fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.


## QA-TQA-013 — Coleta podia devolver primeiro hotel anterior após ordenar durante leitura
Reconfirmado em 8ab8114 com firstHotel real e driver mínimo: depois de ler o preço, outra ordenação já redesenhada mantém busy=false e revisão de busca igual; método devolve Centro enquanto a lista atual começa por Rio. Staleness não protege textos já lidos, e a revisão de busca anterior cobre novas consultas, não a ordenação.

A fixture publica data-render-version e incrementa a cada renderização, sem alterar busca/reset/busy/timers ou o catálogo. Page Object observa essa revisão antes/depois da leitura completa e descarta textos se ela mudou. Seletor renderRevision é configurável; ausência do atributo mantém a compatibilidade anterior, sem essa proteção adicional. Não muda validação/esperas de search, exclusão local de buscas, mensagens de erro ou asserções anteriores.

Aceitação: três Selenium novos, 43 previstos, preservando literalmente os 40 anteriores. Recomendados→avaliação, avaliação→preço e preço→recomendados: wrapper existente dispara seleção nativa real depois do getText real do preço e antes de devolvê-lo. Conferem hotel completo da ordem atual, lista exata, incremento da renderização sem mudar busca/reset, status/consulta/catálogo intactos, limpeza e recuperação. Suporte/sandbox/dependências/main.py intactos. Sintaxe aprovada; sondagem do método real e script real da fixture com driver/DOM mínimos reproduziu antes e aprovou descarte depois, revisão independente e compatibilidade sem atributo; não constitui navegador. Conferir integral/logs no Actions/PR #1 antes de declarar aprovado.

Limites: fixture/exercício local, sem Trivago real, backend Java existente, requests, reserva, dados reais ou serviços externos. Não garante snapshot atômico, coordenação entre instâncias/sessões ou valida seletores do site externo/outros navegadores. Branch qa/test-automation, PR #1 em rascunho, base main e ainda fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.


## QA-TQA-014 — search aceitava estado terminal obsoleto durante isDisplayed (15/12/2026)
Reconfirmado em 871a511 com search real e driver mínimo: durante isDisplayed de um cartão/aviso vazio, uma limpeza já concluída ainda produz results/empty; outra busca concluída pode produzir o estado terminal da consulta anterior. Os guardas anteriores eram avaliados antes da leitura assíncrona, não depois. Quatro combinações reproduzidas localmente, sem navegador/Trivago.

Correção no Page Object: captura a revisão antes de consultar o estado terminal e, após a leitura de visibilidade, reconfirma reset, busy e revisão. Limpeza retorna cancelled; busca em andamento ou revisão alterada pede nova espera. Mantém finally/searchPending, seletores configuráveis, estados/erros anteriores e comportamento sem atributo de revisão. Não acrescenta bloqueio entre instâncias ou snapshot atômico.

Aceitação: quatro Selenium novos, 47 previstos, preservando literalmente os 43 anteriores. Wrapper só retém a resposta do isDisplayed real; limpeza/cliques e nova busca usam WebDriver/UI reais. Cobrem results/empty→limpo e troca results↔empty concluída, status/destino/ordem/revisões/foco/catálogo, liberação da busca e recuperação com hotel completo. Sem mudar suporte, sandbox, fixture/timers/catálogo, dependências ou main.py. Sintaxe aprovada e quatro casos isolados do método real passaram após a guarda; não constituem navegador. Conferir Actions/logs no PR #1.

Limites: fixture local/dados fictícios em Chrome, sem Trivago real, Java/backend compatível, requests/reservas ou serviços externos. O método acompanha o resultado atual observado, sem coordenação entre consumidores ou garantia atômica; outros navegadores/seletores externos pendentes. Branch qa/test-automation, PR #1 em rascunho, base main e ainda fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.


## QA-TQA-015 — firstHotel aceitava aviso vazio obsoleto durante isDisplayed (16/12/2026)
Reconfirmado no método real com driver mínimo: aviso vazio lido antes de uma nova busca concluída/pendente ou limpeza gerava Nenhum hotel disponível no resultado atual. sem reconferir o estado depois da visibilidade. A reprodução não usa Trivago ou navegador.

Correção: antes de aceitar vazio, reconfirma reset/estado limpo, busy e revisões de busca/renderização. Limpeza conserva erro específico; busca/revisão alterada pede nova espera; vazio estável conserva o erro anterior. Seletores configuráveis e compatibilidade sem atributos de revisão permanecem. Sem mudança da fixture, timers/catálogo, suporte, dependências ou main.py.

Aceitação: três Selenium novos, 50 previstos, mantendo literalmente os 47 anteriores. Wrapper existente retém só a resposta de isDisplayed real; cliques/busca/limpeza/ordenação reais verificam vazio→resultado concluído, vazio→limpo e vazio→busca pendente, com recuperação/vazio legítimo, hotel completo, status/revisões/catálogo preservados. Três sondagens do método real aprovadas depois de corrigir a implementação de findElement no driver mínimo local; sintaxe aprovada. Conferir execução integral e logs no Actions/PR #1.

Limites: fixture local/dados fictícios em Chrome, sem Trivago real, backend Java compatível, requests/reservas, dados reais ou serviços externos. Não oferece snapshot atômico ou coordenação entre consumidores; outros navegadores/seletores externos continuam pendentes. Branch qa/test-automation, PR #1 draft com base main, ainda fora da main; sem merge/force-push.


## QA-TQA-016 — Coleta durante a preparação da busca (17/12/2026)

Na mesma instância do Page Object, a coleta aguarda `search()` desde a preparação do formulário. Antes do clique, a fixture ainda exibe o hotel anterior e não sinaliza carregamento. A regressão segura a preparação, verifica que a coleta fica pendente e confirma os dados do novo hotel após a submissão. A fixture local mantém seu catálogo e seus sinais de busca.


## QA-TQA-017 — Limpeza durante a preparação da busca (18/12/2026)

O Page Object verifica a revisão da limpeza antes de escrever no destino e antes de clicar em Pesquisar. Se a consulta foi limpa enquanto o formulário era preparado, retorna `cancelled` e libera a instância para uma nova busca. A ordenação e o catálogo da fixture permanecem disponíveis.

Dois cenários Selenium pausam a localização do campo ou do botão, limpam o formulário e confirmam que não há clique tardio, que o destino continua vazio e que uma nova busca devolve o hotel esperado. A validação usa a fixture local.


## Ordenação por maior preço na fixture (19/12/2026)

A opção Maior preço coloca os valores mais altos primeiro e mantém a ordem do catálogo em empates. A ordenação continua selecionada ao limpar e pesquisar novamente. O cenário Selenium usa o Page Object para conferir essa ordem e o retorno a Recomendados com o catálogo preservado.


## Erro de destino associado ao campo (20/12/2026)

A mensagem para campo vazio ou só com espaços é exibida junto ao destino e anunciada como alerta. Digitar ou limpar restaura o estado válido do controle. A tentativa inválida preserva os resultados da consulta anterior.


## Avaliação mínima na fixture — 24/12/2026
O seletor oferece Qualquer avaliação, 8 ou mais e 9 ou mais, com limite inclusivo. Projeta os resultados do destino submetido e combina com a ordenação; o status informa quantidade filtrada ou ausência por avaliação. Mudar o campo de destino sem pesquisar não muda a cidade do status. Filtro e ordenação permanecem ao limpar/pesquisar; mudar o filtro durante carregamento não encerra a busca.

Dois cenários Selenium novos cobrem limite, combinação, vazio/recuperação, status e atraso controlado com catálogo preservado. Main.py, Page Object, suporte e dependências permanecem. É melhoria do exercício/fixture local, sem Trivago real, backend Java, requests ou reservas. Conferir regressão completa e logs no PR #1/Actions.


## Preço máximo por diária na fixture — 25/12/2026

O seletor oferece Qualquer preço, Até R$ 200 e Até R$ 300, com limite inclusivo em reais. Projeta os hotéis do destino submetido e combina avaliação mínima e ordenação. Com preço ativo, status/vazio informam o resultado dos filtros; cidade sem hotéis conserva a mensagem própria. Editar destino sem pesquisar não troca a cidade do status. Limpar a busca mantém os filtros e a ordenação; trocar preço durante carregamento não encerra a busca.

Aceitação: dois Selenium novos (62 previstos com os 60 anteriores intactos) cobrem limites 200/300, interseção com avaliação/ordem/coleta, vazio/recuperação, limpeza/nova busca, atraso controlado e catálogo preservado. Sintaxe aprovada; sonda dos renderizadores reais com DOM mínimo conferiu projeção, status e imutabilidade do catálogo, sem constituir navegador. Conferir execução integral e logs no Actions/PR #1.

Escopo: exercício local em qa/fixtures/hotels.html, com dados fictícios; main.py, Page Object, suporte, dependências e catálogo padrão intactos. Não acessa Trivago real nem usa backend Java, reservas, dados ou serviços externos. PR #1, branch qa/test-automation para main; alterações não integradas.


Validação inicial do preço: Actions 51774966007 e 51774960938 confirmaram 61/62 cenários, incluindo os 60 anteriores. O primeiro cenário novo usou selectByValue para Maior preço, mas a opção da fixture não declara atributo value. Corrigida somente essa seleção para Select.selectByVisibleText, mantendo todas as asserções, aplicação, fixture, Page Object e os testes anteriores. Repetir a regressão integral; não se declara aprovação antes dos novos logs.


## Limpar filtros sem perder consulta — 26/12/2026

Limpar filtros restaura Qualquer avaliação e Qualquer preço, mantendo destino digitado, cidade submetida, ordenação e catálogo. Recalcula resultados/status e leva foco à avaliação. Antes de pesquisar mantém o estado inicial; durante carregamento não conclui, reinicia ou cancela a busca. Limpar busca conserva seu comportamento anterior.

Aceitação: dois Selenium novos cobrem ação por teclado, vazio/recuperação, foco e consulta preservada, além de atraso controlado com resultado final da cidade correta. Os 62 cenários anteriores permanecem intactos; total previsto 64. Sintaxe aprovada, conferir Actions/logs antes de declarar regressão aprovada.

Exercício na fixture local, sem Trivago, backend Java, reserva ou serviço externo. main.py, Page Object, adaptadores, dependências e catálogo padrão preservados. Branch qa/test-automation, PR #1 para main; fora da main.


## Nome Z–A na fixture — 27/12/2026

Nova ordenação por nome decrescente usa pt-BR com números naturais e mantém os filtros, catálogo e seleção ao limpar/pesquisar. A–Z e demais opções conservam seu comportamento. Um Selenium novo cobre estado inicial, consulta/coleta, números 2/10, filtros combinados, limpeza/nova busca e catálogo intacto; os 64 anteriores permanecem, 65 previstos. Sintaxe aprovada; conferir Actions/logs no PR #1.

Exercício local, sem Trivago real, backend Java, reservas ou serviços externos. main.py, Page Object, suporte, dependências e catálogo padrão preservados. Branch qa/test-automation para main, PR #1 aberto; fora da main.


## Destino sem conteúdo visível — 28/12/2026

A fixture recusa destino formado apenas por espaços, controles, formatação ou Unicode ignorável antes de iniciar busca. Mantém a consulta/status anteriores, revisão e carregamento; informa o erro associado ao campo. Digitar destino válido limpa o erro e permite buscar. Não remove caracteres de destinos com conteúdo.

Aceitação: um Selenium novo cobre quatro negativos com consulta anterior preservada e recuperação com Manaus; os 65 anteriores ficam intactos, 66 previstos. Sintaxe aprovada; sonda local reproduziu quatro aceitações antigas e recusas novas. Conferir Actions/logs no PR #1. Fixture local, sem Trivago real, backend Java, reserva ou serviço externo. main.py, Page Object, suporte e dependências preservados. Branch qa/test-automation para main, PR #1 aberto; fora da main.


## QA-TQA-018 — Page Object aguardava busca recusada pela fixture (29/12/2026)

A fixture já recusava destinos apenas invisíveis, mas HotelsPage.search aceitava esses argumentos, alterava o campo e esperava resultados que não seriam publicados, terminando por timeout. O Page Object agora aplica a guarda de conteúdo antes de acessar DOM ou marcar busca pendente e retorna o TypeError de argumento existente. Texto com conteúdo e caracteres ignoráveis permanece literal, sem removê-los ou mudar a normalização da fixture.

Aceitação: um Selenium novo cobre cinco argumentos invisíveis com consulta, markup, revisões, status, formulário e catálogo preservados, searchPending falso e sem validação nativa disparada. Confere recuperação com destino acentuado/espaços externos, conteúdo misto literal com resultado vazio e nova busca/coleta válida. Os 66 cenários anteriores e asserções permanecem, 67 previstos. Sonda do método real com driver mínimo reproduz acesso ao DOM antes e recusa imediata depois; conferir Actions e logs no PR #1.

Limites: exercício local; nenhum acesso ao Trivago, backend Java, reserva ou serviço externo. Fixture, main.py, seletores, suporte, adaptadores e dependências preservados. Branch qa/test-automation para main, PR #1 aberto; fora da main.


## Nome do hotel na consulta local — 30/12/2026

O novo campo filtra parte do nome sem distinguir acentos/caixa e ignora espaços nas bordas. Combina avaliação, preço e ordenação sem alterar catálogo/cidade. Antes de pesquisar mantém o estado inicial; durante carregamento filtra a projeção sem concluir/reiniciar a busca. Limpar busca conserva o filtro; Limpar filtros remove também o nome e mantém o foco existente na avaliação. Nomes e consultas permanecem literais.

Aceitação: dois Selenium novos verificam interseções, ordem natural, acentos/aspas/HTML literal, vazio/recuperação, status, revisões, limpeza e consulta pendente com resultado da cidade correta. Os 67 anteriores permanecem, 69 previstos; conferir Actions/logs. Sintaxe e sonda do código real com DOM mínimo aprovadas.

Exercício na fixture local, sem Trivago real, main.py, backend Java, reservas ou serviços externos. Page Object, suporte, adaptadores, dependências e catálogo padrão preservados. Branch qa/test-automation, PR #1 em rascunho para main; fora da main.


## Preço mínimo por diária — 31/12/2026

O mínimo de preço combina com máximo, avaliação, nome e ordenação, com limites inclusivos. Faixa sem correspondência mostra estado vazio; Limpar filtros remove o mínimo e Limpar busca mantém os filtros. Antes da pesquisa preserva o estado inicial; durante carregamento não conclui/reinicia a consulta.

Aceitação: dois Selenium novos verificam fronteira de R$ 300, intervalo invertido/vazio/recuperação, campos/foco/limpeza, revisão/catalogo preservados e edição do filtro durante consulta pendente para outra cidade. Os 69 anteriores intactos, 71 previstos. Sintaxe e sonda do código real com DOM mínimo aprovadas; conferir Actions/logs.

Exercício local, sem Trivago real, main.py, backend Java, reserva ou serviços externos. Page Object, suporte, dependências e catálogo padrão preservados. Branch qa/test-automation, PR #1 em rascunho para main; fora da main.


## Aviso de faixa de preços invertida — 01/01/2027

Mínimo maior que máximo apresenta aviso com role=alert associado aos dois seletores por aria-describedby e aria-invalid. Faixa válida sem hotéis não é tratada como erro. A orientação acompanha filtros antes da busca e durante carregamento, sem iniciar/concluir/reiniciar pesquisa. Limpar filtros remove o aviso; Limpar busca mantém a faixa e seu aviso, como os critérios existentes. Resultados/status antigos permanecem compatíveis.

Aceitação: dois Selenium novos cobrem associação/estado dos campos, igualdade dos limites, correção/recuperação, consulta vazia válida, revisão/catalogo/foco preservados, faixa editada durante busca retida explicitamente e limpeza independente. Os 71 anteriores e asserções ficam intactos; 73 previstos. Conferir Actions/logs no PR #1.

Exercício local com dados fictícios; sem Trivago real, main.py, backend Java, reserva ou serviços externos. Page Object, suporte, adaptadores, dependências e catálogo padrão preservados. Branch qa/test-automation para main, PR #1 em rascunho; fora da main.


## Limpar somente o nome por teclado — 02/01/2027

Esc no campo Nome do hotel limpa somente esse filtro e reaplica a projeção. Mantém foco, destino, avaliação, faixa de preço, ordenação e revisão da pesquisa. Tecla em composição ou repetida é ignorada; os atalhos dos outros campos permanecem. O campo informa o atalho com aria-keyshortcuts/title.

Aceitação: dois Selenium novos cobrem vazio/recuperação, valores completos, foco e catálogo preservados, escopo do atalho e eventos de composição/repetição controlados; pesquisa pendente retida explicitamente continua ocupada até liberar o callback e conclui para a cidade correta. Os 73 anteriores e asserções permanecem; 75 previstos. Conferir Actions/logs no PR #1.

Exercício na fixture local, sem Trivago, main.py, backend Java, reserva, serviço externo ou dado real. Page Object, suporte e dependências preservados. Chrome no CI; outros navegadores/leitor de tela não executados. Branch qa/test-automation, PR #1 para main, ainda fora da main.
