/* =========================================================
   catalogoService — ADAPTADOR DO CATÁLOGO (camada anticorrupção)
   O resto do site só conhece estas funções.

   Catálogo = produtos de demonstração (js/data/catalogo.js)
            + produtos criados/editados no Painel › Produtos
   Quando houver acesso à Rede Âncora, troque config.catalogo.fonte
   para 'api' e o backend responde no mesmo formato.

   REGRAS DE COMPATIBILIDADE
   - Uma peça só aparece para um veículo se alguma aplicação cadastrada
     bater com marca + modelo + ano (+ motorização e versão, se a
     aplicação restringir). Nada é deduzido: sem aplicação, não aparece.
   - "confirmada": todos os critérios da aplicação foram conferidos.
   - "conferir": a aplicação existe, mas falta dado do veículo (ex.: motor
     ou versão não informados), ela foi marcada como não confirmada,
     ou a peça é de uso universal. O cliente é avisado para conferir.
   ========================================================= */
window.APX = window.APX || {};

APX.catalogo = (() => {
  const ORDEM = { freios: 0, suspensao: 1, motor: 2, fluidos: 3 };
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  const palavra = (txt, termo) => {
    const t = norm(termo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[- ]+/g, '[- ]?');
    return t && new RegExp(`(^|[^A-Z0-9])${t}([^A-Z0-9]|$)`).test(norm(txt));
  };
  const motores = ap => (Array.isArray(ap.motor) ? ap.motor : String(ap.motor || '').split(/[,/]/)).map(m => m.trim()).filter(Boolean);

  /* ---------- catálogo mesclado (base + painel) ---------- */
  function todos() {
    const s = APX.store?.get?.() || {};
    const editados = s.produtos || {};
    const removidos = new Set(s.produtosRemovidos || []);
    const skusBase = new Set(APX.dados.catalogo.map(i => i.sku));
    const base = APX.dados.catalogo.filter(i => !removidos.has(i.sku)).map(i => editados[i.sku] || i);
    const novos = Object.values(editados).filter(p => !skusBase.has(p.sku) && !removidos.has(p.sku));
    return [...base, ...novos];
  }

  /* ---------- avaliação de compatibilidade ---------- */
  function avaliarAplicacao(ap, v) {
    if (norm(ap.marca) !== norm(v.marca)) return null;
    if (!palavra(v.modelo, ap.modelo)) return null;              // família do modelo como palavra inteira
    const pend = [];
    const ano = Number(v.anoModelo || v.ano) || null;
    if (!ano) pend.push('ano do veículo não informado');
    else if (ano < Number(ap.de) || ano > Number(ap.ate)) return null;

    const ms = motores(ap);
    if (ms.length) {
      if (!v.motor) pend.push(`confira a motorização (aplicação: ${ms.join(' / ')})`);
      else if (!ms.includes(String(v.motor))) return null;
    }
    if (ap.versao) {
      const texto = `${v.modelo} ${v.versao || ''}`;
      if (!palavra(texto, ap.versao)) {
        if (v.versao) return null;                                 // versão informada e diferente: não serve
        pend.push(`aplicação para a versão ${ap.versao}; confira a versão do seu carro`);
      }
    }
    if (ap.confirmada === false) pend.push(ap.observacao || 'aplicação não confirmada pelo fabricante');
    return { nivel: pend.length ? 'conferir' : 'confirmada', motivos: pend, aplicacao: ap };
  }

  function avaliar(item, v) {
    if (!v) return null;
    if (item.universal) return { nivel: 'conferir', motivos: ['peça de uso universal: confira a especificação no manual do veículo'], aplicacao: null };
    let melhor = null;
    for (const ap of item.aplicacoes || []) {
      const r = avaliarAplicacao(ap, v);
      if (r && (!melhor || (melhor.nivel === 'conferir' && r.nivel === 'confirmada'))) melhor = r;
      if (melhor?.nivel === 'confirmada') break;
    }
    return melhor;
  }

  const titulo = s => String(s || '').split(' ').map(w => /\d/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
  function resumoAplicacoes(item) {
    if (item.universal) return 'Uso universal';
    return (item.aplicacoes || []).map(a => `${titulo(a.modelo)}${a.versao ? ' ' + a.versao : ''} ${a.de}–${a.ate}${motores(a).length ? ' (' + motores(a).join('/') + ')' : ''}`).join(' · ');
  }

  // Converte um item do cadastro para o formato das telas
  const paraProduto = (item, veiculo, compat) => {
    const c = compat === undefined ? avaliar(item, veiculo) : compat;
    return {
      sku: item.sku, nome: item.nome, fabricante: item.fabricante, categoria: item.categoria, ilustrativo: !!item.ilustrativo,
      imagem: item.img, preco: item.preco, estoque: item.estoque,
      oem: item.oem || (c?.aplicacao?.oem) || null,
      posicao: item.posicao || null, lado: item.lado || null,
      universal: !!item.universal,
      aplicacoesResumo: resumoAplicacoes(item),
      compat: c,
      compatibilidade: c ? descreverCompat(c, veiculo, item) : null
    };
  };

  function descreverCompat(c, v, item) {
    if (item.universal) return 'Uso universal — confira a especificação';
    const ap = c.aplicacao;
    const nome = `${v.marca} ${titulo(ap.modelo)}${ap.versao ? ' ' + ap.versao : ''} ${v.anoModelo || v.ano || ''}`.replace(/\s+/g, ' ').trim();
    return c.nivel === 'confirmada' ? `Compatível com ${nome}` : `Confira: ${c.motivos.join('; ')}`;
  }

  // ---------------- fonte local ----------------
  const local = {
    async porVeiculo(v, { categoria } = {}) {
      return todos()
        .filter(i => !categoria || i.categoria === categoria)
        .map(i => ({ i, c: avaliar(i, v) }))
        .filter(x => x.c)                                        // regra: nunca mostrar peça incompatível
        .sort((a, b) => (!!a.i.universal - !!b.i.universal) || ((a.c.nivel === 'conferir') - (b.c.nivel === 'conferir')) || (ORDEM[a.i.categoria] - ORDEM[b.i.categoria]));
    },
    async porTexto(termo) {
      const t = norm(termo);
      return todos().filter(i =>
        norm(i.sku).includes(t) || norm(i.nome).includes(t) || norm(i.fabricante).includes(t) || norm(i.oem).includes(t) ||
        (i.aplicacoes || []).some(ap => norm(ap.modelo).includes(t) || norm(ap.oem).includes(t))).map(i => ({ i, c: null }));
    }
  };

  // ---------------- fonte API (backend autoPeçasX → Rede Âncora) ----------------
  const api = {
    async porVeiculo(v, { categoria } = {}) {
      const q = new URLSearchParams({ marca: v.marca, modelo: v.modelo, ano: v.anoModelo || v.ano || '', motor: v.motor || '', versao: v.versao || '', categoria: categoria || '' });
      const itens = await APX.http.getJson(`${APX.config.catalogo.apiBase}/compatibilidade?${q}`, { ttl: 1000 * 60 * 60 });
      return itens.map(i => ({ i, c: avaliar(i, v) })).filter(x => x.c);
    },
    async porTexto(termo) {
      const itens = await APX.http.getJson(`${APX.config.catalogo.apiBase}/busca?q=${encodeURIComponent(termo)}`, { ttl: 1000 * 60 * 60 });
      return itens.map(i => ({ i, c: null }));
    }
  };

  const fonte = () => (APX.config.catalogo.fonte === 'api' ? api : local);

  // família legível a partir das aplicações conhecidas
  function familiaDe(v) {
    const todas = new Set(todos().flatMap(i => (i.aplicacoes || []).map(a => a.modelo)));
    for (const f of todas) if (palavra(v.modelo, f)) return f;
    return String(v.modelo || '').split(' ')[0];
  }

  async function buscarPorVeiculo(veiculo, opcoes) {
    const v = { ...veiculo, familia: familiaDe(veiculo) };
    const itens = await fonte().porVeiculo(v, opcoes);
    const reais = itens.map(x => paraProduto(x.i, v, x.c));
    // linha ilustrativa: completa freios, suspensão, motor, óleos e fluidos para qualquer veículo
    if (APX.linha && APX.config.catalogo.linhaIlustrativa !== false) {
      let gerados = APX.linha.semDuplicar(APX.linha.gerar(v), itens.filter(x => !x.i.universal).map(x => x.i));
      if (opcoes?.categoria) gerados = gerados.filter(g => g.categoria === opcoes.categoria);
      APX.store?.registrarGerados?.(gerados);
      return [...reais, ...gerados.map(g => paraProduto(g, v))];
    }
    return reais;
  }

  async function buscarPorTexto(termo) {
    if (!termo || termo.trim().length < 2) return [];
    const itens = await fonte().porTexto(termo);
    return itens.map(x => paraProduto(x.i, null, null));
  }

  /* ---------- consultas por SKU (usadas pelo carrinho, detalhe e pedidos) ---------- */
  function obter(sku) {
    return todos().find(i => i.sku === sku) || APX.store?.get?.().gerados?.[sku] || null;
  }

  // true/false para filtros simples; avaliarSku devolve o detalhe (nível e motivos)
  function compativel(sku, veiculo) {
    const i = obter(sku);
    if (!i || !veiculo) return null;
    return !!avaliar(i, veiculo);
  }
  function avaliarSku(sku, veiculo) {
    const i = obter(sku);
    return i && veiculo ? avaliar(i, veiculo) : null;
  }

  // "Quem leva X também leva": peças de categorias complementares que servem no mesmo carro
  const COMPLEMENTO = { freios: ['freios'], suspensao: ['suspensao', 'freios'], motor: ['motor'] };
  function relacionados(sku, veiculo, limite = 4) {
    const base = obter(sku);
    if (!base) return [];
    const familias = new Set((base.aplicacoes || []).map(a => norm(a.marca) + '|' + norm(a.modelo)));
    return todos()
      .filter(i => i.sku !== sku && (COMPLEMENTO[base.categoria] || []).includes(i.categoria))
      .map(i => {
        let pontos = 0;
        if (veiculo && avaliar(i, veiculo)) pontos += 3;
        else if (veiculo && !i.universal) return { i, pontos: 0 };   // com veículo, só sugere o que serve
        if ((i.aplicacoes || []).some(a => familias.has(norm(a.marca) + '|' + norm(a.modelo)))) pontos += 2;
        if (i.universal) pontos += 1;
        return { i, pontos };
      })
      .filter(x => x.pontos > 0)
      .sort((a, b) => b.pontos - a.pontos)
      .slice(0, limite)
      .map(x => paraProduto(x.i, veiculo));
  }

  function produto(sku) {
    const i = obter(sku);
    return i ? { ...paraProduto(i, null), aplicacoes: i.aplicacoes || [] } : null;
  }

  async function listar(categoria) {
    return todos().filter(i => !categoria || i.categoria === categoria).map(i => paraProduto(i, null));
  }

  /* ---------- catálogo externo (Mercado Livre, via server.js) ---------- */
  // tipos de peça buscados quando o cliente informa só o veículo
  const TERMOS_VEICULO = [
    ['pastilha de freio', 'freios'], ['disco de freio', 'freios'],
    ['amortecedor dianteiro', 'suspensao'], ['bieleta', 'suspensao'],
    ['filtro de oleo', 'motor'], ['filtro de ar motor', 'motor'], ['vela de ignicao', 'motor'], ['kit correia dentada', 'motor']
  ];
  const familiaTexto = v => {
    const f = (v.familia || familiaDe(v) || '').toLowerCase();
    return `${f} ${v.ano || ''}`.trim();
  };

  async function buscarExterno({ veiculo, texto } = {}) {
    if (typeof location === 'undefined' || !/^https?:/.test(location.protocol)) return { status: 'sem_servidor', itens: [] };
    let termos, categorias = {};
    if (texto) {
      termos = [`${texto} ${veiculo ? familiaTexto(veiculo) : ''}`.trim()];
    } else if (veiculo) {
      termos = TERMOS_VEICULO.map(([t, c]) => { const q = `${t} ${familiaTexto(veiculo)}`; categorias[q] = c; return q; });
    } else return { status: 'ok', itens: [] };
    const url = `${APX.config.catalogoExterno.endpoint}?limite=${texto ? 12 : 2}&q=${encodeURIComponent(termos.join('|'))}`;
    let resp;
    try { resp = await fetch(url, { headers: { Accept: 'application/json' } }); }
    catch { return { status: 'sem_servidor', itens: [] }; }
    if (!(resp.headers.get('content-type') || '').includes('json')) return { status: 'sem_servidor', itens: [] };
    const d = await resp.json();
    return { ...d, itens: (d.itens || []).map(i => ({ ...i, categoria: categorias[i.termo] || null })) };
  }

  return { buscarPorVeiculo, buscarPorTexto, buscarExterno, listar, todos, obter, produto, compativel, avaliarSku, avaliar, relacionados, resumoAplicacoes,
           get fonte() { return APX.config.catalogo.fonte; } };
})();
