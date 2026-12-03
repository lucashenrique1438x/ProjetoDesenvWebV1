/* =========================================================
   freteService — preço da entrega calculado a partir do ViaCEP.

   1. O cepService consulta o ViaCEP e devolve bairro, cidade e UF.
   2. Aqui identificamos a região (DF) ou a cidade do entorno (GO)
      e pegamos a distância da loja na tabela js/data/regioesDF.js.
   3. A distância define o preço (config.frete.faixas):
        até 5 km → R$ 10 | até 10 km → R$ 15 | acima de 10 km → R$ 30
   Fora do raio de entrega própria: transportadora, por região do país.
   ========================================================= */
window.APX = window.APX || {};

APX.frete = (() => {
  const cfg = () => APX.config.frete;
  const norm = s => ' ' + String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';

  const REGIOES_BR = {
    CO: { nome: 'Centro-Oeste', prazo: '2 a 5 dias úteis', valor: 39 },
    SE: { nome: 'Sudeste', prazo: '3 a 6 dias úteis', valor: 45 },
    S:  { nome: 'Sul', prazo: '4 a 7 dias úteis', valor: 52 },
    NE: { nome: 'Nordeste', prazo: '4 a 8 dias úteis', valor: 55 },
    N:  { nome: 'Norte', prazo: '6 a 12 dias úteis', valor: 69 }
  };
  const UF_REGIAO = {
    DF:'CO', GO:'CO', MS:'CO', MT:'CO', SP:'SE', RJ:'SE', MG:'SE', ES:'SE', PR:'S', SC:'S', RS:'S',
    BA:'NE', SE:'NE', AL:'NE', PE:'NE', PB:'NE', RN:'NE', CE:'NE', PI:'NE', MA:'NE',
    PA:'N', AM:'N', AP:'N', RR:'N', RO:'N', AC:'N', TO:'N'
  };

  /* ---------- regras puras (testadas) ---------- */
  function valorPorDistancia(km) {
    const faixa = cfg().faixas.find(f => km <= f.ateKm);
    return faixa ? faixa.valor : null;
  }

  function descreverFaixa(km) {
    const fs = cfg().faixas;
    const i = fs.findIndex(f => km <= f.ateKm);
    if (i < 0) return '';
    if (i === 0) return `até ${fs[0].ateKm} km`;
    return fs[i].ateKm === Infinity ? `acima de ${fs[i - 1].ateKm} km` : `de ${fs[i - 1].ateKm} a ${fs[i].ateKm} km`;
  }

  /* Descobre a região a partir do endereço do ViaCEP.
     Procura primeiro no texto entre parênteses do bairro (a região administrativa),
     depois no bairro inteiro e por fim no logradouro. */
  function identificarRegiao(end) {
    if (end.uf === 'DF') {
      const ra = (String(end.bairro || '').match(/\(([^)]+)\)/) || [])[1];
      const textos = [ra, end.bairro, end.logradouro].filter(Boolean).map(norm);
      for (const t of textos) {
        for (const r of APX.dados.regioesDF) {
          if (r.chaves.some(c => t.includes(norm(c)))) return { nome: r.regiao, km: r.km, identificada: true };
        }
      }
      // não reconhecida: CEP 70xxx-xxx é Plano Piloto; o resto, cidades-satélite
      const cep = String(end.cep || '').replace(/\D/g, '');
      return cep.startsWith('70')
        ? { nome: 'Plano Piloto', km: 8, identificada: false }
        : { nome: end.bairro || 'Distrito Federal', km: 25, identificada: false };
    }
    if (end.uf === 'GO') {
      const c = APX.dados.entornoGO.find(e => norm(e.cidade) === norm(end.cidade));
      if (c) return { nome: c.cidade + ' (GO)', km: c.km, identificada: true };
    }
    return null;
  }

  function transportadora(end) {
    const r = REGIOES_BR[UF_REGIAO[end.uf]];
    return r ? { tipo: 'transportadora', valor: r.valor, prazo: r.prazo, regiao: r.nome, estimativa: true } : null;
  }

  /* cota a entrega para o endereço que veio do ViaCEP */
  async function cotar(endereco) {
    const reg = identificarRegiao(endereco);
    if (!reg || reg.km > cfg().raioMaxKm) {
      const t = transportadora(endereco);
      return t ? { ...t, km: reg?.km || null } : null;
    }
    return {
      tipo: 'propria',
      regiao: reg.nome,
      km: reg.km,
      identificada: reg.identificada,
      valor: valorPorDistancia(reg.km),
      faixa: descreverFaixa(reg.km),
      prazo: cfg().prazoEntregaPropria
    };
  }

  return { cotar, valorPorDistancia, descreverFaixa, identificarRegiao };
})();
