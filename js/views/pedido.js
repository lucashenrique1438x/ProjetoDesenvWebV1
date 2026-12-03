/* Tela: pedido (#pedido-1001) — confirmação, pagamento e acompanhamento */
APX.views.pedido = {
  titulo: n => `Pedido #${n}`,
  render(el, numero) {
    const { esc, brl, data, statusPill } = APX.ui;
    const p = APX.pedidos.obter(numero);
    if (!p) {
      el.innerHTML = `<section class="pagina"><h1>Pedido não encontrado</h1><p class="lead">Não encontramos o pedido #${esc(numero)} neste navegador.</p><a class="btn btn-red" href="#conta">Meus pedidos</a></section>`;
      return;
    }
    const recemCriado = Date.now() - new Date(p.criadoEm).getTime() < 60e3 && p.historico.length <= 2;
    const etapas = APX.pedidos.etapas(p);
    const feitos = new Set(p.historico.map(h => h.status));
    const quando = st => p.historico.find(h => h.status === st)?.em;
    const pg = p.pagamento;

    let blocoPagamento = '';
    if (p.status === 'aguardando_pagamento' && pg.metodo === 'pix') {
      blocoPagamento = `
        <div class="pag-box">
          <h2 class="h2-sm">Pague com Pix</h2>
          <div class="pix-grid">
            <div id="qrPix" class="qr" aria-label="QR code do Pix"></div>
            <div>
              <p>Abra o app do seu banco, escolha <b>Pix › Ler QR code</b> ou use o código copia e cola:</p>
              <textarea id="pixCodigo" readonly rows="3">${esc(pg.copiaCola)}</textarea>
              <button class="btn btn-ghost btn-sm" data-copiar="pixCodigo">Copiar código</button>
              <p class="muted mini">Válido até ${data(pg.expiraEm)}. Valor: <b>${brl(p.totais.total)}</b></p>
            </div>
          </div>
          <div class="simular">
            <span>Demonstração: a chave Pix é fictícia e nada é cobrado. Na versão real a confirmação chega sozinha pelo webhook do Mercado Pago.</span>
            <button class="btn btn-red btn-sm" id="btnSimular">Simular pagamento confirmado</button>
          </div>
        </div>`;
    } else if (p.status === 'aguardando_pagamento' && pg.metodo === 'boleto') {
      blocoPagamento = `
        <div class="pag-box">
          <h2 class="h2-sm">Boleto bancário</h2>
          <p>Vencimento: <b>${new Date(pg.vencimento).toLocaleDateString('pt-BR')}</b> · Valor: <b>${brl(p.totais.total)}</b></p>
          <input id="boletoLinha" class="linha-boleto" readonly value="${esc(pg.linha)}">
          <button class="btn btn-ghost btn-sm" data-copiar="boletoLinha">Copiar linha digitável</button>
          <div class="simular">
            <span>Demonstração: linha digitável fictícia.</span>
            <button class="btn btn-red btn-sm" id="btnSimular">Simular boleto compensado</button>
          </div>
        </div>`;
    }

    el.innerHTML = `
      <section class="pagina">
        ${recemCriado ? `<div class="sucesso"><span>✓</span><div><b>Pedido recebido!</b> Enviamos a confirmação para ${esc(p.cliente.email)}.</div></div>` : ''}
        <div class="pedido-topo">
          <div><h1>Pedido #${p.numero}</h1><p class="muted">Feito em ${data(p.criadoEm)}</p></div>
          ${statusPill(p.status)}
        </div>

        ${p.status === 'cancelado' ? '<p class="form-erro">Este pedido foi cancelado e a reserva de estoque foi desfeita.</p>' : `
        <ol class="timeline">
          ${etapas.map(st => `<li class="${feitos.has(st) ? 'feito' : ''} ${p.status === st ? 'atual' : ''}">
            <i></i><b>${APX.pedidos.STATUS[st].rotulo}</b>${quando(st) ? `<span>${data(quando(st))}</span>` : ''}</li>`).join('')}
        </ol>`}

        ${blocoPagamento}

        <div class="pedido-grid">
          <div class="ck-box">
            <h2 class="h2-sm">Itens</h2>
            <ul class="mini-itens">${p.itens.map(i => `<li><img src="${i.imagem}" alt=""><span>${i.qtd}× <a href="#produto-${i.sku}">${esc(i.nome)}</a></span><b>${brl(i.precoUnit * i.qtd)}</b></li>`).join('')}</ul>
            <dl class="totais">
              <div><dt>Produtos</dt><dd>${brl(p.totais.bruto)}</dd></div>
              ${p.totais.descontos ? `<div class="desc"><dt>Descontos</dt><dd>− ${brl(p.totais.descontos)}</dd></div>` : ''}
              ${p.totais.descontoPix ? `<div class="desc"><dt>Desconto Pix</dt><dd>− ${brl(p.totais.descontoPix)}</dd></div>` : ''}
              <div><dt>${p.entrega.tipo === 'retirada' ? 'Retirada' : 'Frete'}</dt><dd>${p.totais.frete ? brl(p.totais.frete) : 'Grátis'}</dd></div>
              <div class="total"><dt>Total</dt><dd>${brl(p.totais.total)}</dd></div>
            </dl>
          </div>
          <div class="ck-box">
            <h2 class="h2-sm">${p.entrega.tipo === 'retirada' ? 'Retirada na loja' : 'Entrega'}</h2>
            ${p.entrega.tipo === 'retirada'
              ? `<p><b>Duauto Autopeças — Asa Norte</b><br>SCLRN 706, Bloco B, Loja 51<br>Asa Norte, Brasília - DF · CEP 70740-512</p><p class="muted mini">Leve um documento com foto. Avisamos por e-mail quando estiver pronto.</p><p><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://maps.google.com/?cid=${APX.config.loja.googleMapsCid}">Ver a loja no mapa</a></p>`
              : `<p>${esc(p.entrega.endereco.logradouro)}, ${esc(p.entrega.endereco.numero)}${p.entrega.endereco.complemento ? ' — ' + esc(p.entrega.endereco.complemento) : ''}<br>${esc(p.entrega.endereco.bairro)} · ${esc(p.entrega.endereco.cidade)} - ${p.entrega.endereco.uf}<br>CEP ${esc(p.entrega.endereco.cep)}</p><p class="muted mini">${p.entrega.km && p.entrega.tipoFrete === 'propria' ? '~' + p.entrega.km + ' km da loja · ' : ''}Prazo: ${esc(p.entrega.prazo || '')}</p>`}
            <h2 class="h2-sm">Pagamento</h2>
            <p>${{ pix: 'Pix', boleto: 'Boleto', cartao: `Cartão de crédito em ${pg.parcelas}x` }[pg.metodo]}</p>
            <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://wa.me/${APX.config.loja.whatsapp}?text=${encodeURIComponent('Olá! Sobre o meu pedido #' + p.numero)}">Falar com a loja</a>
          </div>
        </div>

        <details class="eventos">
          <summary>Ver eventos do sistema (fila de mensagens)</summary>
          <p class="muted mini">Simulação dos eventos que o backend publica na fila Amazon SQS (seção 5.3 da arquitetura).</p>
          <ul>${p.eventos.map(ev => `<li><code>${esc(ev.tipo)}</code><span>${esc(ev.detalhe)}</span><time>${data(ev.em)}</time></li>`).join('')}</ul>
        </details>
      </section>`;

    const btn = el.querySelector('#btnSimular');
    if (btn) btn.onclick = () => { APX.pedidos.confirmarPagamento(p.numero); APX.ui.toast('Pagamento confirmado (webhook simulado)'); };

    // QR code do Pix (biblioteca qrcodejs via CDN; sem internet, fica só o copia e cola)
    const qr = el.querySelector('#qrPix');
    if (qr) {
      if (window.QRCode) new QRCode(qr, { text: pg.copiaCola, width: 180, height: 180, correctLevel: QRCode.CorrectLevel.M });
      else qr.innerHTML = '<span class="muted mini">QR code indisponível offline — use o copia e cola.</span>';
    }
  }
};
