/* Testes da integração com o Mercado Livre, usando um "Mercado Livre falso" local */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

describe('catálogo Mercado Livre (ml.js + server.js)', () => {
  let falso, servidor, base, ml;
  const chamadas = [];
  const arqToken = path.join(os.tmpdir(), `ml-token-teste-${process.pid}.json`);

  before(async () => {
    falso = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://x');
      let corpo = '';
      req.on('data', c => (corpo += c));
      req.on('end', () => {
        chamadas.push({ caminho: u.pathname, q: u.searchParams.get('q'), auth: req.headers.authorization, corpo });
        res.setHeader('Content-Type', 'application/json');
        if (u.pathname === '/oauth/token') {
          const p = new URLSearchParams(corpo);
          if (p.get('grant_type') === 'authorization_code' && p.get('code') === 'TG-valido') {
            return res.end(JSON.stringify({ access_token: 'APP_USR-1', refresh_token: 'TG-refresh-1', expires_in: 21600, user_id: 42 }));
          }
          if (p.get('grant_type') === 'refresh_token' && p.get('refresh_token') === 'TG-refresh-velho') {
            return res.end(JSON.stringify({ access_token: 'APP_USR-novo', refresh_token: 'TG-refresh-2', expires_in: 21600, user_id: 42 }));
          }
          res.statusCode = 400; return res.end(JSON.stringify({ error: 'invalid_grant', message: 'código inválido' }));
        }
        if (u.pathname === '/sites/MLB/search') {
          if (!/^Bearer APP_USR/.test(req.headers.authorization || '')) { res.statusCode = 403; return res.end('{"message":"forbidden"}'); }
          return res.end(JSON.stringify({ results: [
            { id: 'MLB1', title: `Pastilha Freio Dianteira Onix 2018 (${u.searchParams.get('q')})`, price: 89.9, currency_id: 'BRL',
              thumbnail: 'http://http2.mlstatic.com/D_123-I.jpg', permalink: 'https://produto.mercadolivre.com.br/MLB-1', condition: 'new',
              shipping: { free_shipping: true }, attributes: [{ id: 'BRAND', value_name: 'Cobreq' }, { id: 'PART_NUMBER', value_name: 'N-1416' }] },
            { id: 'MLB2', title: 'Disco de freio', price: 150, currency_id: 'BRL', permalink: 'https://x/MLB-2', condition: 'used', attributes: [] }
          ] }));
        }
        res.statusCode = 404; res.end('{}');
      });
    }).listen(0);
    await new Promise(r => falso.once('listening', r));
    const urlFalso = `http://127.0.0.1:${falso.address().port}`;
    Object.assign(process.env, {
      ML_API_BASE: urlFalso, ML_AUTH_BASE: urlFalso, ML_TOKEN_FILE: arqToken,
      ML_CLIENT_ID: '123', ML_CLIENT_SECRET: 'segredo', ML_REDIRECT_URI: 'https://www.google.com/'
    });
    ml = require('../ml.js');
    servidor = require('../server.js').listen(0);
    await new Promise(r => servidor.once('listening', r));
    base = `http://127.0.0.1:${servidor.address().port}`;
  });
  after(() => { servidor.close(); falso.close(); fs.rmSync(arqToken, { force: true }); });

  it('sem conta conectada, a busca avisa "desconectado"', async () => {
    fs.rmSync(arqToken, { force: true });
    const r = await fetch(base + '/api/ml/busca?q=pastilha');
    assert.equal(r.status, 503);
    assert.equal((await r.json()).status, 'desconectado');
  });

  it('link de autorização leva client_id, redirect e state', () => {
    const link = new URL(ml.linkAutorizacao('abc'));
    assert.equal(link.searchParams.get('client_id'), '123');
    assert.equal(link.searchParams.get('redirect_uri'), 'https://www.google.com/');
    assert.equal(link.searchParams.get('state'), 'abc');
  });

  it('página de conexão aceita o endereço colado e salva o token', async () => {
    const colado = 'https://www.google.com/?code=TG-valido';
    const r = await fetch(base + '/admin/mercadolivre/codigo?code=' + encodeURIComponent(colado));
    assert.match(await r.text(), /Conta conectada/);
    assert.equal(JSON.parse(fs.readFileSync(arqToken, 'utf8')).access_token, 'APP_USR-1');
  });

  it('código errado mostra erro', async () => {
    const r = await fetch(base + '/admin/mercadolivre/codigo?code=TG-errado');
    assert.match(await r.text(), /Falhou/);
  });

  it('busca várias peças, converte para o formato do site e remove repetidos', async () => {
    ml._limparCache();
    const r = await fetch(base + '/api/ml/busca?limite=3&q=' + encodeURIComponent('pastilha de freio onix 2018|disco de freio onix 2018'));
    assert.equal(r.status, 200);
    const d = await r.json();
    assert.equal(d.status, 'ok');
    const p = d.itens.find(i => i.marca === 'Cobreq');
    assert.equal(p.codigo, 'N-1416');
    assert.equal(p.condicao, 'novo');
    assert.equal(p.imagem, 'https://http2.mlstatic.com/D_123-O.jpg');
    assert.ok(p.freteGratis);
    assert.equal(new Set(d.itens.map(i => i.id)).size, d.itens.length);
    const busca = chamadas.find(c => c.caminho === '/sites/MLB/search');
    assert.equal(busca.auth, 'Bearer APP_USR-1');
  });

  it('renova o token vencido sozinho', async () => {
    ml._limparCache();
    fs.writeFileSync(arqToken, JSON.stringify({ access_token: 'APP_USR-velho', refresh_token: 'TG-refresh-velho', expira_em: Date.now() - 1000 }));
    const itens = await ml.buscar(['amortecedor onix 2018'], 2);
    assert.ok(itens.length > 0);
    const salvo = JSON.parse(fs.readFileSync(arqToken, 'utf8'));
    assert.equal(salvo.access_token, 'APP_USR-novo');
    assert.equal(salvo.refresh_token, 'TG-refresh-2');
  });

  it('o arquivo de token não é servido pelo site', async () => {
    assert.notEqual((await fetch(base + '/.ml-token.json')).status, 200);
    assert.notEqual((await fetch(base + '/ml.js')).status, 200);
  });
});
