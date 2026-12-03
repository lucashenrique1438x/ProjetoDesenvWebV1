/* Tela: painel administrativo (#admin) — atendente e administrador */
APX.views.admin = {
  titulo: 'Painel da loja',
  aba: 'pedidos',
  filtro: 'abertos',
  render(el) {
    const { esc, brl, data, statusPill, CATS, PERFIS } = APX.ui;
    const s = APX.store.get();

    if (!APX.store.pode('admin.ver')) {
      el.innerHTML = `<section class="pagina"><h1>Acesso restrito</h1>
        <p class="lead">O painel é exclusivo para os perfis <b>Atendente de loja</b> e <b>Administrador</b>.</p>
        <a class="btn btn-red" href="#conta">Entrar com outro perfil</a></section>`;
      return;
    }
    const ehAdmin = APX.store.perfil() === 'admin';
    const abas = [['pedidos', 'Pedidos'], ...(ehAdmin ? [['produtos', 'Produtos'], ['promocoes', 'Promoções'], ['relatorios', 'Relatórios']] : []), ['estoque', 'Estoque'], ['integracoes', 'Integrações']];
    if (!abas.some(a => a[0] === this.aba)) this.aba = 'pedidos';
    const aba = this.aba;
    const S = APX.pedidos.STATUS;

    let conteudo = '';

    /* ---------------- PEDIDOS ---------------- */
    if (aba === 'pedidos') {
      const filtros = { abertos: p => !['concluido', 'cancelado'].includes(p.status), todos: () => true, ...Object.fromEntries(Object.keys(S).map(k => [k, p => p.status === k])) };
      const lista = s.pedidos.filter(filtros[this.filtro] || filtros.abertos);
      conteudo = `
        <div class="admin-barra">
          <label>Mostrar <select id="filtroStatus">
            <option value="abertos">Em aberto</option><option value="todos">Todos</option>
            ${Object.entries(S).map(([k, v]) => `<option value="${k}">${v.rotulo}</option>`).join('')}
          </select></label>
          <span class="muted">${lista.length} pedido(s)</span>
        </div>
        ${lista.length ? `<div class="tabela-wrap"><table class="tabela">
          <thead><tr><th>Pedido</th><th>Cliente</th><th>Entrega</th><th>Pagamento</th><th>Total</th><th>Status</th><th>Próxima ação</th></tr></thead>
          <tbody>${lista.map(p => `<tr>
            <td><a href="#pedido-${p.numero}"><b>#${p.numero}</b></a><small>${data(p.criadoEm)}</small></td>
            <td>${esc(p.cliente.nome)}<small>${esc(PERFIS[p.perfil]?.rotulo || 'Visitante')}</small></td>
            <td>${p.entrega.tipo === 'retirada' ? 'Retirada' : esc(p.entrega.endereco.cidade + '/' + p.entrega.endereco.uf)}</td>
            <td>${{ pix: 'Pix', boleto: 'Boleto', cartao: 'Cartão ' + p.pagamento.parcelas + 'x' }[p.pagamento.metodo]}</td>
            <td>${brl(p.totais.total)}</td>
            <td>${statusPill(p.status)}</td>
            <td class="acoes-status">${APX.pedidos.PROXIMOS[p.status]
              .filter(n => n !== 'pronto_retirada' || p.entrega.tipo === 'retirada')
              .filter(n => n !== 'enviado' || p.entrega.tipo === 'entrega')
              .map(n => `<button class="btn btn-sm ${n === 'cancelado' ? 'btn-ghost perigo' : 'btn-red'}" data-num="${p.numero}" data-st="${n}">${{ pago: 'Confirmar pagamento', em_separacao: 'Separar', pronto_retirada: 'Pronto p/ retirada', enviado: 'Marcar enviado', concluido: 'Concluir', cancelado: 'Cancelar' }[n]}</button>`).join('') || '<span class="muted">—</span>'}</td>
          </tr>`).join('')}</tbody></table></div>`
        : `<p class="vazio">Nenhum pedido aqui. Faça uma compra pelo site para vê-la chegar no painel.</p>`}
        <p class="muted mini">Dica: abra o pedido em outra aba como cliente e mude o status aqui — a outra aba atualiza sozinha.</p>`;
    }

    /* ---------------- PROMOÇÕES ---------------- */
    if (aba === 'promocoes') {
      const alvoNome = a => a === 'todas' ? 'Loja toda' : CATS[a] || (APX.catalogo.obter(a)?.nome + ' (' + a + ')');
      conteudo = `
        <form id="fPromo" class="ck-box promo-form">
          <h3>Nova promoção</h3>
          <div class="campos quatro">
            <label>Nome<input name="nome" required placeholder="Ex.: Black Friday"></label>
            <label>Vale para<select name="alvo">
              <option value="todas">Loja toda</option>
              <optgroup label="Categoria">${Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</optgroup>
              <optgroup label="Peça específica">${APX.catalogo.todos().map(i => `<option value="${i.sku}">${esc(i.nome)} — ${esc(i.fabricante)}</option>`).join('')}</optgroup>
            </select></label>
            <label>Desconto (%)<input name="percentual" type="number" min="1" max="70" required value="10"></label>
            <label>Válida até<input name="ate" type="date"></label>
          </div>
          <button class="btn btn-red btn-sm">Criar promoção</button>
          <span class="form-erro" id="promoErro"></span>
        </form>
        <div class="tabela-wrap"><table class="tabela">
          <thead><tr><th>Promoção</th><th>Vale para</th><th>Desconto</th><th>Validade</th><th>Ativa</th><th></th></tr></thead>
          <tbody>${s.promocoes.map(p => `<tr>
            <td><b>${esc(p.nome)}</b></td><td>${esc(alvoNome(p.alvo))}</td><td>${p.percentual}%</td>
            <td>${p.ate ? new Date(p.ate + 'T23:59:59').toLocaleDateString('pt-BR') : 'Sem prazo'}</td>
            <td><label class="switch"><input type="checkbox" data-toggle="${p.id}" ${p.ativa ? 'checked' : ''} aria-label="Ativar ${esc(p.nome)}"><span></span></label></td>
            <td><button class="il-remover" data-del="${p.id}" aria-label="Excluir ${esc(p.nome)}">✕</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">Nenhuma promoção.</td></tr>'}
          </tbody></table></div>
        <p class="muted mini">As promoções valem na hora para todos os clientes: vitrine, carrinho e checkout. Se duas valem para a mesma peça, aplica-se a maior.</p>`;
    }

    /* ---------------- RELATÓRIOS ---------------- */
    if (aba === 'relatorios') {
      const validos = s.pedidos.filter(p => p.status !== 'cancelado');
      const pagos = validos.filter(p => p.status !== 'aguardando_pagamento');
      const fat = pagos.reduce((t, p) => t + p.totais.total, 0);
      const porCat = {};
      const porSku = {};
      pagos.forEach(p => p.itens.forEach(i => {
        const c = APX.catalogo.obter(i.sku)?.categoria; if (c) porCat[c] = (porCat[c] || 0) + i.precoUnit * i.qtd;
        porSku[i.sku] = porSku[i.sku] || { nome: i.nome, qtd: 0, valor: 0 };
        porSku[i.sku].qtd += i.qtd; porSku[i.sku].valor += i.precoUnit * i.qtd;
      }));
      const maxCat = Math.max(1, ...Object.values(porCat));
      const top = Object.entries(porSku).sort((a, b) => b[1].valor - a[1].valor).slice(0, 5);
      const porMetodo = ['pix', 'cartao', 'boleto'].map(m => [m, validos.filter(p => p.pagamento.metodo === m).length]);
      const porEntrega = ['retirada', 'entrega'].map(m => [m, validos.filter(p => p.entrega.tipo === m).length]);
      const b2b = validos.filter(p => p.perfil === 'oficina').length;

      conteudo = `
        <div class="kpis">
          <div><small>Faturamento (pagos)</small><strong>${brl(fat)}</strong></div>
          <div><small>Pedidos válidos</small><strong>${validos.length}</strong></div>
          <div><small>Ticket médio</small><strong>${brl(pagos.length ? fat / pagos.length : 0)}</strong></div>
          <div><small>Aguardando pagamento</small><strong>${validos.length - pagos.length}</strong></div>
        </div>
        <div class="rel-grid">
          <div class="ck-box"><h3>Vendas por categoria</h3>
            ${Object.keys(porCat).length ? '' : '<p class="muted">Sem vendas pagas ainda.</p>'}${Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="barra"><span>${CATS[c]}</span><div><i style="width:${(v / maxCat) * 100}%"></i></div><b>${brl(v)}</b></div>`).join('')}
          </div>
          <div class="ck-box"><h3>Peças mais vendidas</h3>
            ${top.length ? `<ol class="top">${top.map(([sku, d]) => `<li><span>${esc(d.nome)} <small>${sku}</small></span><b>${d.qtd} un. · ${brl(d.valor)}</b></li>`).join('')}</ol>` : '<p class="muted">Sem vendas pagas ainda.</p>'}
          </div>
          <div class="ck-box"><h3>Canais</h3>
            <ul class="lista-simples">
              ${porMetodo.map(([m, n]) => `<li><span>${{ pix: 'Pix', cartao: 'Cartão', boleto: 'Boleto' }[m]}</span><b>${n}</b></li>`).join('')}
              ${porEntrega.map(([m, n]) => `<li><span>${m === 'retirada' ? 'Retirada na loja' : 'Entrega'}</span><b>${n}</b></li>`).join('')}
              <li><span>Pedidos de oficinas (B2B)</span><b>${b2b}</b></li>
            </ul>
          </div>
        </div>`;
    }

    /* ---------------- PRODUTOS (cadastro + aplicações veiculares) ---------------- */
    if (aba === 'produtos') conteudo = APX.views.adminProdutos.html(this);

    /* ---------------- ESTOQUE ---------------- */
    if (aba === 'estoque') {
      const itens = APX.catalogo.todos().map(i => ({ ...i, reservado: s.reservas[i.sku] || 0, disp: APX.store.disponivel(i.sku) }))
        .sort((a, b) => a.disp - b.disp);
      conteudo = `
        <p class="muted mini">Em produção estes números vêm do Datacar (fonte oficial de estoque, ADR-002). Aqui: estoque do catálogo menos as reservas dos pedidos.</p>
        <div class="tabela-wrap"><table class="tabela">
          <thead><tr><th>Peça</th><th>Código</th><th>Estoque</th><th>Reservado</th><th>Disponível</th></tr></thead>
          <tbody>${itens.map(i => `<tr class="${i.disp <= 4 ? 'alerta' : ''}">
            <td><a href="#produto-${i.sku}">${esc(i.nome)}</a><small>${esc(i.fabricante)}</small></td><td><code>${i.sku}</code></td>
            <td>${i.estoque}</td><td>${i.reservado}</td><td><b>${i.disp}</b>${i.disp <= 4 ? ' <span class="pill amber">baixo</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`;
    }

    /* ---------------- INTEGRAÇÕES (GET /health/integrations) ---------------- */
    if (aba === 'integracoes') {
      const linha = (nome, ok, det) => `<li><i class="${ok === true ? 'ok' : ok === false ? 'off' : 'sim'}"></i><div><b>${nome}</b><span>${det}</span></div></li>`;
      conteudo = `
        <ul class="saude">
          ${linha('API FIPE (veículos)', APX.fipe.modo === 'api', APX.fipe.modo === 'api' ? 'Online · ' + esc(APX.fipe.base || '') : 'Indisponível — usando lista local (modo degradado)')}
          ${linha('ViaCEP / BrasilAPI (CEP)', null, 'Públicas, sem chave · consultadas sob demanda')}
          ${linha('Rede Âncora (catálogo)', null, 'Simulado — catálogo local de demonstração (config.catalogo.fonte = "' + APX.catalogo.fonte + '")')}
          ${linha('Datacar (estoque e preço)', null, 'Simulado — reservas locais')}
          ${linha('Mercado Pago (pagamentos)', null, 'Simulado — confirmação manual por botão')}
          ${linha('Melhor Envio (frete)', null, 'Simulado — tabela por região')}
        </ul>
        <p class="muted mini">Verde: integração real ativa · Cinza: simulada nesta versão · Laranja: fora do ar.</p>
        ${ehAdmin ? `<div class="ck-box perigo-box"><h3>Dados de demonstração</h3><p class="muted mini">Apaga pedidos, reservas, promoções, garagem e sessão deste navegador.</p>
          <button class="btn btn-ghost btn-sm perigo" id="btnReset">Restaurar dados iniciais</button></div>` : ''}`;
    }

    el.innerHTML = `
      <section class="pagina">
        <div class="conta-topo">
          <div><h1>Painel da loja</h1><p class="muted">${esc(s.usuario.nome)} · <span class="pill">${PERFIS[s.usuario.perfil].rotulo}</span> · Unidade Asa Norte</p></div>
          <a class="btn btn-ghost btn-sm" href="#conta">Minha conta</a>
        </div>
        <div class="tabs abas" role="tablist">${abas.map(([k, r]) => `<button type="button" role="tab" aria-selected="${aba === k}" class="${aba === k ? 'on' : ''}" data-aba="${k}">${r}</button>`).join('')}</div>
        <div class="aba-conteudo">${conteudo}</div>
      </section>`;

    /* ---------------- eventos ---------------- */
    el.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { this.aba = b.dataset.aba; this.render(el); });
    const fs = el.querySelector('#filtroStatus');
    if (fs) { fs.value = this.filtro; fs.onchange = () => { this.filtro = fs.value; this.render(el); }; }
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => {
      try { APX.pedidos.mudarStatus(b.dataset.num, b.dataset.st, s.usuario.perfil); APX.ui.toast(`Pedido #${b.dataset.num}: ${S[b.dataset.st].rotulo}`); }
      catch (e) { APX.ui.toast(e.message); }
    });
    const fp = el.querySelector('#fPromo');
    if (fp) fp.onsubmit = e => {
      e.preventDefault();
      if (!APX.store.pode('promocao.editar')) return;
      const d = new FormData(fp);
      const pct = Number(d.get('percentual'));
      if (!d.get('nome').trim() || !(pct >= 1 && pct <= 70)) { el.querySelector('#promoErro').textContent = 'Informe nome e desconto entre 1% e 70%.'; return; }
      APX.store.atualizar(st => st.promocoes.push({ id: 'promo-' + Date.now(), nome: d.get('nome').trim(), alvo: d.get('alvo'), percentual: pct, ativa: true, ate: d.get('ate') || null }));
      APX.ui.toast('Promoção criada');
    };
    el.querySelectorAll('[data-toggle]').forEach(c => c.onchange = () => APX.store.atualizar(st => { st.promocoes.find(p => p.id === c.dataset.toggle).ativa = c.checked; }));
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => APX.store.atualizar(st => { st.promocoes = st.promocoes.filter(p => p.id !== b.dataset.del); }));
    if (aba === 'produtos') APX.views.adminProdutos.ligar(el, this);
    const rs = el.querySelector('#btnReset');
    if (rs) rs.onclick = () => { APX.store.resetar(); APX.ui.toast('Dados de demonstração restaurados'); location.hash = ''; };
  }
};
