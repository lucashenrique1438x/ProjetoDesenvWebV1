/* Tela: carrinho (#carrinho) */
APX.views.carrinho = {
  titulo: 'Carrinho',
  render(el) {
    const { esc, brl } = APX.ui;
    const s = APX.store.get();
    const ctx = APX.store.contextoPreco();
    const itens = s.carrinho.map(i => ({ ...i, produto: APX.catalogo.obter(i.sku) })).filter(i => i.produto);

    if (!itens.length) {
      el.innerHTML = `<section class="pagina vazia-pagina">
        <h1>Seu carrinho está vazio</h1>
        <p class="lead">Encontre as peças certas para o seu carro pela busca por veículo.</p>
        <a class="btn btn-red" href="#busca">Buscar peças</a></section>`;
      return;
    }

    const t = APX.precos.totais(itens, ctx);
    const v = APX.veiculoConsultado || APX.store.veiculoAtivo();

    el.innerHTML = `
      <section class="pagina">
        <h1>Carrinho <small>${t.itens} ${t.itens === 1 ? 'item' : 'itens'}</small></h1>
        <div class="checkout-grid">
          <div class="lista-itens">
            ${itens.map(i => {
              const pr = APX.precos.calcular(i.produto, ctx);
              const disp = APX.store.disponivel(i.sku);
              const av = v ? APX.catalogo.avaliarSku(i.sku, v) : undefined;
              const compat = v ? (av ? av.nivel : false) : null;
              return `<div class="item-linha">
                <a href="#produto-${i.sku}" class="il-img"><img src="${i.produto.img}" alt=""></a>
                <div class="il-info">
                  <a href="#produto-${i.sku}"><b>${esc(i.produto.nome)}</b></a>
                  <span class="muted">${esc(i.produto.fabricante)} · ${i.sku}</span>
                  ${compat === false ? `<span class="aviso-compat">⚠ Sem aplicação cadastrada para o seu ${esc(v.marca)} ${v.anoModelo || v.ano}</span>` : ''}
                  ${compat === 'confirmada' ? `<span class="ok-compat">✓ Serve no seu ${esc(v.marca)} ${v.anoModelo || v.ano}</span>` : ''}${compat === 'conferir' ? `<span class="aviso-compat">⚠ Confira a compatibilidade: ${esc(av.motivos.join('; '))}</span>` : ''}
                </div>
                <div class="qtd" role="group" aria-label="Quantidade de ${esc(i.produto.nome)}">
                  <button type="button" data-q="${i.sku}" data-d="-1" aria-label="Diminuir">−</button>
                  <input type="number" value="${i.qtd}" min="1" max="${disp}" data-qi="${i.sku}" aria-label="Quantidade">
                  <button type="button" data-q="${i.sku}" data-d="1" aria-label="Aumentar" ${i.qtd >= disp ? 'disabled' : ''}>+</button>
                </div>
                <div class="il-preco">
                  ${pr.temDesconto ? `<s>${brl(pr.base * i.qtd)}</s>` : ''}
                  <strong>${brl(pr.final * i.qtd)}</strong>
                  <small class="muted">${brl(pr.final)} un.</small>
                </div>
                <button class="il-remover" data-rm="${i.sku}" aria-label="Remover ${esc(i.produto.nome)}">✕</button>
              </div>`;
            }).join('')}
            <a href="#busca" class="link-voltar">← Continuar comprando</a>
          </div>

          <aside class="resumo">
            <h2>Resumo</h2>
            <dl>
              <div><dt>Produtos</dt><dd>${brl(t.bruto)}</dd></div>
              ${t.descontos ? `<div class="desc"><dt>Descontos</dt><dd>− ${brl(t.descontos)}</dd></div>` : ''}
              <div><dt>Frete</dt><dd class="muted">calculado no checkout</dd></div>
              <div class="total"><dt>Total</dt><dd>${brl(t.subtotal)}</dd></div>
            </dl>
            <p class="pix-hint">ou <b>${brl(t.subtotal * (1 - APX.precos.DESCONTO_PIX))}</b> no Pix</p>
            ${APX.store.perfil() !== 'oficina' ? `<p class="muted mini">É oficina ou mecânico? <a href="#conta">Entre com perfil profissional</a> e ganhe 10%.</p>` : ''}
            <a class="btn btn-red btn-block" href="#checkout">Finalizar compra</a>
          </aside>
        </div>
      </section>`;

    el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
      const it = s.carrinho.find(i => i.sku === b.dataset.q);
      APX.store.alterarQtd(b.dataset.q, it.qtd + Number(b.dataset.d));
    });
    el.querySelectorAll('[data-qi]').forEach(inp => inp.onchange = () => APX.store.alterarQtd(inp.dataset.qi, Number(inp.value) || 1));
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { APX.store.remover(b.dataset.rm); APX.ui.toast('Item removido'); });
  }
};
