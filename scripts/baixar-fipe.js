#!/usr/bin/env node
/* =========================================================
   baixar-fipe.js — baixa a Tabela FIPE (marcas, modelos e,
   opcionalmente, anos) para dentro do projeto.

     npm run baixar-fipe                   carros: marcas + modelos (~100 requisições)
     npm run baixar-fipe -- --tipo=todos   carros, motos e caminhões
     npm run baixar-fipe -- --anos         também os anos de cada modelo (milhares
                                           de requisições: retoma de onde parou)

   A API FIPE gratuita permite ~500 requisições por dia (1.000 com
   token gratuito em fipe.api.br/register → FIPE_TOKEN no .env).
   Se o limite acabar no meio, o script salva o progresso e é só
   rodar de novo no dia seguinte: ele continua de onde parou.

   Resultado: js/data/fipeLocal.js (o site carrega sozinho).
   Node 18+, sem dependências.
   ========================================================= */
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const SAIDA = process.env.FIPE_SAIDA || path.join(RAIZ, 'js', 'data', 'fipeLocal.js');
const PROGRESSO = process.env.FIPE_PROGRESSO || path.join(RAIZ, 'scripts', '.fipe-progresso.json');

// .env simples (FIPE_TOKEN)
const arqEnv = path.join(RAIZ, '.env');
if (fs.existsSync(arqEnv)) {
  for (const l of fs.readFileSync(arqEnv, 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v === undefined ? true : v];
}));
const BASE = process.env.FIPE_BASE || 'https://fipe.parallelum.com.br/api/v2';
const TOKEN = args.token || process.env.FIPE_TOKEN || '';
const COM_ANOS = !!args.anos;
const PAUSA_MS = Number(process.env.FIPE_PAUSA_MS ?? 250);
const TIPOS_API = { carros: 'cars', motos: 'motorcycles', caminhoes: 'trucks' };
const tipos = args.tipo === 'todos' ? Object.keys(TIPOS_API) : String(args.tipo || 'carros').split(',');
for (const t of tipos) if (!TIPOS_API[t]) { console.error(`Tipo inválido: ${t}. Use carros, motos, caminhoes ou todos.`); process.exit(1); }

class LimiteAtingido extends Error {}
const esperar = ms => new Promise(r => setTimeout(r, ms));
let requisicoes = 0;

async function pedir(caminho, tentativa = 1) {
  await esperar(PAUSA_MS);
  let r;
  try {
    requisicoes++;
    r = await fetch(BASE + caminho, {
      headers: { Accept: 'application/json', ...(TOKEN ? { 'X-Subscription-Token': TOKEN } : {}) },
      signal: AbortSignal.timeout(20000)
    });
  } catch (e) {
    if (tentativa < 3) { await esperar(1500 * tentativa); return pedir(caminho, tentativa + 1); }
    throw new Error(`Sem resposta da API FIPE (${e.message})`);
  }
  if (r.status === 429) throw new LimiteAtingido('Limite diário da API FIPE atingido');
  if (r.status >= 500 && tentativa < 3) { await esperar(2000 * tentativa); return pedir(caminho, tentativa + 1); }
  if (!r.ok) throw new Error(`API FIPE respondeu ${r.status} em ${caminho}`);
  return r.json();
}

function lerProgresso() {
  try { return JSON.parse(fs.readFileSync(PROGRESSO, 'utf8')); }
  catch { return { tipos: {} }; }
}
function gravarAtomico(arquivo, conteudo) {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  const tmp = arquivo + '.tmp';
  fs.writeFileSync(tmp, conteudo);
  fs.renameSync(tmp, arquivo);
}
function salvar(dados) {
  dados.atualizadoEm = new Date().toISOString();
  gravarAtomico(PROGRESSO, JSON.stringify(dados));
  // arquivo que o site carrega (funciona até abrindo o index.html direto)
  const saida = { geradoEm: dados.atualizadoEm, fonte: 'Tabela FIPE (fipe.parallelum.com.br)', tipos: {} };
  for (const [tipo, d] of Object.entries(dados.tipos)) {
    saida.tipos[tipo] = {
      completo: d.marcas.every(m => m.modelos) && (!COM_ANOS || d.marcas.every(m => (m.modelos || []).every(md => md.anos))),
      marcas: d.marcas.filter(m => m.modelos).map(m => ({
        codigo: m.codigo, nome: m.nome,
        modelos: m.modelos.map(md => (md.anos ? { codigo: md.codigo, nome: md.nome, anos: md.anos } : { codigo: md.codigo, nome: md.nome }))
      }))
    };
  }
  gravarAtomico(SAIDA,
    '/* Gerado por scripts/baixar-fipe.js — não edite à mão. */\n' +
    'window.APX = window.APX || {};\nAPX.dados = APX.dados || {};\n' +
    `APX.dados.fipe = ${JSON.stringify(saida)};\n`);
}

function resumo(dados) {
  for (const [tipo, d] of Object.entries(dados.tipos)) {
    const marcas = d.marcas.length;
    const comModelos = d.marcas.filter(m => m.modelos).length;
    const modelos = d.marcas.reduce((n, m) => n + (m.modelos || []).length, 0);
    const comAnos = d.marcas.reduce((n, m) => n + (m.modelos || []).filter(md => md.anos).length, 0);
    console.log(`  ${tipo}: ${comModelos}/${marcas} marcas, ${modelos} modelos${COM_ANOS ? `, anos em ${comAnos}/${modelos}` : ''}`);
  }
}

async function main() {
  const dados = lerProgresso();
  console.log(`Baixando Tabela FIPE (${tipos.join(', ')})${COM_ANOS ? ' com anos' : ''}${TOKEN ? ' — com token' : ''}...`);
  try {
    for (const tipo of tipos) {
      const api = TIPOS_API[tipo];
      const d = dados.tipos[tipo] = dados.tipos[tipo] || { marcas: [] };
      if (!d.marcas.length) {
        d.marcas = (await pedir(`/${api}/brands`)).map(m => ({ codigo: String(m.code), nome: m.name }));
        salvar(dados);
      }
      for (const [i, m] of d.marcas.entries()) {
        if (!m.modelos) {
          m.modelos = (await pedir(`/${api}/brands/${m.codigo}/models`)).map(x => ({ codigo: String(x.code), nome: x.name }));
          process.stdout.write(`\r  ${tipo}: modelos ${i + 1}/${d.marcas.length} (${m.nome})`.padEnd(70));
          salvar(dados);
        }
      }
      process.stdout.write('\n');
      if (COM_ANOS) {
        const total = d.marcas.reduce((n, m) => n + m.modelos.length, 0);
        let feitos = d.marcas.reduce((n, m) => n + m.modelos.filter(md => md.anos).length, 0);
        for (const m of d.marcas) {
          for (const md of m.modelos) {
            if (md.anos) continue;
            md.anos = (await pedir(`/${api}/brands/${m.codigo}/models/${md.codigo}/years`))
              .map(a => ({ codigo: a.code, nome: String(a.name).replace(/^32000/, 'Zero km') }));
            feitos++;
            if (feitos % 10 === 0 || feitos === total) { salvar(dados); process.stdout.write(`\r  ${tipo}: anos ${feitos}/${total}`.padEnd(70)); }
          }
        }
        process.stdout.write('\n');
      }
    }
    salvar(dados);
    console.log(`Concluído (${requisicoes} requisições). Arquivo: ${path.relative(RAIZ, SAIDA)}`);
    resumo(dados);
  } catch (e) {
    salvar(dados);
    process.stdout.write('\n');
    if (e instanceof LimiteAtingido) {
      console.log(`${e.message} depois de ${requisicoes} requisições. O progresso foi salvo:`);
      resumo(dados);
      console.log('Rode o mesmo comando amanhã para continuar. O site já usa o que foi baixado.');
      process.exitCode = 2;
    } else {
      console.error('Erro:', e.message, '— o progresso foi salvo; rode de novo para continuar.');
      process.exitCode = 1;
    }
  }
}

main();
