/* Testes do server.js (sobe numa porta aleatória e faz requisições reais a ele) */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

describe('server.js', () => {
  let servidor, base, provedor, urlProvedor, chamadas = 0;

  before(async () => {
    // provedor de placa falso
    provedor = http.createServer((req, res) => {
      chamadas++;
      if (req.url.includes('ZZZ9Z99')) { res.writeHead(404); return res.end('{}'); }
      if (req.headers.authorization !== 'Bearer segredo') { res.writeHead(401); return res.end('{"erro":"token"}'); }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ placa: 'ABC1D23', marca_modelo: 'CHEV/ONIX 1.0MT LT', ano_modelo: '2018' }));
    }).listen(0);
    await new Promise(r => provedor.once('listening', r));
    urlProvedor = `http://127.0.0.1:${provedor.address().port}/v1/placa/{placa}`;

    process.env.PLACA_API_URL = urlProvedor;
    process.env.PLACA_API_TOKEN = 'segredo';
    process.env.PLACA_API_HEADER = 'Authorization: Bearer {token}';
    servidor = require('../server.js').listen(0);
    await new Promise(r => servidor.once('listening', r));
    base = `http://127.0.0.1:${servidor.address().port}`;
  });
  after(() => { servidor.close(); provedor.close(); });

  it('serve o index.html', async () => {
    const r = await fetch(base + '/');
    assert.equal(r.status, 200);
    assert.match(await r.text(), /autoPeçasX/);
  });
  it('não expõe .env, server.js nem testes', async () => {
    for (const c of ['/.env', '/server.js', '/tests/servidor.test.js', '/../package.json']) {
      assert.notEqual((await fetch(base + c)).status, 200, c);
    }
  });
  it('consulta a placa no provedor com o token no cabeçalho', async () => {
    const r = await fetch(base + '/api/placa/abc-1d23');
    assert.equal(r.status, 200);
    const d = await r.json();
    assert.equal(d.marca_modelo, 'CHEV/ONIX 1.0MT LT');
  });
  it('guarda a placa em cache (não paga duas vezes)', async () => {
    const antes = chamadas;
    await fetch(base + '/api/placa/ABC1D23');
    assert.equal(chamadas, antes);
  });
  it('placa inválida → 400; inexistente → 404', async () => {
    assert.equal((await fetch(base + '/api/placa/12')).status, 400);
    assert.equal((await fetch(base + '/api/placa/ZZZ9Z99')).status, 404);
  });
  it('proxy recusa hosts fora da lista', async () => {
    const r = await fetch(base + '/api/proxy?url=' + encodeURIComponent('https://exemplo.com/x'));
    assert.equal(r.status, 403);
  });
});
