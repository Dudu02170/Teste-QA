# Teste-QA · Automação de teste web com Selenium

Script de automação de um cenário de teste de ponta a ponta em um site de busca de hotéis, escrito em **Python** com **Selenium WebDriver**.

## Cenário de teste

| Passo | Ação | Resultado esperado |
| --- | --- | --- |
| 1 | Acessar `trivago.com.br` | Página inicial carregada |
| 2 | Digitar "Manaus" no campo de busca | Sugestões de destino exibidas |
| 3 | Clicar em **Pesquisar** | Lista de hotéis de Manaus |
| 4 | Ordenar por **Avaliação e sugestões** | Lista reordenada |
| 5 | Verificar o nome do primeiro hotel | Nome exibido |
| 6 | Verificar a avaliação do primeiro hotel | Avaliação exibida |
| 7 | Verificar o valor do primeiro hotel | Valor exibido |

No final, o script imprime no terminal os dados coletados:

```
==== Dados Recolhidos de manaus ====
Nome do hotel: ...
Valor: ...
Primeira avaliação: ...
```

## Como rodar

Pré-requisitos: Python 3.9+ e Google Chrome instalados. O Selenium 4 baixa o ChromeDriver sozinho.

```bash
git clone https://github.com/Dudu02170/Teste-QA.git
cd Teste-QA
pip install -r requirements.txt
python main.py
```

## Estrutura do código

| Função | O que faz |
| --- | --- |
| `busca(local)` | Abre o site, digita o destino e dispara a pesquisa |
| `order()` | Ordena os resultados por avaliação |
| `captura_dados()` | Coleta nome, valor e primeira avaliação do primeiro hotel |

## Observações

- Os elementos são localizados por **XPath**. Como o site muda com frequência, alguns seletores podem precisar de ajuste.
- Próximos passos planejados: trocar os `time.sleep` por esperas explícitas (`WebDriverWait`), adicionar asserções com **pytest** e organizar as telas em **Page Objects**.

## Tecnologias

Python · Selenium WebDriver · ChromeDriver

## Autor

**Eduardo Consul** · [LinkedIn](https://www.linkedin.com/in/eduardo-consul/) · [GitHub](https://github.com/Dudu02170)

## Exercício local com regressão automatizada
A suíte em `qa/` usa uma fixture local de hotéis. Além de recomendação e avaliação, oferece **Menor preço**, preservando nome, nota, valor e a seleção após novas buscas ou limpeza. O Page Object JavaScript e os testes Selenium dessa fixture não acessam o Trivago real nem alteram `main.py`. Execução e limites em [qa/README.md](qa/README.md).

Na fixture local, limpar uma busca pendente também encerra a espera do Page Object: `search` retorna `cancelled`, e uma coleta pendente informa que a busca foi limpa. Uma nova pesquisa continua disponível; isso não representa cancelamento de rede ou integração com o Trivago.

O Page Object JavaScript recusa uma segunda chamada de `search` enquanto a primeira estiver em andamento no mesmo objeto, antes de alterar o formulário. Conclusão, limpeza ou erro liberam uma nova tentativa. Isso evita misturar destinos entre consumidores; não coordena outras instâncias ou o uso nativo da página. Regressões e limites em `qa/README.md`.

Na fixture local, destinos podem ser pesquisados com ou sem acentos, incluindo acentos decompostos e diferenças de caixa. A consulta continua exata após normalização; não remove pontuação nem espaços internos. Cidades e nomes exibidos permanecem originais. Não representa mudança ou validação da busca no Trivago real.

Na fixture local, nomes de hotéis com tags, aspas e entidades aparecem como texto literal. A renderização não cria elementos ou seletores a partir do nome, preservando ordenação e coleta de nome/nota/preço. Regressão e limites em `qa/README.md`; sem validação do Trivago real.

Na fixture local, ordenar antes de concluir uma pesquisa ou depois de limpar mantém a região de resultados vazia. O aviso Nenhum hotel encontrado aparece somente para uma consulta concluída sem hotéis; ordenar não inicia nem conclui uma pesquisa. Regressões e limites em qa/README.md.

A fixture local informa carregamento e quantidade de hotéis em uma região de status acessível, sempre associada ao destino da consulta enviada. Limpar restaura a orientação inicial; conclusões obsoletas não alteram o status. Editar o campo sem pesquisar não troca o destino do resultado concluído. Não representa busca ou acessibilidade validada no Trivago real.

Na fixture local, a coleta também observa a revisão de renderização: se a ordenação mudar durante a leitura, descarta o primeiro hotel anterior e lê o resultado atual. Isso complementa a proteção contra nova busca; não garante snapshot atômico nem valida o Trivago real. O seletor é configurável e, sem o atributo, mantém compatibilidade com o comportamento anterior.


O Page Object local também reconfirma limpeza, carregamento e revisão depois de ler a visibilidade do resultado. Se a busca for limpa nessa leitura, search retorna cancelled; se outra consulta concluir, descarta o estado antigo e espera o resultado atual. Não é um snapshot atômico nem validação do Trivago real.


A coleta local do primeiro hotel reconfirma o estado também ao ler um aviso vazio: uma nova busca pede nova espera, e Limpar busca conserva o erro específico de limpeza. O aviso antigo não encerra a coleta de uma consulta já substituída. Esta proteção pertence ao Page Object da fixture, sem validação de Trivago real.
