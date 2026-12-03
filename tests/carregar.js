/* Carrega os scripts do navegador dentro de um contexto isolado do Node
   (sem DOM), para testar os serviços e regras de negócio. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function memoria() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() };
}

function carregar(arquivos, { fetch } = {}) {
  const ctx = {
    console, setTimeout, clearTimeout, AbortController, URLSearchParams, Date, Math, JSON, Promise,
    localStorage: memoria(), sessionStorage: memoria(),
    addEventListener() {}, dispatchEvent() {},
    fetch: fetch || (async () => { throw new Error('sem rede nos testes'); })
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const a of arquivos) {
    const codigo = fs.readFileSync(path.join(__dirname, '..', a), 'utf8');
    vm.runInContext(codigo, ctx, { filename: a });
  }
  return ctx.APX;
}

const BASE = ['js/config.js', 'js/data/catalogo.js', 'js/data/veiculosFallback.js', 'js/data/regioesDF.js', 'js/data/fipeLocal.js', 'js/services/http.js',
  'js/services/precos.js', 'js/services/freteService.js', 'js/services/cepService.js', 'js/services/placaService.js',
  'js/services/pagamentoService.js', 'js/services/catalogoService.js', 'js/services/linhaVeiculoService.js', 'js/services/fipeService.js',
  'js/store.js', 'js/services/pedidoService.js'];

module.exports = { carregar, BASE };
