# Pesponto Borges

Gera programas de costura (DST) e o desenho do gabarito (DXF) para máquinas de costura programada (testado para a Tecneo TC-3520, painel Dahao, área 350 × 200 mm).

- Roda 100% no navegador, funciona sem internet depois de aberto (app instalável).
- Projetos salvos no próprio aparelho, com backup e restauração em arquivo.
- Fluxo: **Peças e costura** (DXF ou exemplo) → **Mesa** (encaixe na área, simulação da costura) → **Exportar** (DST, DXF do gabarito, folha 1:1).
- **Máquina**: configuração única (área, origem, como gravar o corte, sentido dos eixos) e arquivos de teste T1–T4.

## Desenvolvimento
```
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes do núcleo (precisa de python3 e: pip install pyembroidery)
npm run build    # gera a pasta dist/ (site estático)
```

A branch `publicado` contém só o site pronto (conteúdo de `dist/` + `server.js`), para a Hostinger publicar direto. Para atualizar: `scripts/publicar.sh ../pub` (roda os testes, gera o site, mostra o que vai subir e pede confirmação). A versão vem só de `VERSAO_APP` em `src/store.js`.

Bibliotecas: dxf-parser (MIT), clipper-lib (Boost), React (MIT). Formato DST conferido contra o pyembroidery (MIT).

## v15 (o que mudou)
- Biblioteca não perde projeto com nome repetido (pergunta: cópia ou substituir; projeto novo precisa de nome).
- Restaurar backup nunca perde o projeto aberto; versão diferente do mesmo projeto entra como cópia; backup leva os números de programa já usados.
- DXF: lê peça agrupada em bloco, arco de desenho espelhado, avisa unidade errada com botão para corrigir a escala; textos do gabarito sem acento.
- Costura: ponto encurta sozinho nas curvas fechadas (mínimo 1,5 mm), como nos programas de mercado.
- Gabarito de 2/3 placas: rasgo passa 3 mm da costura, rasgos muito perto viram um só, camada LIXA, camadas CORTE_DENTRO e CORTE_FORA (contorno por último).
- Ficha do programa para imprimir (também vai no ZIP).
- Teste de posição com descida real da agulha; abre sem internet já na 1ª visita; publicação com confirmação.

Pesquisa de mercado que embasou a v15: `reports/Softwares de costura programada.md` (notas em `research_notes/`).

## v17 (o que mudou)
- Scanner mais exato: a borda da peça é achada entre os pixels usando a cor real (com correção do "gama" do scanner). Desvio médio da borda caiu para cerca de 0,005 mm em imagem simulada.
- Calibração do scanner com cartão de banco (85,60 × 53,98 mm): mede o erro de escala em X e em Y separadamente (scanners comuns erram até 0,3%, quase 1 mm em 300 mm) e corrige sozinho nas próximas leituras. A calibração vai no backup.
- Orientações na tela: peça no meio do vidro, sombra de couro grosso, preferir escanear o molde.
- Corrigido: ao abrir uma segunda imagem, o ajuste de "separação do fundo" da imagem anterior às vezes continuava valendo e a peça não era encontrada.

## v16 (o que mudou)
- Quadro "Ajustes para fazer no painel" em Exportar e na ficha: trechos para costurar devagar (cantos e curvas fechadas), com número do primeiro e do último ponto de cada costura e a velocidade sugerida; desenho da ficha com esses trechos em vermelho.
- Limite de área: quanto o programa anda a partir da origem para cada lado (o painel dá E-015 se o limite dele for menor).
- Referências do painel corrigidas pelo manual Dahao Touch Panel HA (o painel da TC-3520 é o 6E442R-2HA).
