/* =========================================================
   fipeService — veículos (marca → modelo → ano) pela API FIPE.
   Tenta cada URL base em ordem; se todas falharem (sem internet,
   limite diário atingido, bloqueio de CORS), usa a lista local
   de js/data/veiculosFallback.js — modo degradado da seção 8.2.

   Se a Tabela FIPE foi baixada com "npm run baixar-fipe"
   (js/data/fipeLocal.js), marcas e modelos — e os anos, quando
   baixados — vêm do arquivo: sem internet e sem limite diário.
   ========================================================= */
window.APX = window.APX || {};

APX.fipe = (() => {
  const cfg = () => APX.config.fipe;
  let baseAtiva = null;   // primeira base que respondeu
  let modo = 'api';       // 'api' | 'local' | 'offline'
  const TIPO_LOCAL = { cars: 'carros', motorcycles: 'motos', trucks: 'caminhoes' };
  const local = () => APX.dados?.fipe?.tipos?.[TIPO_LOCAL[cfg().tipo]] || null;
  const marcaLocal = cod => local()?.marcas.find(m => m.codigo === String(cod)) || null;

  async function chamar(caminho) {
    const headers = cfg().token ? { 'X-Subscription-Token': cfg().token } : {};
    const bases = baseAtiva ? [baseAtiva, ...cfg().bases.filter(b => b !== baseAtiva)] : cfg().bases;
    let ultimoErro;
    for (const base of bases) {
      try {
        const dados = await APX.http.getJson(base + caminho, { headers, timeoutMs: cfg().timeoutMs });
        baseAtiva = base;
        modo = 'api';
        return dados;
      } catch (e) { ultimoErro = e; }
    }
    throw ultimoErro;
  }

  // ---- fallback local ----
  const FB = () => APX.dados.veiculosFallback;

  async function marcas() {
    if (local()) { modo = 'local'; return local().marcas.map(m => ({ codigo: m.codigo, nome: m.nome })); }
    try {
      const lista = await chamar(`/${cfg().tipo}/brands`);
      return lista.map(m => ({ codigo: String(m.code), nome: m.name }));
    } catch {
      modo = 'offline';
      return FB().marcas.map(m => ({ codigo: m.codigo, nome: m.nome }));
    }
  }

  async function modelos(codMarca) {
    if (modo === 'offline' || String(codMarca).startsWith('fb-')) {
      return (FB().modelos[codMarca] || []).map((nome, i) => ({ codigo: `${codMarca}-${i}`, nome }));
    }
    const ml = marcaLocal(codMarca);
    if (ml) return ml.modelos.map(m => ({ codigo: m.codigo, nome: m.nome }));
    const lista = await chamar(`/${cfg().tipo}/brands/${codMarca}/models`);
    return lista.map(m => ({ codigo: String(m.code), nome: m.name }));
  }

  async function anos(codMarca, codModelo) {
    if (modo === 'offline' || String(codMarca).startsWith('fb-')) {
      const out = [];
      for (let a = 2026; a >= 2005; a--) out.push({ codigo: `${a}-1`, nome: `${a} Flex` });
      return out;
    }
    const md = marcaLocal(codMarca)?.modelos.find(m => m.codigo === String(codModelo));
    if (md?.anos) return md.anos;
    try {
      const lista = await chamar(`/${cfg().tipo}/brands/${codMarca}/models/${codModelo}/years`);
      return lista.map(a => ({ codigo: a.code, nome: a.name.replace(/^32000/, 'Zero km') }));
    } catch (e) {
      if (!md) throw e;
      // modelo da base local sem anos baixados e API fora: anos genéricos
      const out = [];
      for (let a = new Date().getFullYear() + 1; a >= 1990; a--) out.push({ codigo: `${a}-1`, nome: String(a) });
      return out;
    }
  }

  // Preço FIPE do veículo (informativo)
  async function detalhe(codMarca, codModelo, codAno) {
    if (modo === 'offline' || String(codMarca).startsWith('fb-')) return null;
    try {
      const d = await chamar(`/${cfg().tipo}/brands/${codMarca}/models/${codModelo}/years/${codAno}`);
      return { preco: d.price, combustivel: d.fuel, codigoFipe: d.codeFipe, referencia: d.referenceMonth };
    } catch { return null; }
  }

  /* Converte nomes da FIPE em algo comparável com o catálogo:
     "GM - Chevrolet" → "Chevrolet"; "ONIX HATCH LT 1.0 8V" → família "ONIX", motor "1.0" */
  function normalizarVeiculo(marcaNome, modeloNome, anoNome) {
    const marca = marcaNome
      .replace(/^GM\s*-\s*/i, '').replace(/^VW\s*-\s*/i, '')
      .replace(/volkswagen/i, 'Volkswagen').trim();
    const motor = (modeloNome.match(/\b(\d\.\d)\b/) || [])[1] || null;
    const ano = /zero/i.test(anoNome) ? new Date().getFullYear() : parseInt(anoNome, 10);
    return { marca, modelo: modeloNome, motor, ano };
  }

  const geradoEm = () => APX.dados?.fipe?.geradoEm || null;
  return { marcas, modelos, anos, detalhe, normalizarVeiculo, geradoEm, get modo() { return modo; }, get base() { return baseAtiva; } };
})();
