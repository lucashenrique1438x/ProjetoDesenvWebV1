/* =========================================================
   linhaVeiculoService — LINHA ILUSTRATIVA DE PEÇAS POR VEÍCULO
   Para qualquer marca/modelo/ano (Tabela FIPE) gera a
   linha completa de reposição: freios, suspensão, motor, óleos e
   fluidos. Serve para o catálogo nunca ficar vazio enquanto a loja
   não cadastra as peças reais.

   O que é real e o que é ilustrativo:
   - O TIPO de peça é real para o veículo (todo carro tem pastilha,
     amortecedor, filtro de óleo...); peças que dependem do motor
     respeitam o combustível (diesel não tem vela nem bobina;
     elétrico não tem óleo de motor, filtros de motor nem correia).
   - Os fabricantes são marcas que de fato produzem aquele tipo de peça.
   - PREÇO, ESTOQUE e CÓDIGO são FICTÍCIOS, calculados a partir de uma
     faixa de preço de mercado do tipo de peça, ajustada pela marca e
     pelo porte do veículo. A imagem é ilustrativa.
   - A aplicação nunca sai como "confirmada": o cliente é avisado para
     confirmar com a loja antes de comprar.
   Peças cadastradas de verdade no painel têm prioridade: se o veículo
   já tem, por exemplo, uma pastilha real compatível, a pastilha
   ilustrativa não aparece.
   ========================================================= */
window.APX = window.APX || {};

APX.linha = (() => {
  const IMG = n => `img/${n}.webp`, ILU = n => `img/ilustrativas/${n}.svg`;
  /* id · categoria · nome · imagem · preço base (carro popular, R$) · fabricantes · palavras do nome real que já cobrem o tipo · aviso extra · quando se aplica */
  const TIPOS = [
    // ---------------- freios ----------------
    { id: 'PAD', cat: 'freios', nome: 'Jogo de pastilhas de freio dianteiras', img: IMG('pastilhas'), base: 119.9, fab: ['Cobreq', 'Fras-le', 'TRW', 'Bosch'], cobre: /pastilha.*diant|pastilhas? de freio diant/ },
    { id: 'DSC', cat: 'freios', nome: 'Disco de freio dianteiro (par)', img: IMG('disco'), base: 289.9, fab: ['Fremax', 'Hipper Freios', 'TRW'], cobre: /disco de freio diant/ },
    { id: 'SAP', cat: 'freios', nome: 'Jogo de sapatas de freio traseiras', img: ILU('sapata'), base: 129.9, fab: ['Fras-le', 'Cobreq'], cobre: /sapata|lona/, aviso: 'para freio traseiro a tambor — se o seu carro tem disco atrás, peça pastilhas traseiras' },
    { id: 'CIL', cat: 'freios', nome: 'Cilindro de roda traseiro', img: ILU('cilindro'), base: 69.9, fab: ['TRW', 'Controil'], cobre: /cilindro de roda/, aviso: 'só para freio traseiro a tambor' },
    { id: 'FLX', cat: 'freios', nome: 'Flexível de freio dianteiro', img: ILU('flexivel'), base: 49.9, fab: ['Fras-le', 'TRW'], cobre: /flex[ií]vel de freio/ },
    // ---------------- suspensão ----------------
    { id: 'AMD', cat: 'suspensao', nome: 'Amortecedor dianteiro (par)', img: ILU('amortecedor'), base: 489.9, fab: ['Cofap', 'Monroe', 'Nakata'], cobre: /amortecedor diant/ },
    { id: 'AMT', cat: 'suspensao', nome: 'Amortecedor traseiro (par)', img: ILU('amortecedor'), base: 389.9, fab: ['Cofap', 'Monroe', 'Nakata'], cobre: /amortecedor tras/ },
    { id: 'KBT', cat: 'suspensao', nome: 'Kit batente e coifa do amortecedor dianteiro (par)', img: ILU('batente'), base: 109.9, fab: ['Sampel', 'Cofap'], cobre: /batente|coifa/ },
    { id: 'CXM', cat: 'suspensao', nome: 'Coxim do amortecedor dianteiro', img: ILU('coxim'), base: 89.9, fab: ['Sampel', 'Axios'], cobre: /coxim do amortecedor/ },
    { id: 'BIE', cat: 'suspensao', nome: 'Bieleta da barra estabilizadora dianteira', img: IMG('bieleta'), base: 69.9, fab: ['Nakata', 'Viemar', 'TRW'], cobre: /bieleta/ },
    { id: 'PIV', cat: 'suspensao', nome: 'Pivô da bandeja de suspensão', img: IMG('bieleta'), base: 79.9, fab: ['Nakata', 'Viemar', 'TRW'], cobre: /piv[oô]/ },
    { id: 'BUC', cat: 'suspensao', nome: 'Jogo de buchas da bandeja dianteira', img: ILU('bucha'), base: 59.9, fab: ['Sampel', 'Borflex'], cobre: /bucha/ },
    { id: 'TER', cat: 'suspensao', nome: 'Terminal de direção', img: IMG('bieleta'), base: 59.9, fab: ['Nakata', 'Viemar', 'TRW'], cobre: /terminal de dire/ },
    { id: 'AXI', cat: 'suspensao', nome: 'Barra axial da caixa de direção', img: IMG('bieleta'), base: 79.9, fab: ['Nakata', 'Viemar', 'TRW'], cobre: /axial/ },
    { id: 'ROL', cat: 'suspensao', nome: 'Rolamento de roda dianteiro', img: ILU('rolamento'), base: 149.9, fab: ['SKF', 'FAG', 'NSK'], cobre: /rolamento de roda/ },
    // ---------------- motor ----------------
    { id: 'FOL', cat: 'motor', nome: 'Filtro de óleo', img: IMG('filtro-oleo'), base: 29.9, fab: ['Tecfil', 'Mann-Filter', 'Wega', 'Fram'], cobre: /filtro de [oó]leo/, motorComb: true },
    { id: 'FAR', cat: 'motor', nome: 'Filtro de ar do motor', img: IMG('filtro-ar'), base: 44.9, fab: ['Tecfil', 'Mann-Filter', 'Wega', 'Fram'], cobre: /filtro de ar/, motorComb: true },
    { id: 'FCO', cat: 'motor', nome: 'Filtro de combustível', img: IMG('filtro-comb'), base: 34.9, fab: ['Tecfil', 'Mann-Filter', 'Wega'], cobre: /filtro de combust/, so: v => !v.diesel && !v.eletrico },
    { id: 'FDS', cat: 'motor', nome: 'Filtro de combustível diesel com separador de água', img: IMG('filtro-comb'), base: 119.9, fab: ['Tecfil', 'Mann-Filter', 'Wega'], cobre: /filtro.*diesel|separador/, so: v => v.diesel },
    { id: 'FCA', cat: 'motor', nome: 'Filtro de ar-condicionado (cabine)', img: IMG('filtro-cabine'), base: 39.9, fab: ['Tecfil', 'Mann-Filter', 'Wega'], cobre: /filtro de cabine|ar.condicionado|antip[oó]len/ },
    { id: 'VEL', cat: 'motor', nome: 'Jogo de velas de ignição', img: ILU('vela'), base: 99.9, fab: ['NGK', 'Bosch'], cobre: /vela/, so: v => !v.diesel && !v.eletrico, aviso: 'a quantidade de velas depende do número de cilindros do motor' },
    { id: 'BOB', cat: 'motor', nome: 'Bobina de ignição', img: ILU('bobina'), base: 249.9, fab: ['Bosch', 'Delphi', 'Magneti Marelli'], cobre: /bobina/, so: v => !v.diesel && !v.eletrico },
    { id: 'KCD', cat: 'motor', nome: 'Kit correia dentada com tensor', img: ILU('correia'), base: 289.9, fab: ['Gates', 'Dayco', 'Continental'], cobre: /correia dentada|kit correia|kit distribui/, motorComb: true, aviso: 'alguns motores usam corrente de comando em vez de correia' },
    { id: 'CPV', cat: 'motor', nome: 'Correia do alternador (poly-V)', img: ILU('correia'), base: 69.9, fab: ['Gates', 'Dayco', 'Continental'], cobre: /correia do alternador|poly.?v|correia auxiliar/, motorComb: true },
    { id: 'BAG', cat: 'motor', nome: "Bomba d'água", img: ILU('bomba-agua'), base: 199.9, fab: ['Urba', 'SKF', 'Nakata'], cobre: /bomba d.?[aá]gua/, motorComb: true },
    { id: 'VTE', cat: 'motor', nome: 'Válvula termostática', img: IMG('valvula'), base: 119.9, fab: ['MTE-Thomson', 'Wahler'], cobre: /termost[aá]tica/, motorComb: true },
    { id: 'JTV', cat: 'motor', nome: 'Junta da tampa de válvulas', img: ILU('junta'), base: 59.9, fab: ['Sabó', 'Victor Reinz', 'Taranto'], cobre: /junta/, motorComb: true },
    // ---------------- óleos e fluidos ----------------
    { id: 'OLM', cat: 'fluidos', nome: 'Óleo de motor sintético — kit 4 L', img: IMG('oleo'), base: 189.9, fab: ['Lubrax', 'Mobil', 'Shell', 'Castrol'], cobre: /[oó]leo de motor|[oó]leo do motor|\d+w-?\d+/, motorComb: true, aviso: 'use a viscosidade e a norma indicadas no manual do veículo' },
    { id: 'ADT', cat: 'fluidos', nome: 'Aditivo para radiador — 1 L', img: IMG('oleo'), base: 39.9, fab: ['Paraflu', 'Valvoline'], cobre: /aditivo/ },
    { id: 'FFR', cat: 'fluidos', nome: 'Fluido de freio DOT 4 — 500 ml', img: IMG('oleo'), base: 34.9, fab: ['Bosch', 'Varga', 'TRW'], cobre: /fluido de freio/, aviso: 'confira no manual se o carro usa DOT 3, DOT 4 ou DOT 5.1' },
    { id: 'OCB', cat: 'fluidos', nome: 'Óleo de câmbio manual — 1 L', img: IMG('oleo'), base: 59.9, fab: ['Lubrax', 'Castrol', 'Mobil'], cobre: /[oó]leo de c[aâ]mbio|atf/, so: v => !v.eletrico, aviso: 'câmbio automático usa outro fluido (ATF/CVT)' },
    { id: 'FDH', cat: 'fluidos', nome: 'Fluido de direção hidráulica — 1 L', img: IMG('oleo'), base: 39.9, fab: ['Lubrax', 'Valvoline'], cobre: /dire[cç][aã]o hidr/, aviso: 'carros com direção elétrica não usam esse fluido' }
  ];

  const sem = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  // hash curto e estável (FNV-1a) — mesmo veículo gera sempre o mesmo código, preço e estoque
  function hash(txt) { let h = 2166136261; for (const c of String(txt)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ---------- porte e marca → fator de preço ---------- */
  const PREMIUM = /audi|bmw|mercedes|volvo|land rover|porsche|jaguar|lexus|mini|alfa romeo|maserati|ferrari|lamborghini|bentley|rolls|tesla|infiniti|cadillac|dodge|ram\b|chrysler/;
  const MEDIO = /toyota|honda|jeep|hyundai|kia|nissan|mitsubishi|subaru|peugeot|citro|suzuki|byd|chery|caoa|gwm|great wall|jac|haval|mg\b|lifan|effa|ssangyong|troller/;
  const GRANDE = /hilux|s10|ranger|amarok|frontier|l200|triton|sw4|trailblazer|pajero|compass|commander|tiguan|territory|tahoe|silverado|maverick|toro|ram|f-?250|sprinter|master|ducato|boxer|daily|transit|hr-?v? ?v6|cr-?v|rav4|outlander|santa fe|sorento|grand cherokee|wrangler|discovery|range/;

  function fator(v) {
    const m = sem(v.marca), mod = sem(v.modelo);
    let f = PREMIUM.test(m) ? 2.1 : MEDIO.test(m) ? 1.25 : 1;
    if (GRANDE.test(mod)) f *= 1.3;
    const ano = Number(v.anoModelo || v.ano);
    if (ano && ano < 2005) f *= 0.9;
    return f;
  }
  const preco = (base, f, h) => Math.max(9.9, Math.round(base * f * (0.92 + (h % 17) / 100)) - 0.1); // termina em ,90

  /* ---------- características do veículo ---------- */
  function perfil(v) {
    const t = sem(`${v.modelo} ${v.versao || ''} ${v.combustivel || ''}`);
    const eletrico = /eletric|\bev\b|e-tron|bev\b/.test(t) && !/hibrid|hybrid/.test(t);
    const diesel = /diesel|\btdi\b|\bcrdi\b|\bdci\b|\bhdi\b|turbo d\b|\bd-?4d\b|\bmultijet\b/.test(t);
    const familia = String(v.familia || String(v.modelo || '').split(' ')[0] || '').toUpperCase();
    return { eletrico, diesel, familia, ano: Number(v.anoModelo || v.ano) || null };
  }
  const tituloModelo = s => String(s || '').split(' ').map(w => /\d/.test(w) || w.length <= 3 ? w : w.charAt(0) + w.slice(1).toLowerCase()).join(' ');

  /* ---------- gera a linha do veículo ---------- */
  function gerar(veiculo) {
    if (!veiculo?.marca || !veiculo?.modelo) return [];
    const p = perfil(veiculo);
    const f = fator(veiculo);
    const chave = `${sem(veiculo.marca)}|${sem(p.familia)}|${p.ano || ''}|${veiculo.motor || ''}`;
    const nomeVeic = `${veiculo.marca} ${tituloModelo(p.familia)}${p.ano ? ' ' + p.ano : ''}`;
    return TIPOS
      .filter(t => !(t.motorComb && p.eletrico) && (!t.so || t.so(p)))
      .map(t => {
        const h = hash(chave + t.id);
        const motivos = ['Peça de catálogo ilustrativo: preço e código fictícios — confirme a aplicação com a loja antes de comprar'];
        if (t.aviso) motivos.push(t.aviso.charAt(0).toUpperCase() + t.aviso.slice(1));
        return {
          sku: `GEN-${t.id}-${h.toString(36).toUpperCase().padStart(7, '0').slice(0, 7)}`,
          nome: `${t.nome} — ${nomeVeic}`,
          fabricante: t.fab[h % t.fab.length],
          categoria: t.cat,
          img: t.img,
          preco: preco(t.base, f, h),
          estoque: 2 + (h % 19),
          ilustrativo: true,
          tipo: t.id,
          aplicacoes: [{
            marca: veiculo.marca, modelo: p.familia, de: p.ano || 1990, ate: p.ano || new Date().getFullYear() + 1,
            ...(veiculo.motor ? { motor: [String(veiculo.motor)] } : {}),
            confirmada: false, observacao: motivos.join('. ')
          }]
        };
      });
  }

  // remove da linha ilustrativa os tipos que o veículo já tem com peça real cadastrada
  function semDuplicar(gerados, reais) {
    const nomes = reais.map(i => sem(i.nome));
    return gerados.filter(g => { const t = TIPOS.find(x => x.id === g.tipo); return !nomes.some(n => t.cobre.test(n)); });
  }

  return { TIPOS, gerar, semDuplicar, fator, perfil };
})();
