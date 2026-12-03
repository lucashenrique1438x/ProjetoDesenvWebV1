/* Utilitário HTTP: fetch com timeout + cache em sessionStorage.
   O cache evita gastar o limite diário da API FIPE (seção 7.2: cache com TTL). */
window.APX = window.APX || {};

APX.http = (() => {
  const TTL_PADRAO = 1000 * 60 * 60 * 6; // 6 horas

  function lerCache(chave) {
    try {
      const bruto = sessionStorage.getItem('apx:' + chave);
      if (!bruto) return null;
      const { exp, dados } = JSON.parse(bruto);
      if (Date.now() > exp) { sessionStorage.removeItem('apx:' + chave); return null; }
      return dados;
    } catch { return null; }
  }

  function gravarCache(chave, dados, ttl) {
    try { sessionStorage.setItem('apx:' + chave, JSON.stringify({ exp: Date.now() + ttl, dados })); } catch {}
  }

  async function getJson(url, { timeoutMs = 7000, headers = {}, cache = true, ttl = TTL_PADRAO } = {}) {
    if (cache) {
      const emCache = lerCache(url);
      if (emCache) return emCache;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      let resp;
      try {
        resp = await fetch(url, { headers, signal: ctrl.signal });
      } catch (erroRede) {
        // bloqueio de CORS ou rede: se o site roda pelo server.js, tenta pelo proxy dele
        const podeProxy = APX.config?.proxy && typeof location !== 'undefined' && /^https?:/.test(location.protocol) && /^https?:\/\//.test(url);
        if (!podeProxy || ctrl.signal.aborted) throw erroRede;
        resp = await fetch(APX.config.proxy + encodeURIComponent(url), { headers, signal: ctrl.signal });
      }
      if (!resp.ok) {
        const erro = new Error(`HTTP ${resp.status} em ${url}`);
        erro.status = resp.status;
        throw erro;
      }
      const dados = await resp.json();
      if (cache) gravarCache(url, dados, ttl);
      return dados;
    } finally {
      clearTimeout(timer);
    }
  }

  return { getJson };
})();
