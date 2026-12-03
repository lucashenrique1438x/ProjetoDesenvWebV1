/* =========================================================
   ml.js — catálogo de peças pela API do Mercado Livre (Node 18+)

   A API de busca do Mercado Livre exige access token desde 2025.
   Este módulo:
   - gera o link de autorização e troca o "code" pelo token;
   - guarda access/refresh token em .ml-token.json (fora do Git);
   - renova o token sozinho quando ele vence (dura ~6 h);
   - busca peças e devolve no formato do site.

   Configuração (.env):
     ML_CLIENT_ID, ML_CLIENT_SECRET, ML_REDIRECT_URI
   ========================================================= */
const fs = require('node:fs');
const path = require('node:path');

const API = () => process.env.ML_API_BASE || 'https://api.mercadolibre.com';
const AUTH = () => process.env.ML_AUTH_BASE || 'https://auth.mercadolivre.com.br';
const ARQ_TOKEN = () => process.env.ML_TOKEN_FILE || path.join(__dirname, '.ml-token.json');
const CATEGORIA = 'MLB1747'; // Acessórios para Veículos (inclui peças automotivas)

const configurado = () => !!(process.env.ML_CLIENT_ID && process.env.ML_CLIENT_SECRET && process.env.ML_REDIRECT_URI);

function lerToken() {
  try { return JSON.parse(fs.readFileSync(ARQ_TOKEN(), 'utf8')); } catch { return null; }
}
function salvarToken(t) {
  const dados = { access_token: t.access_token, refresh_token: t.refresh_token, user_id: t.user_id, expira_em: Date.now() + (t.expires_in || 21600) * 1000 };
  fs.writeFileSync(ARQ_TOKEN(), JSON.stringify(dados, null, 2), { mode: 0o600 });
  return dados;
}

function linkAutorizacao(state) {
  const q = new URLSearchParams({ response_type: 'code', client_id: process.env.ML_CLIENT_ID, redirect_uri: process.env.ML_REDIRECT_URI, state });
  return `${AUTH()}/authorization?${q}`;
}

async function pedirToken(params) {
  const corpo = new URLSearchParams({ client_id: process.env.ML_CLIENT_ID, client_secret: process.env.ML_CLIENT_SECRET, ...params });
  const r = await fetch(`${API()}/oauth/token`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: corpo, signal: AbortSignal.timeout(15000)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw Object.assign(new Error(d.message || d.error || `Mercado Livre respondeu ${r.status}`), { status: r.status, detalhe: d });
  return salvarToken(d);
}

// troca o "code" (que aparece na URL depois de autorizar) pelo token
const conectar = code => pedirToken({ grant_type: 'authorization_code', code: String(code).trim(), redirect_uri: process.env.ML_REDIRECT_URI });

let renovando = null;
async function tokenValido() {
  const t = lerToken();
  if (!t) return null;
  if (t.expira_em - Date.now() > 60e3) return t.access_token;
  // venceu: renova com o refresh token (que só vale uma vez — por isso salvamos o novo)
  renovando = renovando || pedirToken({ grant_type: 'refresh_token', refresh_token: t.refresh_token }).finally(() => { renovando = null; });
  return (await renovando).access_token;
}

function status() {
  const t = lerToken();
  return { configurado: configurado(), conectado: !!t, expiraEm: t ? new Date(t.expira_em).toISOString() : null };
}

/* ---------- busca ---------- */
const cache = new Map(); // 1 h por termo
function paraProduto(it, termo) {
  const attr = id => (it.attributes || []).find(a => a.id === id)?.value_name || null;
  return {
    id: it.id,
    titulo: it.title,
    preco: it.price,
    moeda: it.currency_id,
    imagem: String(it.thumbnail || '').replace(/^http:/, 'https:').replace(/-I\.(jpg|webp)$/, '-O.$1'),
    link: it.permalink,
    condicao: it.condition === 'new' ? 'novo' : it.condition === 'used' ? 'usado' : it.condition,
    marca: attr('BRAND'),
    codigo: attr('PART_NUMBER') || attr('MPN') || attr('OEM') || null,
    freteGratis: !!it.shipping?.free_shipping,
    termo
  };
}

async function buscarTermo(q, limite, token) {
  const chave = `${q}|${limite}`;
  const c = cache.get(chave);
  if (c && c.exp > Date.now()) return c.itens;
  const consultar = async comCategoria => {
    const p = new URLSearchParams({ q, limit: String(limite) });
    if (comCategoria) p.set('category', CATEGORIA);
    const r = await fetch(`${API()}/sites/MLB/search?${p}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(12000)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.message || `Busca do Mercado Livre respondeu ${r.status}`), { status: r.status, detalhe: d });
    return d.results || [];
  };
  let res = await consultar(true);
  if (!res.length) res = await consultar(false); // termo fora da categoria: tenta sem filtro
  const itens = res.map(it => paraProduto(it, q));
  cache.set(chave, { exp: Date.now() + 3600e3, itens });
  return itens;
}

/* termos: lista de buscas (ex.: ["pastilha de freio onix 2018", "amortecedor onix 2018"]) */
async function buscar(termos, limite = 4) {
  const token = await tokenValido();
  if (!token) throw Object.assign(new Error('Mercado Livre não conectado'), { desconectado: true });
  const listas = await Promise.all(termos.slice(0, 8).map(t => buscarTermo(t, limite, token)));
  const vistos = new Set();
  return listas.flat().filter(i => !vistos.has(i.id) && vistos.add(i.id));
}

module.exports = { configurado, status, linkAutorizacao, conectar, buscar, paraProduto, _limparCache: () => cache.clear() };
