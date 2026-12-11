// Servidor mínimo (CommonJS) para a Hostinger em modo Node.js/Express.
// Só entrega os arquivos do site, que já estão prontos nesta pasta.
const path = require('path');
const express = require('express');
const app = express();
const dir = __dirname;
app.get('/api/status', (req, res) => res.json({ ok: true, app: 'pesponto-borges', versao: 'v2.1' }));
app.use(express.static(dir, { index: 'index.html', extensions: ['html'] }));
app.use((req, res) => res.sendFile(path.join(dir, 'index.html')));
const port = process.env.PORT || 3000;
app.listen(port, () => console.log('Pesponto Borges no ar na porta ' + port));
