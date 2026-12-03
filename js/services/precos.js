/* =========================================================
   precos — regras de preço (funções puras, testadas em tests/).
   Ordem: preço base → promoção ativa → desconto profissional
   (oficina/mecânico) → desconto da forma de pagamento.
   ========================================================= */
window.APX = window.APX || {};

APX.precos = (() => {
  const DESCONTO_OFICINA = 0.10;  // perfil "Cliente Profissional" (B2B)
  const DESCONTO_PIX = 0.05;
  const r2 = v => Math.round(v * 100) / 100;

  // Maior promoção ativa que vale para o produto (por SKU, categoria ou loja toda)
  function promocaoPara(produto, promocoes = []) {
    const agora = Date.now();
    return promocoes
      .filter(p => p.ativa && (!p.ate || new Date(p.ate).getTime() >= agora))
      .filter(p => p.alvo === 'todas' || p.alvo === produto.categoria || p.alvo === produto.sku)
      .sort((a, b) => b.percentual - a.percentual)[0] || null;
  }

  function calcular(produto, { promocoes = [], perfil = null } = {}) {
    const promo = promocaoPara(produto, promocoes);
    let valor = produto.preco;
    if (promo) valor *= 1 - promo.percentual / 100;
    const b2b = perfil === 'oficina';
    if (b2b) valor *= 1 - DESCONTO_OFICINA;
    return {
      base: produto.preco,
      final: r2(valor),
      promocao: promo,
      b2b,
      temDesconto: r2(valor) < produto.preco
    };
  }

  /* itens: [{ produto, qtd }]  → totais do pedido */
  function totais(itens, { promocoes = [], perfil = null, frete = 0, pagamento = null } = {}) {
    let bruto = 0, subtotal = 0;
    for (const { produto, qtd } of itens) {
      bruto += produto.preco * qtd;
      subtotal += calcular(produto, { promocoes, perfil }).final * qtd;
    }
    bruto = r2(bruto); subtotal = r2(subtotal);
    const descontoPix = pagamento === 'pix' ? r2(subtotal * DESCONTO_PIX) : 0;
    return {
      bruto,
      descontos: r2(bruto - subtotal),
      subtotal,
      descontoPix,
      frete: r2(frete),
      total: r2(subtotal - descontoPix + frete),
      itens: itens.reduce((n, i) => n + i.qtd, 0)
    };
  }

  function parcelas(total, max = 6, minimo = 50) {
    const out = [];
    for (let n = 1; n <= max; n++) {
      if (n > 1 && total / n < minimo) break;
      out.push({ n, valor: r2(total / n) });
    }
    return out;
  }

  const brl = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return { promocaoPara, calcular, totais, parcelas, brl, DESCONTO_OFICINA, DESCONTO_PIX };
})();
