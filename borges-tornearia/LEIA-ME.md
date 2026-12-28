# Borges Cálculos de Tornearia

App Android offline: 30 calculadoras e página de orçamento (torno, fresa e apoio), tabelas, consulta ao Casillas (resumos próprios e índice com páginas), dicas de oficina, busca e caderno de serviços.

- `www/js/formulas.js`: contas puras. `calculos.js`: telas de cálculo. `tabelas.js`, `textos.js`, `dados.js`, `desenhos.js`, `busca.js`, `app.js`.
- `npm test`: confere fórmulas, tabelas, entradas inválidas e busca.
- `node testes/celular.cjs`: abre o app num celular simulado (Chromium com Playwright) e testa voltar, cópia, telas e uso sem internet.
- `node testes/icones.cjs`: refaz os ícones a partir de `www/logo.svg`.
- Gerar APK: `npm install`, Android SDK 36, Java 21, depois `npm run apk` com `BORGES_CHAVE` (arquivo .jks) e `BORGES_SENHA` definidos.

A chave de assinatura **não** fica no repositório. Sem ela, uma versão nova não atualiza o app instalado.
A cada versão, aumente `versionCode` em `android/app/build.gradle` e `VERSAO` em `www/js/app.js`.
