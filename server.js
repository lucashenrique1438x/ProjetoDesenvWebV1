/* =========================================================
   server.js — servidor do autoPeçasX (Node 18+, sem dependências)

     node server.js        →  http://localhost:3000

   Faz três coisas:
   1. Serve os arquivos do site.
   2. GET /api/placa/:placa → consulta de placa no provedor pago,
      com o token guardado aqui (nunca vai para o navegador).
   3. GET /api/ml/busca?q=... → catálogo de peças do Mercado Livre
      (token guardado e renovado pelo servidor; ver ml.js).
      Conexão da conta: http://localhost:3000/admin/mercadolivre
   4. GET /api/proxy?url=... → repassa chamadas às APIs públicas
      liberadas na lista abaixo, para quando o navegador bloquear
      por CORS.

   Configuração em variáveis de ambiente ou no arquivo .env
   (veja .env.example).
   ========================================================= */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

/* ---------- .env simples ---------- */
const arqEnv = path.join(__dirname, '.env');
if (fs.existsSync(arqEnv)) {
  for (const linha of fs.readFileSync(arqEnv, 'utf8').split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const ml = require('./ml.js');

const PORTA = Number(process.env.PORT || 3000);
const RAIZ = __dirname;
const USER_AGENT = 'autoPecasX/1.0 (projeto academico; contato: loja Duauto Asa Norte)';

const HOSTS_LIBERADOS = new Set([
  'fipe.parallelum.com.br', 'parallelum.com.br', 'fipe.api.br',
  'viacep.com.br', 'brasilapi.com.br', 'opencep.com', 'cep.awesomeapi.com.br'
]);

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8'
};

function json(res, status, corpo) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(corpo));
}

/* ---------- 1. arquivos estáticos ---------- */
function servirArquivo(req, res, caminho) {
  const rel = decodeURIComponent(caminho === '/' ? '/index.html' : caminho);
  const arquivo = path.normalize(path.join(RAIZ, rel));
  const bloqueado = !arquivo.startsWith(RAIZ) || /[\\/]\.|(server|ml)\.js$|[\\/](tests|scripts)[\\/]|package\.json$/.test(arquivo.slice(RAIZ.length));
  if (bloqueado) return json(res, 403, { erro: 'Acesso negado' });
  fs.readFile(arquivo, (erro, dados) => {
    if (erro) return json(res, 404, { erro: 'Não encontrado' });
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' });
    res.end(dados);
  });
}

/* ---------- 2. consulta de placa ---------- */
const cachePlaca = new Map(); // economiza consultas pagas: 24 h por placa
/* Provedor "Consulta de Placa" (consultadeplaca.net) — API REST v1
   POST /lookups { plate }  ·  Authorization: Bearer cdp_...  ·  Idempotency-Key
   Resposta 201: result "found" (com vehicle) ou "not_found". */
async function consultarCDP(placa) {
  const chave = process.env.CONSULTADEPLACA_KEY;
  const base = process.env.CONSULTADEPLACA_BASE || 'https://consultadeplaca.net/api/v1';
  const r = await fetch(`${base}/lookups`, {
    method: 'POST',
    headers: {
      Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': USER_AGENT,
      Authorization: `Bearer ${chave}`, 'Idempotency-Key': crypto.randomUUID()
    },
    body: JSON.stringify({ plate: placa }),
    signal: AbortSignal.timeout(20000)
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 201 || r.ok) {
    if (d.result === 'found' && d.vehicle) return { status: 200, dados: { placa, ...d.vehicle } };
    return { status: 404, dados: { erro: 'Placa não encontrada na base do provedor' } };
  }
  const motivo = {
    401: 'chave da API inválida, vencida ou revogada (confira CONSULTADEPLACA_KEY)',
    402: 'saldo insuficiente no Consulta de Placa (recarregue a conta)',
    403: d.code === 'test_plate_required' ? 'a chave de teste só aceita placas de teste (TST0001, TST0002, TST0003)' : 'acesso negado pelo provedor',
    503: 'provedor fora do ar no momento (essa consulta não foi cobrada)'
  }[r.status] || `provedor respondeu ${r.status}`;
  return { status: r.status === 503 ? 503 : 502, dados: { erro: motivo, codigo: d.code || null } };
}

/* Provedor genérico: qualquer API GET configurada por URL modelo */
async function consultarGenerico(placa) {
  const token = process.env.PLACA_API_TOKEN || '';
  const url = process.env.PLACA_API_URL.replace('{placa}', placa).replace('{token}', encodeURIComponent(token));
  const headers = { Accept: 'application/json', 'User-Agent': USER_AGENT };
  const cab = process.env.PLACA_API_HEADER; // ex.: "Authorization: Bearer {token}"
  if (cab && cab.includes(':')) {
    const [nome, ...valor] = cab.split(':');
    headers[nome.trim()] = valor.join(':').trim().replace('{token}', token);
  }
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
  const texto = await r.text();
  let dados;
  try { dados = JSON.parse(texto); } catch { return { status: 502, dados: { erro: 'Resposta do provedor não é JSON' } }; }
  if (r.status === 404) return { status: 404, dados: { erro: 'Placa não encontrada' } };
  if (!r.ok) return { status: 502, dados: { erro: `Provedor respondeu ${r.status}`, detalhe: dados } };
  return { status: 200, dados };
}

const provedorPlaca = () => process.env.CONSULTADEPLACA_KEY ? 'Consulta de Placa' : process.env.PLACA_API_URL ? 'genérico' : null;

async function consultarPlaca(res, placaBruta) {
  const placa = String(placaBruta).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(placa)) return json(res, 400, { erro: 'Placa inválida' });
  if (!provedorPlaca()) return json(res, 501, { erro: 'Consulta de placa não configurada (defina CONSULTADEPLACA_KEY ou PLACA_API_URL no .env)' });

  const emCache = cachePlaca.get(placa);
  if (emCache && emCache.exp > Date.now()) return json(res, emCache.status, emCache.dados);
  try {
    const r = process.env.CONSULTADEPLACA_KEY ? await consultarCDP(placa) : await consultarGenerico(placa);
    if (r.status === 200 || r.status === 404) cachePlaca.set(placa, { exp: Date.now() + 864e5, ...r }); // não paga duas vezes
    console.log(`[placa] ${placa} → ${r.status === 200 ? 'encontrada' : r.status === 404 ? 'não encontrada' : 'erro: ' + r.dados.erro}`);
    json(res, r.status, r.dados);
  } catch (e) {
    json(res, 504, { erro: 'Provedor de placa não respondeu', detalhe: e.message });
  }
}

/* ---------- 3. proxy das APIs públicas ---------- */
async function proxy(res, alvo) {
  let url;
  try { url = new URL(alvo); } catch { return json(res, 400, { erro: 'URL inválida' }); }
  if (url.protocol !== 'https:' || !HOSTS_LIBERADOS.has(url.hostname)) return json(res, 403, { erro: 'Host não liberado' });
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(12000) });
    res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/json', 'Cache-Control': 'public, max-age=3600' });
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    json(res, 504, { erro: 'API externa não respondeu', detalhe: e.message });
  }
}

/* ---------- 4. Mercado Livre ---------- */
const ehLocal = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const estados = new Set();

async function buscaML(res, u) {
  if (!ml.configurado()) return json(res, 501, { status: 'nao_configurado', erro: 'Defina ML_CLIENT_ID, ML_CLIENT_SECRET e ML_REDIRECT_URI no .env' });
  const termos = String(u.searchParams.get('q') || '').split('|').map(s => s.trim()).filter(s => s.length >= 2);
  if (!termos.length) return json(res, 400, { status: 'erro', erro: 'Informe ?q=termo (vários separados por |)' });
  const limite = Math.min(10, Math.max(1, Number(u.searchParams.get('limite')) || 4));
  try {
    json(res, 200, { status: 'ok', fonte: 'Mercado Livre', itens: await ml.buscar(termos, limite) });
  } catch (e) {
    if (e.desconectado) return json(res, 503, { status: 'desconectado', erro: 'Conecte a conta em /admin/mercadolivre' });
    console.error('[ml]', e.message, e.detalhe || '');
    json(res, 502, { status: 'erro', erro: e.message, codigo: e.status || null });
  }
}

function paginaML(res, msg = '', ok = true) {
  const s = ml.status();
  const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(`<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mercado Livre · autoPeçasX</title>
<style>body{font:16px system-ui,sans-serif;background:#0c0c0e;color:#eee;max-width:640px;margin:40px auto;padding:0 20px;line-height:1.5}
a.btn,button{display:inline-block;background:#d21f2b;color:#fff;border:0;padding:12px 20px;border-radius:999px;font:600 15px system-ui;text-decoration:none;cursor:pointer}
input{width:100%;padding:12px;border-radius:10px;border:1px solid #333;background:#16161a;color:#eee;font:14px monospace;box-sizing:border-box;margin:8px 0}
.box{background:#16161a;border:1px solid #2a2a30;border-radius:14px;padding:20px;margin:18px 0}.ok{color:#2ecc71}.erro{color:#ff6b74}code{color:#f5a524}</style>
<h1>Catálogo Mercado Livre</h1>
${msg ? `<p class="${ok ? 'ok' : 'erro'}">${esc(msg)}</p>` : ''}
<div class="box"><b>Situação:</b> ${!s.configurado ? '<span class="erro">faltam ML_CLIENT_ID, ML_CLIENT_SECRET e ML_REDIRECT_URI no .env</span>'
  : s.conectado ? `<span class="ok">conectado</span> · token renova sozinho (atual vence ${esc(new Date(s.expiraEm).toLocaleString('pt-BR'))})` : '<span class="erro">ainda não conectado</span>'}</div>
${s.configurado ? `<div class="box"><h3>1. Autorizar</h3><p>Entre com a conta do Mercado Livre dona do aplicativo e clique em permitir.</p>
<a class="btn" href="/admin/mercadolivre/autorizar" target="_blank">Autorizar no Mercado Livre</a></div>
<div class="box"><h3>2. Colar o código</h3><p>Depois de autorizar, você será levado para <code>${esc(process.env.ML_REDIRECT_URI)}</code>. Copie o endereço inteiro da barra do navegador (tem <code>?code=TG-...</code>) e cole aqui:</p>
<form action="/admin/mercadolivre/codigo"><input name="code" placeholder="https://...?code=TG-..." required><button>Conectar</button></form></div>
<div class="box"><h3>3. Testar</h3><p><a href="/api/ml/busca?q=pastilha%20de%20freio%20onix%202018" style="color:#ff6b74">/api/ml/busca?q=pastilha de freio onix 2018</a></p></div>` : ''}
<p><a href="/" style="color:#aaa">← voltar ao site</a></p></html>`);
}


/* ---------- roteamento ---------- */
function handler(req, res) {
  const u = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido' });
  const mPlaca = u.pathname.match(/^\/api\/placa\/([^/]+)$/);
  if (mPlaca) return consultarPlaca(res, mPlaca[1]);
  if (u.pathname === '/api/proxy') return proxy(res, u.searchParams.get('url') || '');
  if (u.pathname === '/api/ml/busca') return buscaML(res, u);
  if (u.pathname === '/api/ml/status') return json(res, 200, ml.status());
  if (u.pathname.startsWith('/admin/mercadolivre')) {
    if (!ehLocal(req)) return json(res, 403, { erro: 'Abra esta página no computador onde o servidor está rodando (localhost).' });
    if (u.pathname === '/admin/mercadolivre/autorizar') {
      if (!ml.configurado()) return paginaML(res, 'Configure o .env primeiro.', false);
      const st = crypto.randomBytes(12).toString('hex'); estados.add(st);
      res.writeHead(302, { Location: ml.linkAutorizacao(st) }); return res.end();
    }
    if (u.pathname === '/admin/mercadolivre/codigo') {
      let bruto = String(u.searchParams.get('code') || '').trim();
      let code = bruto, st = null;
      try { const x = new URL(bruto); code = x.searchParams.get('code') || ''; st = x.searchParams.get('state'); } catch { /* colou só o código */ }
      if (st && !estados.has(st)) return paginaML(res, 'Esse link não foi gerado por este servidor. Clique em "Autorizar" de novo.', false);
      if (!/^TG-/.test(code)) return paginaML(res, 'Não encontrei o código (começa com TG-). Cole o endereço completo.', false);
      return ml.conectar(code)
        .then(() => { if (st) estados.delete(st); paginaML(res, 'Conta conectada! O catálogo do Mercado Livre já aparece no site.'); })
        .catch(e => paginaML(res, 'Falhou: ' + e.message + '. O código vale poucos minutos e só uma vez; autorize de novo.', false));
    }
    return paginaML(res);
  }
  if (u.pathname === '/health') return json(res, 200, { ok: true, placaConfigurada: !!provedorPlaca(), provedorPlaca: provedorPlaca(), mercadoLivre: ml.status() });
  // Em produção, a Vercel serve os arquivos estáticos diretamente.
  // Esta rota de fallback existe apenas para o servidor local.
  servirArquivo(req, res, u.pathname);
}

if (require.main === module) {
  const servidor = http.createServer(handler);
  servidor.listen(PORTA, () => {
    console.log(`autoPeçasX rodando em http://localhost:${PORTA}`);
    console.log(provedorPlaca() ? `Consulta de placa: ${provedorPlaca()}` : 'Consulta de placa: modo demonstração (configure o .env)');
    const s = ml.status();
    console.log(!s.configurado ? 'Mercado Livre: não configurado (veja .env.example)' : s.conectado ? 'Mercado Livre: conectado' : `Mercado Livre: conecte em http://localhost:${PORTA}/admin/mercadolivre`);
  });
}
module.exports = http.createServer(handler);
module.exports.handler = handler;
