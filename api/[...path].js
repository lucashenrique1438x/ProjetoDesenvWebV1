// Adaptador das rotas /api/* para Vercel Functions.
// O frontend (HTML/CSS/JS/imagens) é servido como conteúdo estático pela Vercel.
const { handler } = require('../server');

module.exports = (req, res) => handler(req, res);
