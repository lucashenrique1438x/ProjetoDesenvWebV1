/* Tela: checkout (#checkout) — dados, entrega/retirada, pagamento */
APX.views.checkout = {
  titulo: 'Finalizar compra',
  reativo: false, // não re-renderiza enquanto o cliente preenche
  render(el) {
    const { esc, brl } = APX.ui;
    const s = APX.store.get();
    const ctx = APX.store.contextoPreco();
    const itens = s.carrinho.map(i => ({ ...i, produto: APX.catalogo.obter(i.sku) })).filter(i => i.produto);
    if (!itens.length) { location.hash = 'carrinho'; return; }

    const u = s.usuario || {};
    const estado = { entrega: 'retirada', endereco: null, cotacao: null, metodo: 'pix', parcelas: 1 };

    el.innerHTML = `
      <section class="pagina">
        <h1>Finalizar compra</h1>
        <ol class="stepper" aria-label="Etapas">
          <li data-step="1">Seus dados</li><li data-step="2">Entrega</li><li data-step="3">Pagamento</li>
        </ol>
        <form id="fCheckout" class="checkout-grid" novalidate>
          <div class="ck-col">
            <fieldset class="ck-box" id="st1">
              <legend><span>1</span> Seus dados</legend>
              <div class="campos">
                <label>Nome completo<input name="nome" autocomplete="name" required value="${esc(u.nome || '')}"></label>
                <label>E-mail<input name="email" type="email" autocomplete="email" required value="${esc(u.email || '')}"></label>
                <label>Celular (WhatsApp)<input name="telefone" type="tel" autocomplete="tel" inputmode="numeric" required placeholder="(61) 90000-0000" value="${esc(u.telefone || '')}"></label>
              </div>
              ${!s.usuario ? '<p class="muted mini">Já tem conta? <a href="#conta">Entrar</a> para ver seus pedidos depois.</p>' : ''}
            </fieldset>

            <fieldset class="ck-box" id="st2">
              <legend><span>2</span> Entrega</legend>
              <div class="opcoes">
                <label class="opcao"><input type="radio" name="entrega" value="retirada" checked>
                  <div><b>Retirar na loja — grátis</b><span>SCLRN 706, Bloco B, Loja 51 — Asa Norte. Avisamos por e-mail quando estiver pronto.</span></div></label>
                <label class="opcao"><input type="radio" name="entrega" value="entrega">
                  <div><b>Receber em casa</b><span>Pela distância da loja — ${esc(APX.ui.faixasFrete())}</span></div></label>
              </div>
              <div id="blocoEndereco" hidden>
                <div class="campos linha-cep">
                  <label>CEP<input name="cep" inputmode="numeric" placeholder="00000-000" autocomplete="postal-code"></label>
                  <button type="button" class="btn btn-ghost" id="btnCep">Buscar CEP</button>
                </div>
                <div id="endInfo" class="end-info" aria-live="polite"></div>
                <div class="campos duas" id="endExtra" hidden>
                  <label>Número<input name="numero" required></label>
                  <label>Complemento<input name="complemento" placeholder="Opcional"></label>
                </div>
              </div>
            </fieldset>

            <fieldset class="ck-box" id="st3">
              <legend><span>3</span> Pagamento</legend>
              <div class="opcoes pagto">
                <label class="opcao"><input type="radio" name="metodo" value="pix" checked>
                  <div><b>Pix — 5% de desconto</b><span>Aprovação na hora com QR code</span></div></label>
                <label class="opcao"><input type="radio" name="metodo" value="cartao">
                  <div><b>Cartão de crédito</b><span>Em até 6x sem juros (parcela mínima R$ 50)</span></div></label>
                <label class="opcao"><input type="radio" name="metodo" value="boleto">
                  <div><b>Boleto bancário</b><span>Vence em 3 dias; liberação em até 2 dias úteis</span></div></label>
              </div>
              <div id="blocoCartao" hidden>
                <label class="campo-unico">Parcelas<select name="parcelas" id="selParcelas"></select></label>
                <div class="gateway-box">
                  <b>🔒 Pagamento processado pelo Mercado Pago</b>
                  <p>Na versão final, os dados do cartão são digitados no formulário seguro do gateway e nunca passam pelos servidores do autoPeçasX (tokenização — ADR-003). <b>Nesta demonstração o cartão é aprovado automaticamente</b>, sem pedir nenhum dado.</p>
                </div>
              </div>
            </fieldset>

            <div class="ck-box lgpd">
              <label class="check"><input type="checkbox" name="aceite" required> Li e aceito a <a href="#privacidade" target="_blank">Política de Privacidade</a>.</label>
              <label class="check"><input type="checkbox" name="marketing"> Quero receber ofertas por e-mail (opcional).</label>
            </div>
            <div id="ckErro" class="form-erro" role="alert"></div>
          </div>

          <aside class="resumo" id="resumo"></aside>
        </form>
      </section>`;

    const f = el.querySelector('#fCheckout');
    const resumo = el.querySelector('#resumo');

    function totais() {
      const frete = estado.entrega === 'entrega' && estado.cotacao ? estado.cotacao.valor : 0;
      return APX.precos.totais(itens, { ...ctx, frete, pagamento: estado.metodo });
    }

    function desenharResumo() {
      const t = totais();
      resumo.innerHTML = `
        <h2>Resumo do pedido</h2>
        <ul class="mini-itens">${itens.map(i => `<li><img src="${i.produto.img}" alt=""><span>${i.qtd}× ${esc(i.produto.nome)}</span><b>${brl(APX.precos.calcular(i.produto, ctx).final * i.qtd)}</b></li>`).join('')}</ul>
        <dl>
          <div><dt>Produtos</dt><dd>${brl(t.bruto)}</dd></div>
          ${t.descontos ? `<div class="desc"><dt>Descontos</dt><dd>− ${brl(t.descontos)}</dd></div>` : ''}
          ${t.descontoPix ? `<div class="desc"><dt>Desconto Pix (5%)</dt><dd>− ${brl(t.descontoPix)}</dd></div>` : ''}
          <div><dt>${estado.entrega === 'retirada' ? 'Retirada na loja' : 'Frete'}</dt><dd>${
            estado.entrega === 'retirada' ? 'Grátis' : estado.cotacao ? brl(estado.cotacao.valor) + (estado.cotacao.tipo === 'propria' ? ` <small class="muted">(~${estado.cotacao.km} km)</small>` : '') : '<span class="muted">informe o CEP</span>'}</dd></div>
          <div class="total"><dt>Total</dt><dd>${brl(t.total)}</dd></div>
        </dl>
        ${estado.metodo === 'cartao' && estado.parcelas > 1 ? `<p class="muted mini">${estado.parcelas}x de ${brl(t.total / estado.parcelas)} sem juros</p>` : ''}
        <button type="submit" class="btn btn-red btn-block" id="btnConfirmar">Confirmar pedido</button>
        <p class="muted mini center">Ambiente de demonstração: nenhum valor é cobrado.</p>`;
      // parcelas
      const sel = el.querySelector('#selParcelas');
      const opts = APX.precos.parcelas(t.total);
      if (estado.parcelas > opts.length) estado.parcelas = opts.length;
      sel.innerHTML = opts.map(o => `<option value="${o.n}" ${o.n === estado.parcelas ? 'selected' : ''}>${o.n}x de ${brl(o.valor)}${o.n === 1 ? ' à vista' : ' sem juros'}</option>`).join('');
      atualizarStepper();
    }

    function atualizarStepper() {
      const d = new FormData(f);
      const ok1 = d.get('nome')?.trim() && /\S+@\S+\.\S+/.test(d.get('email') || '') && (d.get('telefone') || '').replace(/\D/g, '').length >= 10;
      const ok2 = estado.entrega === 'retirada' || (estado.endereco && d.get('numero')?.trim());
      el.querySelectorAll('.stepper li').forEach(li => {
        const n = +li.dataset.step;
        li.classList.toggle('feito', (n === 1 && ok1) || (n === 2 && ok1 && ok2));
        li.classList.toggle('atual', (n === 1 && !ok1) || (n === 2 && ok1 && !ok2) || (n === 3 && ok1 && ok2));
      });
    }

    f.addEventListener('input', atualizarStepper);
    f.addEventListener('change', e => {
      if (e.target.name === 'entrega') {
        estado.entrega = e.target.value;
        el.querySelector('#blocoEndereco').hidden = estado.entrega !== 'entrega';
        if (estado.entrega === 'entrega') f.cep.focus();
      }
      if (e.target.name === 'metodo') {
        estado.metodo = e.target.value;
        el.querySelector('#blocoCartao').hidden = estado.metodo !== 'cartao';
      }
      if (e.target.name === 'parcelas') estado.parcelas = +e.target.value;
      desenharResumo();
    });

    // máscara de CEP e telefone
    f.cep.addEventListener('input', () => { const d = f.cep.value.replace(/\D/g, '').slice(0, 8); f.cep.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; });
    f.telefone.addEventListener('input', () => {
      const d = f.telefone.value.replace(/\D/g, '').slice(0, 11);
      f.telefone.value = d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
    });

    async function buscarCep() {
      const info = el.querySelector('#endInfo');
      info.innerHTML = '<span class="muted">Consultando CEP…</span>';
      try {
        const end = await APX.cep.buscar(f.cep.value);
        estado.endereco = end; estado.cotacao = null;
        info.innerHTML = `<b>${esc([end.logradouro, end.bairro].filter(Boolean).join(', ') || (end.offline ? 'Endereço não consultado (serviços de CEP fora do ar)' : ''))}</b><br>${esc(end.cidade)} - ${end.uf}<br><span class="muted">Calculando o frete…</span>`;
        el.querySelector('#endExtra').hidden = false;
        f.numero.focus();
        try {
          estado.cotacao = await APX.frete.cotar(end);
          info.innerHTML = `<b>${esc([end.logradouro, end.bairro].filter(Boolean).join(', ') || (end.offline ? 'Endereço não consultado (serviços de CEP fora do ar)' : ''))}</b><br>${esc(end.cidade)} - ${end.uf}` +
            (estado.cotacao ? `<div class="cep-out">${APX.ui.cotacaoHTML(estado.cotacao)}</div>` : '<br><span class="erro">Não entregamos neste endereço. Escolha a retirada na loja.</span>');
        } catch (e2) {
          info.innerHTML += `<br><span class="erro">${esc(e2.message)} Escolha a retirada na loja ou fale conosco.</span>`;
        }
      } catch (e) {
        estado.endereco = null; estado.cotacao = null;
        info.innerHTML = `<span class="erro">${esc(e.message)}</span>`;
        el.querySelector('#endExtra').hidden = true;
      }
      desenharResumo();
    }
    el.querySelector('#btnCep').onclick = buscarCep;
    f.cep.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); buscarCep(); } });

    f.addEventListener('submit', e => {
      e.preventDefault();
      const d = new FormData(f);
      const erro = el.querySelector('#ckErro');
      const falhas = [];
      if (!d.get('nome').trim()) falhas.push('informe seu nome');
      if (!/\S+@\S+\.\S+/.test(d.get('email'))) falhas.push('informe um e-mail válido');
      if (d.get('telefone').replace(/\D/g, '').length < 10) falhas.push('informe um celular com DDD');
      if (estado.entrega === 'entrega' && !estado.endereco) falhas.push('busque o CEP de entrega');
      if (estado.entrega === 'entrega' && estado.endereco && !estado.cotacao) falhas.push('aguarde o cálculo do frete ou escolha a retirada');
      if (estado.entrega === 'entrega' && estado.endereco && !d.get('numero').trim()) falhas.push('informe o número do endereço');
      if (!d.get('aceite')) falhas.push('aceite a Política de Privacidade');
      if (falhas.length) { erro.textContent = 'Para continuar: ' + falhas.join(', ') + '.'; erro.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      erro.textContent = '';

      const cliente = { nome: d.get('nome').trim(), email: d.get('email').trim(), telefone: d.get('telefone').trim(), marketing: !!d.get('marketing') };
      const entrega = estado.entrega === 'retirada'
        ? { tipo: 'retirada', unidade: 'Asa Norte', frete: 0, prazo: 'Avisamos quando estiver pronto' }
        : { tipo: 'entrega', endereco: { ...estado.endereco, numero: d.get('numero').trim(), complemento: d.get('complemento').trim() },
            frete: estado.cotacao?.valor || 0, prazo: estado.cotacao?.prazo, km: estado.cotacao?.km || null, tipoFrete: estado.cotacao?.tipo };
      try {
        const pedido = APX.pedidos.criar({ cliente, itens: s.carrinho, entrega, metodo: estado.metodo, parcelas: estado.parcelas });
        // lembra os dados do cliente para a próxima compra
        if (APX.store.get().usuario) APX.store.atualizar(st => { Object.assign(st.usuario, { nome: cliente.nome, email: cliente.email, telefone: cliente.telefone }); });
        else APX.store.set({ ultimoCliente: cliente });
        location.hash = 'pedido-' + pedido.numero;
      } catch (err) {
        erro.textContent = err.message;
      }
    });

    // pré-preenche com o último cliente (compra sem login)
    if (!s.usuario && s.ultimoCliente) {
      f.nome.value = s.ultimoCliente.nome; f.email.value = s.ultimoCliente.email; f.telefone.value = s.ultimoCliente.telefone;
    }
    desenharResumo();
  }
};
