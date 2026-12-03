/* Testes do provedor "Consulta de Placa" no server.js, com um provedor falso local */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { carregar, BASE } = require('./carregar');

describe('consulta de placa: Consulta de Placa (consultadeplaca.net)', () => {
  let falso, servidor, base;
  const pedidos = [];
  before(async () => {
    falso = http.createServer((req, res) => {
      let corpo = '';
      req.on('data', c => (corpo += c));
      req.on('end', () => {
        const plate = JSON.parse(corpo || '{}').plate;
        pedidos.push({ caminho: req.url, metodo: req.method, auth: req.headers.authorization, idem: req.headers['idempotency-key'], plate });
        res.setHeader('Content-Type', 'application/json');
        if (req.headers.authorization !== 'Bearer cdp_test_abc') { res.statusCode = 401; return res.end('{"code":"invalid_api_key"}'); }
        if (plate === 'TST0001') { res.statusCode = 201; return res.end(JSON.stringify({ result: 'found', vehicle: {
          brand: 'FIAT', model: 'UNO', version: 'Uno Mille Economy 1.0 Flex 4p', manufacture_year: 2012, model_year: 2013,
          color: 'PRATA', fuel: 'ALCOOL/GASOLINA', city: 'FORTALEZA', state: 'CE', type: 'AUTOMOVEL', theft: false } })); }
        if (plate === 'TST0002') { res.statusCode = 201; return res.end('{"result":"not_found","vehicle":null}'); }
        if (plate === 'TST0003') { res.statusCode = 503; return res.end('{"code":"service_unavailable"}'); }
        res.statusCode = 403; res.end('{"code":"test_plate_required"}');
      });
    }).listen(0);
    await new Promise(r => falso.once('listening', r));
    process.env.CONSULTADEPLACA_KEY = 'cdp_test_abc';
    process.env.CONSULTADEPLACA_BASE = `http://127.0.0.1:${falso.address().port}/api/v1`;
    servidor = require('../server.js').listen(0);
    await new Promise(r => servidor.once('listening', r));
    base = `http://127.0.0.1:${servidor.address().port}`;
  });
  after(() => { servidor.close(); falso.close(); });

  it('placa encontrada: POST /lookups com chave no cabeçalho e Idempotency-Key', async () => {
    const r = await fetch(base + '/api/placa/TST0001');
    assert.equal(r.status, 200);
    const d = await r.json();
    assert.equal(d.brand, 'FIAT');
    const p = pedidos.at(-1);
    assert.equal(p.caminho, '/api/v1/lookups');
    assert.equal(p.metodo, 'POST');
    assert.equal(p.auth, 'Bearer cdp_test_abc');
    assert.match(p.idem, /^[0-9a-f-]{36}$/);
    assert.equal(p.plate, 'TST0001');
  });

  it('a resposta do provedor vira a ficha do veículo no site', async () => {
    const d = await (await fetch(base + '/api/placa/TST0001')).json();
    const APX = carregar(BASE);
    const v = APX.placa.normalizarResposta(d);
    assert.equal(v.marca, 'Fiat');
    assert.equal(v.modelo, 'UNO');
    assert.equal(v.versao, 'Uno Mille Economy 1.0 Flex 4p');
    assert.equal(v.anoFabricacao, 2012);
    assert.equal(v.anoModelo, 2013);
    assert.equal(v.motor, '1.0');
    assert.equal(v.combustivel, 'ALCOOL/GASOLINA');
    assert.equal(v.municipio, 'FORTALEZA');
    assert.equal(v.uf, 'CE');
    // e casa com o catálogo (filtro de óleo do Uno 2010–2021)
    assert.equal(APX.catalogo.compativel('APX-MO-1004', v), true);
  });

  it('segunda consulta da mesma placa sai do cache (não cobra de novo)', async () => {
    const antes = pedidos.length;
    await fetch(base + '/api/placa/TST0001');
    assert.equal(pedidos.length, antes);
  });

  it('placa sem cadastro → 404; provedor fora do ar → 503 com motivo', async () => {
    assert.equal((await fetch(base + '/api/placa/TST0002')).status, 404);
    const r = await fetch(base + '/api/placa/TST0003');
    assert.equal(r.status, 503);
    assert.match((await r.json()).erro, /fora do ar/);
  });

  it('chave de teste com placa real → explica que só aceita placas de teste', async () => {
    const r = await fetch(base + '/api/placa/ABC1D23');
    assert.equal(r.status, 502);
    assert.match((await r.json()).erro, /placas de teste/);
  });

  it('/health mostra o provedor configurado', async () => {
    const d = await (await fetch(base + '/health')).json();
    assert.equal(d.provedorPlaca, 'Consulta de Placa');
  });
});
