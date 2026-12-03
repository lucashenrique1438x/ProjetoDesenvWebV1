/* =========================================================
   cepService — endereço a partir do CEP.
   Tenta 4 APIs públicas em sequência (config.cep.provedores):
     ViaCEP → BrasilAPI → OpenCEP → AwesomeAPI
   e devolve sempre o mesmo formato, seja qual for a fonte.
   Se TODAS falharem (sem internet, bloqueio), ainda identifica
   o estado pela faixa do CEP, para o frete poder ser estimado.
   ========================================================= */
window.APX = window.APX || {};

APX.cep = (() => {
  const limpar = cep => String(cep).replace(/\D/g, '');
  const valido = cep => /^\d{8}$/.test(limpar(cep));
  const fmt = c => `${c.slice(0, 5)}-${c.slice(5)}`;

  // cada API usa nomes de campos diferentes: converte para um formato único
  function normalizar(d, cep, fonte) {
    const tipoNome = [d.address_type, d.address_name].filter(Boolean).join(' ');
    return {
      cep: fmt(cep),
      logradouro: d.logradouro || d.street || d.address || tipoNome || '',
      complemento: d.complemento || '',
      bairro: d.bairro || d.neighborhood || d.district || '',
      cidade: d.localidade || d.city || d.cidade || '',
      uf: (d.uf || d.state || d.estado || '').toUpperCase(),
      ibge: d.ibge || d.city_ibge || null,
      fonte
    };
  }

  // faixas de CEP por estado (Correios) — usadas só quando nenhuma API responde
  const FAIXAS_UF = [
    ['DF', 70000, 72799], ['GO', 72800, 72999], ['DF', 73000, 73699], ['GO', 73700, 76799],
    ['SP', 1000, 19999], ['RJ', 20000, 28999], ['ES', 29000, 29999], ['MG', 30000, 39999],
    ['BA', 40000, 48999], ['SE', 49000, 49999], ['PE', 50000, 56999], ['AL', 57000, 57999],
    ['PB', 58000, 58999], ['RN', 59000, 59999], ['CE', 60000, 63999], ['PI', 64000, 64999],
    ['MA', 65000, 65999], ['PA', 66000, 68899], ['AP', 68900, 68999], ['AM', 69000, 69299],
    ['RR', 69300, 69399], ['AM', 69400, 69899], ['AC', 69900, 69999], ['RO', 76800, 76999],
    ['TO', 77000, 77999], ['MT', 78000, 78899], ['MS', 79000, 79999], ['PR', 80000, 87999],
    ['SC', 88000, 89999], ['RS', 90000, 99999]
  ];
  function ufPorFaixa(cep) {
    const n = Number(cep.slice(0, 5));
    return (FAIXAS_UF.find(([, a, b]) => n >= a && n <= b) || [])[0] || '';
  }

  async function buscar(cepBruto) {
    const cep = limpar(cepBruto);
    if (!valido(cep)) throw Object.assign(new Error('CEP inválido: informe 8 dígitos.'), { invalido: true });

    let naoEncontradoEm = 0, falhas = 0;
    for (const p of APX.config.cep.provedores) {
      try {
        const d = await APX.http.getJson(p.url.replace('{cep}', cep), { timeoutMs: APX.config.cep.timeoutMs, ttl: 864e5 * 30 });
        if (!d || d.erro || d.status === 404 || d.code === 'not_found' || d.type === 'service_error') { naoEncontradoEm++; continue; }
        const e = normalizar(d, cep, p.nome);
        if (!e.uf && !e.cidade) { naoEncontradoEm++; continue; }
        return e;
      } catch (err) {
        if (err.status === 404 || err.status === 400) naoEncontradoEm++;
        else falhas++;
      }
    }
    // nenhuma API achou o CEP, mas pelo menos uma respondeu: o CEP não existe
    if (naoEncontradoEm > 0 && falhas === 0) throw Object.assign(new Error('CEP não encontrado.'), { naoEncontrado: true });

    // todas fora do ar / bloqueadas: estado pela faixa do CEP
    const uf = ufPorFaixa(cep);
    if (!uf) throw Object.assign(new Error('Não foi possível consultar o CEP agora. Tente de novo em instantes.'), { indisponivel: true });
    return { cep: fmt(cep), logradouro: '', complemento: '', bairro: '', cidade: uf === 'DF' ? 'Brasília' : '', uf, fonte: 'faixa do CEP (APIs indisponíveis)', offline: true };
  }

  return { buscar, valido, limpar, normalizar, ufPorFaixa };
})();
