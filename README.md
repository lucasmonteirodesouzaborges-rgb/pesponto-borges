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
