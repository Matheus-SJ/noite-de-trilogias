# 🍿 Noite de Trilogias — Mini App de Votação

Mini app interativo inspirado na tierlist **TOP TRI** e **TRI LEGAL** do vídeo *Papinho #059 (PeeWeeCast)*, feito para **5 pessoas** conhecerem rapidamente as trilogias, responderem a um quiz leve e votarem na favorita para assistir.

- Frontend 100% gratuito hospedado no **GitHub Pages**
- Placar compartilhado 100% gratuito no **Google Sheets + Google Apps Script**
- Funciona também em **Modo de Teste** (sem precisar configurar nada ainda) usando o armazenamento do navegador

---

## Como ativar o placar no Google Sheets (3 minutos)

1. Crie uma planilha nova no [Google Sheets](https://sheets.new) (ex: `Votação Noite de Trilogias`).
2. No menu superior, clique em **Extensões → Apps Script**.
3. Apague o código inicial, abra o arquivo [`Code.gs`](./Code.gs) deste repositório, copie tudo e cole lá.
4. Clique em **Salvar** (disquete).
5. Clique em **Implantar → Nova implantação**:
   - Tipo: **App da Web**
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
6. Clique em **Implantar**, autorize o acesso à sua própria planilha e copie a **URL do app da Web** (terminada em `/exec`).
7. Abra o arquivo [`data.js`](./data.js) e cole a URL dentro de `SCRIPT_URL`:
   ```js
   SCRIPT_URL: "https://script.google.com/macros/s/SEU_ID_AQUI/exec",
   ```
8. Faça commit & push para o GitHub — pronto! Todas as 5 pessoas votam pelo mesmo link e os votos caem automaticamente na aba `Votos` da sua planilha.

> **Dica:** enquanto você não alterar `data.js`, também dá para testar colando a URL no botão de configuração ⚙️ dentro do próprio site (ele até gera um link com os filmes escolhidos!).

---

## Como trocar as 5 trilogias concorrentes

As **10 trilogias** de `TOP TRI` e `TRI LEGAL` já estão pré-carregadas com pôster, sinopse curta e resumo. Você pode:

- Clicar em **"Escolher as 5 trilogias"** na tela inicial do app, marcar 5 e copiar o link compartilhável (`?trilogias=...`); **ou**
- Editar `DEFAULT_SELECTED_IDS` em [`data.js`](./data.js).

---

## Como funciona a pontuação

Cada pessoa monta seu pódio (para evitar empate entre 5 votantes):
- **1º lugar:** 3 pontos *(obrigatório)*
- **2º lugar:** 2 pontos *(opcional)*
- **3º lugar:** 1 ponto *(opcional)*

Se a mesma pessoa votar de novo usando o mesmo nome, o Apps Script atualiza o voto anterior em vez de duplicar.

---

## Créditos
- Seleção de trilogias baseada no episódio *TIERLIST: Quais as Melhores TRILOGIAS do Cinema? | Papinho #059* (PeeWeeCast).
- Pôsteres exibidos em tamanho reduzido para fins informativos/pessoais.
