/* Testes do scripts/baixar-fipe.js contra uma "API FIPE" falsa */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const vm = require('node:vm');

describe('npm run baixar-fipe', () => {
  let falso, base, limite = Infinity, contagem = 0;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fipe-'));
  const saida = path.join(dir, 'fipeLocal.js'), progresso = path.join(dir, 'prog.json');

  before(async () => {
    falso = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (++contagem > limite) { res.statusCode = 429; return res.end('{"error":"limit"}'); }
      const u = req.url;
      if (u === '/cars/brands') return res.end(JSON.stringify([{ code: '23', name: 'GM - Chevrolet' }, { code: '59', name: 'VW - VolksWagen' }]));
      if (u === '/cars/brands/23/models') return res.end(JSON.stringify([{ code: 8085, name: 'ONIX HATCH LT 1.0' }, { code: 9001, name: 'TRACKER 1.2 Turbo' }]));
      if (u === '/cars/brands/59/models') return res.end(JSON.stringify([{ code: 5940, name: 'GOL 1.0' }]));
      if (/\/models\/\d+\/years$/.test(u)) return res.end(JSON.stringify([{ code: '32000-1', name: '32000 Gasolina' }, { code: '2018-1', name: '2018 Gasolina' }]));
      res.statusCode = 404; res.end('{}');
    }).listen(0);
    await new Promise(r => falso.once('listening', r));
    base = `http://127.0.0.1:${falso.address().port}`;
  });
  after(() => { falso.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  const rodar = (...args) => new Promise(resolve => {
    execFile(process.execPath, [path.join(__dirname, '..', 'scripts', 'baixar-fipe.js'), ...args], {
      env: { ...process.env, FIPE_BASE: base, FIPE_SAIDA: saida, FIPE_PROGRESSO: progresso, FIPE_PAUSA_MS: '0', FIPE_TOKEN: '' }
    }, (erro, stdout) => resolve({ codigo: erro ? erro.code : 0, stdout }));
  });
  const ler = () => { const ctx = {}; ctx.window = ctx; vm.runInNewContext(fs.readFileSync(saida, 'utf8'), ctx); return ctx.APX.dados.fipe; };

  it('baixa marcas e modelos e gera js/data/fipeLocal.js', async () => {
    const r = await rodar();
    assert.equal(r.codigo, 0, r.stdout);
    const f = ler();
    assert.equal(f.tipos.carros.marcas.length, 2);
    assert.equal(f.tipos.carros.marcas[0].modelos[0].nome, 'ONIX HATCH LT 1.0');
    assert.equal(f.tipos.carros.completo, true);
  });

  it('com --anos, para no limite diário e continua de onde parou na próxima vez', async () => {
    contagem = 0; limite = 1;                       // só 1 requisição "hoje"
    const r1 = await rodar('--anos');
    assert.equal(r1.codigo, 2);
    assert.match(r1.stdout, /Limite diário/);
    let f = ler();
    const comAnos = f.tipos.carros.marcas.flatMap(m => m.modelos).filter(m => m.anos).length;
    assert.equal(comAnos, 1);
    contagem = 0; limite = Infinity;                 // "dia seguinte"
    const r2 = await rodar('--anos');
    assert.equal(r2.codigo, 0, r2.stdout);
    f = ler();
    const todos = f.tipos.carros.marcas.flatMap(m => m.modelos);
    assert.ok(todos.every(m => m.anos));
    assert.equal(todos[0].anos[0].nome, 'Zero km Gasolina');
    assert.ok(contagem <= 2, `refez requisições: ${contagem}`); // só os 2 modelos que faltavam
  });

  it('o site usa a base baixada (modo local) sem chamar a API', async () => {
    const { carregar, BASE } = require('./carregar');
    const ctxFipe = ler();
    let chamadas = 0;
    const APX = carregar(BASE, { fetch: async () => { chamadas++; throw new Error('sem rede'); } });
    APX.dados.fipe = ctxFipe;
    const marcas = await APX.fipe.marcas();
    assert.equal(APX.fipe.modo, 'local');
    assert.equal(marcas.length, 2);
    const modelos = await APX.fipe.modelos('23');
    assert.equal(modelos[1].nome, 'TRACKER 1.2 Turbo');
    const anos = await APX.fipe.anos('23', '8085');
    assert.equal(anos[1].nome, '2018 Gasolina');
    assert.equal(chamadas, 0);
  });
});
