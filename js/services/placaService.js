/* =========================================================
   placaService — veículo a partir da placa.
   No Brasil não existe consulta de placa gratuita: todos os
   provedores cobram por consulta e exigem token. Por isso a
   consulta real passa pelo servidor do projeto (server.js),
   que guarda o token em variável de ambiente e chama o provedor:

     navegador → GET /api/placa/ABC1D23 → server.js → provedor

   Sem servidor/token configurado, usa a base de demonstração.
   ========================================================= */
window.APX = window.APX || {};

APX.placa = (() => {
  const limpar = p => String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const valida = p => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(limpar(p));      // antiga (ABC1234) e Mercosul (ABC1D23)
  const formatar = p => { const l = limpar(p); return l.length > 3 ? `${l.slice(0, 3)}-${l.slice(3, 7)}` : l; };

  // Base de demonstração (veículos fictícios), no mesmo formato da consulta real
  const DEMO = {
    ABC1D23: { marca: 'Chevrolet', modelo: 'ONIX HATCH LT 1.0 8V FlexPower 5p Mec.', versao: 'LT', anoFabricacao: 2017, anoModelo: 2018, motor: '1.0', combustivel: 'Flex', cor: 'Prata', municipio: 'Brasília', uf: 'DF' },
    BRA2E19: { marca: 'Volkswagen', modelo: 'GOL 1.0 Flex 12V 5p', versao: null, anoFabricacao: 2019, anoModelo: 2020, motor: '1.0', combustivel: 'Flex', cor: 'Branca', municipio: 'Brasília', uf: 'DF' },
    XYZ9K87: { marca: 'Hyundai', modelo: 'HB20 Comfort 1.0 Flex 12V', versao: 'Comfort', anoFabricacao: 2022, anoModelo: 2022, motor: '1.0', combustivel: 'Flex', cor: 'Preta', municipio: 'Taguatinga', uf: 'DF' },
    JKL4M56: { marca: 'Toyota', modelo: 'COROLLA XEi 2.0 Flex 16V Aut.', versao: 'XEi', anoFabricacao: 2018, anoModelo: 2019, motor: '2.0', combustivel: 'Flex', cor: 'Cinza', municipio: 'Brasília', uf: 'DF' },
    PQR7S89: { marca: 'Fiat', modelo: 'ARGO DRIVE 1.0 6V Flex', versao: 'Drive', anoFabricacao: 2020, anoModelo: 2021, motor: '1.0', combustivel: 'Flex', cor: 'Vermelha', municipio: 'Valparaíso de Goiás', uf: 'GO' }
  };

  /* ---------- conversão da resposta do provedor ---------- */
  // abreviações usadas pelo DETRAN em "marca/modelo" (ex.: "CHEV/ONIX 1.0MT LT", "VW/GOL 1.0 GIV")
  const MARCAS = {
    CHEV: 'Chevrolet', CHEVROLET: 'Chevrolet', GM: 'Chevrolet', 'GM - CHEVROLET': 'Chevrolet',
    VW: 'Volkswagen', VOLKSWAGEN: 'Volkswagen', 'VW - VOLKSWAGEN': 'Volkswagen',
    FIAT: 'Fiat', FORD: 'Ford', HONDA: 'Honda', HYUNDAI: 'Hyundai', TOYOTA: 'Toyota',
    RENAULT: 'Renault', NISSAN: 'Nissan', JEEP: 'Jeep', PEUGEOT: 'Peugeot', CITROEN: 'Citroën',
    MMC: 'Mitsubishi', MITSUBISHI: 'Mitsubishi', KIA: 'Kia', CAOA: 'Caoa Chery', CHERY: 'Caoa Chery', BYD: 'BYD'
  };
  const marcaLegivel = m => {
    const k = String(m || '').toUpperCase().replace(/^I\//, '').trim();
    return MARCAS[k] || (k ? k[0] + k.slice(1).toLowerCase() : '');
  };

  // procura um campo em qualquer nível do JSON, sem diferenciar maiúsculas
  function achar(obj, nomes, prof = 0) {
    if (!obj || typeof obj !== 'object' || prof > 4) return undefined;
    const chave = k => k.toLowerCase().replace(/[_\s-]/g, '');
    for (const nome of nomes) { // a ordem dos nomes define a prioridade
      for (const [k, v] of Object.entries(obj)) {
        if (chave(k) === nome && v !== null && v !== '' && typeof v !== 'object') return v;
      }
    }
    for (const v of Object.values(obj)) {
      const r = achar(v, nomes, prof + 1);
      if (r !== undefined) return r;
    }
    return undefined;
  }

  function normalizarResposta(json) {
    let marca = achar(json, ['marca', 'fabricante', 'brand']);
    let modelo = achar(json, ['modelo', 'model']);
    const marcaModelo = achar(json, ['marcamodelo']);
    if ((!marca || !modelo) && marcaModelo) {
      const [m, ...resto] = String(marcaModelo).split('/');
      marca = marca || m; modelo = modelo || resto.join('/');
    }
    if (marca && modelo && String(modelo).includes('/')) { // "CHEV/ONIX" dentro de modelo
      const [m, ...resto] = String(modelo).split('/');
      if (marcaLegivel(m) === marcaLegivel(marca) || MARCAS[String(m).toUpperCase()]) modelo = resto.join('/');
    }
    // Alguns provedores (ex.: Consulta de Placa) deixam "model" nulo em parte dos registros e só
    // preenchem a versão completa (ex.: "Uno Mille Economy 1.0 Flex 4p"); nesse caso ela vira o modelo,
    // em vez de descartarmos a consulta inteira por faltar um campo "modelo" que o provedor não tem.
    let versaoUsadaComoModelo = false;
    if (!modelo) {
      const versaoFallback = achar(json, ['versao', 'version']);
      if (versaoFallback) { modelo = versaoFallback; versaoUsadaComoModelo = true; }
    }
    if (!marca || !modelo) return null;
    modelo = String(modelo).trim();
    const int = x => { const n = parseInt(x, 10); return Number.isFinite(n) && n > 1900 ? n : null; };
    const anoModelo = int(achar(json, ['anomodelo', 'modelyear', 'ano', 'year']));
    const anoFabricacao = int(achar(json, ['anofabricacao', 'manufactureyear', 'anofab'])) || anoModelo;
    const motorTxt = achar(json, ['motor', 'motorizacao', 'cilindrada']);
    const versaoTxt = String(achar(json, ['versao', 'version']) || '');
    const motor = (String(motorTxt || '').match(/(\d\.\d)/) || modelo.match(/(\d\.\d)/) || versaoTxt.match(/(\d\.\d)/) || [])[1] || null;
    const extra = k => { const v = achar(json, k); return v === undefined ? null : String(v).trim() || null; };
    return {
      marca: marcaLegivel(String(marca).replace(/^I\//i, '').split('/')[0]),
      modelo,
      versao: versaoUsadaComoModelo ? null : extra(['versao', 'version']),
      ano: anoModelo || anoFabricacao,
      anoModelo: anoModelo || anoFabricacao,
      anoFabricacao,
      motor,
      combustivel: extra(['combustivel', 'fuel']),
      cor: extra(['cor', 'color']),
      municipio: extra(['municipio', 'cidade', 'city']),
      uf: extra(['uf', 'state']),
      situacao: extra(['situacao', 'situacaoveiculo']),
      rouboFurto: achar(json, ['theft', 'rouboFurto'.toLowerCase()]) === true
    };
  }

  /* ---------- consulta ---------- */
  async function consultarServidor(placa) {
    const url = APX.config.placa.endpoint.replace('{placa}', placa);
    const resp = await fetch(url, { headers: { Accept: 'application/json' } });
    const ehJson = (resp.headers.get('content-type') || '').includes('application/json');
    if (!ehJson) throw Object.assign(new Error('Servidor de placa ausente'), { indisponivel: true }); // site estático, sem server.js
    if (resp.status === 404) throw Object.assign(new Error('Não encontramos essa placa.'), { naoEncontrada: true });
    if (resp.status === 501) throw Object.assign(new Error('Consulta de placa não configurada no servidor'), { indisponivel: true, status: 501 });
    if (!resp.ok) {
      const d = await resp.json().catch(() => ({}));
      throw Object.assign(new Error(d.erro || `Servidor de placa respondeu ${resp.status}`), { provedorErro: true, status: resp.status });
    }
    const v = normalizarResposta(await resp.json());
    if (!v) throw Object.assign(new Error('O provedor não retornou marca e modelo para esta placa.'), { naoEncontrada: true });
    return v;
  }

  async function consultar(placaBruta) {
    if (!valida(placaBruta)) throw Object.assign(new Error('Placa inválida. Use o formato ABC-1D23 ou ABC-1234.'), { invalida: true });
    const placa = limpar(placaBruta);

    // 1) placas que o cliente já identificou neste navegador
    const salva = APX.store?.get().placas?.[placa];
    if (salva) return { ...salva, ano: salva.anoModelo || salva.ano, placa: formatar(placa), fonte: 'minhas placas' };

    if (APX.config.placa.usarServidor && typeof location !== 'undefined' && /^https?:/.test(location.protocol)) {
      try {
        return { ...(await consultarServidor(placa)), placa: formatar(placa), fonte: 'consulta real' };
      } catch (e) {
        if (e.naoEncontrada) throw e;
        // servidor ausente (site estático), sem chave, ou provedor com erro → tenta a demonstração
        var erroProvedor = e.provedorErro ? e.message : null;
      }
    }
    await new Promise(r => setTimeout(r, 300));
    const v = DEMO[placa];
    if (!v) {
      if (erroProvedor) throw Object.assign(new Error(`A consulta de placa falhou: ${erroProvedor}.`), { naoEncontrada: true, provedorErro: true });
      throw Object.assign(new Error('Não encontramos essa placa.'), { naoEncontrada: true, demo: true });
    }
    return { ...v, ano: v.anoModelo, placa: formatar(placa), fonte: 'demonstração' };
  }

  return { consultar, valida, formatar, limpar, normalizarResposta, marcaLegivel, exemplos: Object.keys(DEMO) };
})();
