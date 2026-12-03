/* Tela: conta (#conta) — login por perfil, pedidos, garagem e LGPD */
APX.views.conta = {
  titulo: 'Minha conta',
  aba: 'pedidos',
  render(el) {
    const { esc, brl, data, statusPill, PERFIS } = APX.ui;
    const s = APX.store.get();
    const u = s.usuario;

    const garagemHTML = () => s.garagem.length
      ? `<ul class="garagem-lista">${s.garagem.map(g => `
          <li class="${g.id === s.veiculoAtivo ? 'ativo' : ''}">
            <div><b>${esc(g.marca)} ${esc(g.modelo)}</b><span>${g.ano}${g.motor ? ' · motor ' + g.motor : ''}${g.placa ? ' · placa ' + esc(g.placa) : ''}</span></div>
            ${g.id === s.veiculoAtivo ? '<span class="pill green">Em uso</span>' : `<button class="btn btn-ghost btn-sm" data-ativar="${esc(g.id)}">Usar este</button>`}
            <button class="il-remover" data-remover="${esc(g.id)}" aria-label="Remover ${esc(g.marca)} ${esc(g.modelo)}">✕</button>
          </li>`).join('')}</ul>`
      : `<p class="muted">Nenhum veículo salvo. <a href="#busca">Busque pelo modelo do carro</a> e clique em "Salvar na garagem".</p>`;

    if (!u) {
      el.innerHTML = `
        <section class="pagina">
          <h1>Entrar</h1>
          <p class="lead">Escolha um perfil para conhecer o site. Cada perfil enxerga funções diferentes (controle de acesso por perfis, RBAC).</p>
          <form id="fLogin" class="login-box" novalidate>
            <div class="campos duas">
              <label>Nome<input name="nome" required value="${esc(s.ultimoCliente?.nome || '')}" placeholder="Seu nome"></label>
              <label>E-mail<input name="email" type="email" required value="${esc(s.ultimoCliente?.email || '')}" placeholder="voce@email.com"></label>
            </div>
            <div class="perfis">
              ${Object.entries(PERFIS).map(([k, p]) => `
                <button type="submit" class="perfil-card" name="perfil" value="${k}">
                  <b>${p.rotulo}</b><span>${p.desc}</span></button>`).join('')}
            </div>
            <p class="form-erro" id="loginErro" role="alert"></p>
            <p class="muted mini">Demonstração: não há senha. Na versão final o login usa e-mail e senha (token JWT), com autenticação em dois fatores para administradores (seção 6.1).</p>
          </form>
          <h2 class="h2-sm" style="margin-top:48px">Minha garagem</h2>
          ${garagemHTML()}
        </section>`;
      const f = el.querySelector('#fLogin');
      f.addEventListener('submit', e => {
        e.preventDefault();
        const perfil = e.submitter?.value || 'cliente';
        const nome = f.nome.value.trim() || PERFIS[perfil].rotulo;
        const email = f.email.value.trim() || `${perfil}@demo.autopecasx`;
        if (f.email.value && !/\S+@\S+\.\S+/.test(f.email.value)) { el.querySelector('#loginErro').textContent = 'E-mail inválido.'; return; }
        APX.store.set({ usuario: { nome, email, telefone: s.ultimoCliente?.telefone || '', perfil, desde: new Date().toISOString() } });
        APX.ui.toast(`Olá, ${nome.split(' ')[0]}!`);
        location.hash = (perfil === 'admin' || perfil === 'atendente') ? 'admin' : 'conta';
      });
      this.bindGaragem(el);
      return;
    }

    const meus = s.pedidos.filter(p => p.cliente.email === u.email);
    const aba = this.aba;

    el.innerHTML = `
      <section class="pagina">
        <div class="conta-topo">
          <div><h1>Olá, ${esc(u.nome.split(' ')[0])}</h1>
            <p class="muted">${esc(u.email)} · <span class="pill">${PERFIS[u.perfil].rotulo}</span></p></div>
          <div class="acoes">
            ${APX.store.pode('admin.ver') ? '<a class="btn btn-red btn-sm" href="#admin">Painel da loja</a>' : ''}
            <button class="btn btn-ghost btn-sm" id="btnSair">Sair</button>
          </div>
        </div>
        ${u.perfil === 'oficina' ? '<div class="b2b-banner">Perfil profissional ativo: <b>10% de desconto</b> em todo o catálogo, somado às promoções.</div>' : ''}

        <div class="tabs abas" role="tablist">
          ${[['pedidos', `Meus pedidos (${meus.length})`], ['garagem', `Minha garagem (${s.garagem.length})`], ['dados', 'Dados e privacidade']]
            .map(([k, r]) => `<button type="button" role="tab" aria-selected="${aba === k}" class="${aba === k ? 'on' : ''}" data-aba="${k}">${r}</button>`).join('')}
        </div>

        <div class="aba-conteudo">
          ${aba === 'pedidos' ? (meus.length ? `<div class="tabela-wrap"><table class="tabela">
              <thead><tr><th>Pedido</th><th>Data</th><th>Itens</th><th>Total</th><th>Status</th><th></th></tr></thead>
              <tbody>${meus.map(p => `<tr>
                <td><b>#${p.numero}</b></td><td>${data(p.criadoEm)}</td><td>${p.totais.itens}</td><td>${brl(p.totais.total)}</td>
                <td>${statusPill(p.status)}</td><td><a href="#pedido-${p.numero}">Acompanhar →</a></td></tr>`).join('')}</tbody></table></div>`
            : `<p class="muted">Você ainda não fez pedidos com este e-mail. <a href="#busca">Buscar peças</a></p>`) : ''}

          ${aba === 'garagem' ? garagemHTML() : ''}

          ${aba === 'dados' ? `
            <div class="lgpd-grid">
              <div class="ck-box">
                <h3>Seus dados (portabilidade)</h3>
                <p class="muted mini">Tudo o que o autoPeçasX guarda sobre você neste navegador, em formato JSON.</p>
                <textarea id="meusDados" readonly rows="8">${esc(JSON.stringify({ usuario: u, garagem: s.garagem, pedidos: meus.map(p => ({ numero: p.numero, criadoEm: p.criadoEm, total: p.totais.total, status: p.status })), consentimento: s.consentimento }, null, 2))}</textarea>
                <button class="btn btn-ghost btn-sm" data-copiar="meusDados">Copiar meus dados</button>
              </div>
              <div class="ck-box">
                <h3>Excluir minha conta</h3>
                <p class="muted mini">Remove nome, e-mail, telefone e garagem. Pedidos já feitos são mantidos de forma anônima pelo prazo exigido pela legislação fiscal (LGPD, art. 16).</p>
                <button class="btn btn-ghost btn-sm perigo" id="btnExcluir">Excluir conta e dados pessoais</button>
                <div id="confirmaExcluir" hidden class="confirma">
                  <p>Tem certeza? Essa ação não pode ser desfeita.</p>
                  <button class="btn btn-red btn-sm" id="btnExcluirSim">Sim, excluir</button>
                  <button class="btn btn-ghost btn-sm" id="btnExcluirNao">Cancelar</button>
                </div>
              </div>
            </div>` : ''}
        </div>
      </section>`;

    el.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { APX.views.conta.aba = b.dataset.aba; this.render(el); });
    el.querySelector('#btnSair').onclick = () => { APX.store.set({ usuario: null }); APX.ui.toast('Você saiu da conta'); };
    const ex = el.querySelector('#btnExcluir');
    if (ex) {
      ex.onclick = () => { el.querySelector('#confirmaExcluir').hidden = false; };
      el.querySelector('#btnExcluirNao').onclick = () => { el.querySelector('#confirmaExcluir').hidden = true; };
      el.querySelector('#btnExcluirSim').onclick = () => {
        APX.store.atualizar(st => {
          st.pedidos.forEach(p => { if (p.cliente.email === u.email) p.cliente = { nome: 'Titular removido', email: '—', telefone: '—', anonimizado: true }; });
          st.usuario = null; st.garagem = []; st.veiculoAtivo = null; st.ultimoCliente = null;
        });
        APX.ui.toast('Conta e dados pessoais excluídos');
      };
    }
    this.bindGaragem(el);
  },

  bindGaragem(el) {
    el.querySelectorAll('[data-ativar]').forEach(b => b.onclick = () => { APX.store.ativarVeiculo(b.dataset.ativar); APX.ui.toast('Veículo em uso atualizado'); });
    el.querySelectorAll('[data-remover]').forEach(b => b.onclick = () => APX.store.removerVeiculo(b.dataset.remover));
  }
};
