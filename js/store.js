/* =========================================================
   store — estado da aplicação salvo no localStorage do navegador.
   Simula o que, em produção, ficaria no backend:
     carrinho → Redis | pedidos, usuários, promoções → PostgreSQL
   Abas abertas ao mesmo tempo se sincronizam (evento "storage"),
   então o painel admin numa aba atualiza o pedido na outra.
   ========================================================= */
window.APX = window.APX || {};

APX.store = (() => {
  const CHAVE = 'apx:estado:v1';
  const inicial = () => ({
    carrinho: [],          // [{ sku, qtd }]
    garagem: [],           // [{ id, marca, modelo, ano, motor, apelido }]
    placas: {},
    produtos: {},          // { sku: produto } — produtos criados ou editados no painel
    produtosRemovidos: [], // skus removidos do catálogo pelo painel            // { ABC1D23: { marca, modelo, ano, motor } } — placas que o cliente já identificou
    veiculoAtivo: null,    // id do veículo da garagem em uso
    usuario: null,         // { nome, email, telefone, perfil }
    pedidos: [],
    promocoes: [
      { id: 'promo-freios', nome: 'Semana do freio', alvo: 'freios', percentual: 10, ativa: true, ate: null }
    ],
    reservas: {},          // { sku: qtd } — estoque reservado por pedidos abertos
    gerados: {},           // peças da linha ilustrativa já exibidas (js/services/linhaVeiculoService.js)
    consentimento: null,   // { essenciais: true, analise: bool, em: ISO }
    seq: 1000
  });

  let estado = carregar();
  const ouvintes = new Set();

  function carregar() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      return salvo ? { ...inicial(), ...salvo } : inicial();
    } catch { return inicial(); }
  }

  function salvar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch {}
    ouvintes.forEach(fn => { try { fn(estado); } catch (e) { console.error(e); } });
  }

  // sincroniza entre abas
  window.addEventListener('storage', e => {
    if (e.key !== CHAVE) return;
    estado = carregar();
    ouvintes.forEach(fn => fn(estado));
  });

  const api = {
    get: () => estado,
    set(patch) { estado = { ...estado, ...patch }; salvar(); },
    atualizar(fn) { fn(estado); salvar(); },
    assinar(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    resetar() { estado = inicial(); salvar(); },

    /* ---------- carrinho ---------- */
    adicionar(sku, qtd = 1) {
      api.atualizar(s => {
        const item = s.carrinho.find(i => i.sku === sku);
        const max = api.disponivel(sku);
        if (item) item.qtd = Math.min(item.qtd + qtd, max);
        else if (max > 0) s.carrinho.push({ sku, qtd: Math.min(qtd, max) });
      });
    },
    alterarQtd(sku, qtd) {
      api.atualizar(s => {
        const item = s.carrinho.find(i => i.sku === sku);
        if (!item) return;
        item.qtd = Math.max(1, Math.min(qtd, api.disponivel(sku)));
      });
    },
    remover(sku) { api.atualizar(s => { s.carrinho = s.carrinho.filter(i => i.sku !== sku); }); },
    limparCarrinho() { api.set({ carrinho: [] }); },
    qtdCarrinho: () => estado.carrinho.reduce((n, i) => n + i.qtd, 0),

    /* ---------- estoque (base do catálogo − reservas) ---------- */
    disponivel(sku) {
      const p = APX.catalogo.obter(sku);
      return p ? Math.max(0, p.estoque - (estado.reservas[sku] || 0)) : 0;
    },
    reservar(itens) { api.atualizar(s => itens.forEach(i => { s.reservas[i.sku] = (s.reservas[i.sku] || 0) + i.qtd; })); },
    liberar(itens) { api.atualizar(s => itens.forEach(i => { s.reservas[i.sku] = Math.max(0, (s.reservas[i.sku] || 0) - i.qtd); })); },

    /* ---------- garagem ---------- */
    salvarVeiculo(v) {
      const id = `${v.marca}|${v.modelo}|${v.ano}`.toLowerCase();
      api.atualizar(s => {
        if (!s.garagem.some(g => g.id === id)) s.garagem.push({ ...v, id });
        s.veiculoAtivo = id;
      });
      return id;
    },
    removerVeiculo(id) {
      api.atualizar(s => {
        s.garagem = s.garagem.filter(g => g.id !== id);
        if (s.veiculoAtivo === id) s.veiculoAtivo = s.garagem[0]?.id || null;
      });
    },
    ativarVeiculo(id) { api.set({ veiculoAtivo: id }); },
    // peças da linha ilustrativa já mostradas (para carrinho, detalhe e pedidos acharem pelo código)
    registrarGerados(lista) {
      const atuais = estado.gerados || {};
      if (!lista.length || lista.every(g => atuais[g.sku])) return;
      api.atualizar(s => {
        const m = { ...(s.gerados || {}) };
        lista.forEach(g => { m[g.sku] = g; });
        const chaves = Object.keys(m);
        const emUso = new Set([...s.carrinho.map(i => i.sku), ...s.pedidos.flatMap(p => p.itens.map(i => i.sku))]);
        for (const k of chaves.slice(0, Math.max(0, chaves.length - 800))) if (!emUso.has(k)) delete m[k];
        s.gerados = m;
      });
    },
    salvarProduto(prod) { api.atualizar(s => { s.produtos = { ...(s.produtos || {}), [prod.sku]: prod }; s.produtosRemovidos = (s.produtosRemovidos || []).filter(x => x !== prod.sku); }); },
    // grava vários produtos em uma única atualização (ex.: importação em lote colada do portal de um fornecedor)
    salvarProdutos(lista) {
      api.atualizar(s => {
        const produtos = { ...(s.produtos || {}) };
        const skusNovos = new Set(lista.map(p => p.sku));
        lista.forEach(p => { produtos[p.sku] = p; });
        s.produtos = produtos;
        s.produtosRemovidos = (s.produtosRemovidos || []).filter(x => !skusNovos.has(x));
      });
    },
    removerProduto(sku) { api.atualizar(s => { s.produtosRemovidos = [...new Set([...(s.produtosRemovidos || []), sku])]; s.carrinho = s.carrinho.filter(i => i.sku !== sku); }); },
    restaurarProduto(sku) { api.atualizar(s => { if (s.produtos) delete s.produtos[sku]; s.produtosRemovidos = (s.produtosRemovidos || []).filter(x => x !== sku); }); },
    salvarPlaca(placa, v) {
      const p = String(placa).toUpperCase().replace(/[^A-Z0-9]/g, '');
      const campos = ['marca', 'modelo', 'ano', 'anoModelo', 'anoFabricacao', 'motor', 'versao', 'combustivel'];
      api.atualizar(s => { s.placas = s.placas || {}; s.placas[p] = Object.fromEntries(campos.filter(c => v[c]).map(c => [c, v[c]])); });
    },
    veiculoAtivo: () => estado.garagem.find(g => g.id === estado.veiculoAtivo) || null,

    /* ---------- usuário / perfil (RBAC) ---------- */
    perfil: () => estado.usuario?.perfil || null,
    pode(acao) {
      const p = api.perfil();
      const regras = {
        'admin.ver': ['atendente', 'admin'],
        'pedido.status': ['atendente', 'admin'],
        'promocao.editar': ['admin'],
        'relatorio.ver': ['admin'],
        'produto.editar': ['admin']
      };
      return (regras[acao] || []).includes(p);
    },

    /* ---------- contexto de preço ---------- */
    contextoPreco: () => ({ promocoes: estado.promocoes, perfil: api.perfil() })
  };

  return api;
})();
