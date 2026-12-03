/* =========================================================
   home.js — visual do cabeçalho e da página inicial:
   ícones, menu de categorias, banners, cards de categoria,
   vitrine de ofertas e rodapé. Usa só o que o site já tinha:
   busca por texto, busca por modelo do veículo e as categorias.
   ========================================================= */
(() => {
  const $ = id => document.getElementById(id);
  const { esc, icone, CATS } = APX.ui;
  const RESUMO = {
    freios: 'Discos, pastilhas e fluidos de freio.',
    suspensao: 'Bieletas e componentes de suspensão.',
    motor: 'Filtros, velas, bobinas, correias, bomba d’água e válvula termostática.',
    fluidos: 'Óleo de motor e de câmbio, aditivo de radiador, fluidos de freio e de direção.'
  };

  // ícones declarados no HTML (<span class="ni" data-ico="...">)
  document.querySelectorAll('.ni[data-ico]').forEach(s => { if (!s.firstChild) s.innerHTML = icone(s.dataset.ico); });
  $('btnMenu').innerHTML = icone('menu');
  document.querySelector('.busca-topo button').innerHTML = icone('busca');
  $('whatsFlutuante').innerHTML = icone('whatsapp') + '<span>Atendimento</span>';

  /* ---------- altura do cabeçalho fixo (animação e âncoras usam) ---------- */
  const hdr = document.querySelector('.hdr-fixo'), topbar = document.querySelector('.topbar');
  const medir = () => {
    document.documentElement.style.setProperty('--hdr', hdr.offsetHeight + 'px');
    document.documentElement.style.setProperty('--topbar-neg', -topbar.offsetHeight + 'px');
  };
  addEventListener('resize', medir); medir();

  /* ---------- categorias: barra, menu, cards e rodapé ---------- */
  function desenharCategorias() {
    const cont = {};
    APX.catalogo.todos().forEach(i => { cont[i.categoria] = (cont[i.categoria] || 0) + 1; });
    const cats = Object.entries(CATS);
    $('depLinks').innerHTML = cats.map(([c, n]) => `<li><a href="#busca" data-cat="${c}">${esc(n)}</a></li>`).join('') +
      '<li><a href="#busca" data-cat="">Todas as peças</a></li><li><a href="#ofertas" class="dep-ofertas">Ofertas</a></li><li><a href="#loja">Nossa loja</a></li>';

    $('megaMenu').innerHTML = `<div class="wrap mega-in">
      <div class="mega-topo"><b>Categorias</b><button type="button" class="mega-fechar" id="megaFechar" aria-label="Fechar menu">${icone('fechar')}</button></div>
      <div class="mega-cols">${cats.map(([c, n]) => `
        <div class="mega-col"><a class="mega-dep" href="#busca" data-cat="${c}">${icone(c, 'ico-dep')}<span>${esc(n)}</span>${cont[c] ? `<em>${cont[c]}</em>` : ''}</a>
          <ul><li><a href="#busca" data-cat="${c}" class="tem">${esc(RESUMO[c])}</a></li></ul></div>`).join('')}</div>
      <div class="mega-rodape"><a href="#busca">${icone('placa')} Buscar peças pelo modelo do carro</a><a href="#loja">${icone('loja')} Nossa loja</a><a href="https://wa.me/${APX.config.loja.whatsapp}" target="_blank" rel="noopener">${icone('whatsapp')} Atendimento no WhatsApp</a></div>
    </div>`;
    $('megaFechar').onclick = () => abrirMenu(false);

    $('depsGrid').innerHTML = cats.map(([c, n]) => `
      <a class="dep-card" href="#busca" data-cat="${c}">
        <span class="dep-ico">${icone(c)}</span>
        <b>${esc(n)}</b>
        <small>${esc(RESUMO[c])}</small>
        <span class="dep-n">${cont[c] || 0} ${cont[c] === 1 ? 'peça' : 'peças'}</span>
      </a>`).join('');

    $('rodapeDeps').innerHTML = cats.map(([c, n]) => `<li><a href="#busca" data-cat="${c}">${esc(n)}</a></li>`).join('');
  }

  // qualquer link de categoria abre a busca já filtrada
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-cat]');
    if (!a) return;
    e.preventDefault();
    abrirMenu(false);
    APX.verCategoria(a.dataset.cat);
  });

  /* ---------- abrir/fechar o menu (botão no desktop e no celular) ---------- */
  const mega = $('megaMenu');
  function abrirMenu(abrir = mega.hidden) {
    mega.hidden = !abrir;
    document.body.classList.toggle('menu-aberto', abrir);
    [$('btnDeps'), $('btnMenu')].forEach(b => b.setAttribute('aria-expanded', abrir));
    if (abrir) mega.querySelector('a')?.focus({ preventScroll: true });
  }
  $('btnDeps').onclick = () => abrirMenu();
  $('btnMenu').onclick = () => abrirMenu();
  mega.addEventListener('click', e => { if (e.target.closest('a')) abrirMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !mega.hidden) { abrirMenu(false); $('btnDeps').focus(); } });
  document.addEventListener('click', e => { if (!mega.hidden && !e.target.closest('#megaMenu, #btnDeps, #btnMenu')) abrirMenu(false); });
  addEventListener('hashchange', () => abrirMenu(false));

  /* ---------- busca do topo: nome, código ou referência da peça ---------- */
  $('buscaTopo').addEventListener('submit', e => {
    e.preventDefault();
    const inp = $('buscaTopoInput');
    const termo = inp.value.trim();
    if (!termo) return;
    inp.blur();
    APX.buscarTexto(termo);
  });

  /* ---------- banners ---------- */
  const BANNERS = [
    { kicker: 'Retire hoje', titulo: 'Compre on-line e retire grátis na Asa Norte', texto: 'Separamos o pedido e avisamos quando estiver pronto. Sem custo de frete.', botao: 'Ver categorias', link: '#departamentos', imagens: ['img/disco.webp', 'img/pastilhas.webp'], tema: 'vermelho' },
    { kicker: 'Pagamento', titulo: '5% de desconto no Pix ou até 6x sem juros', texto: 'Pix, cartão de crédito ou boleto direto no site.', botao: 'Ver ofertas', link: '#ofertas', imagens: ['img/filtro-ar.webp', 'img/filtro-oleo.webp', 'img/oleo.webp'], tema: 'grafite' },
    { kicker: 'Entrega', titulo: 'Receba no DF e entorno', texto: 'O frete é calculado pelo CEP, conforme a distância até a loja.', botao: 'Calcular o frete', link: '#busca', imagens: ['img/valvula.webp', 'img/bieleta.webp'], tema: 'azul' }
  ];
  let idx = 0, timer = null;
  function desenharBanners() {
    const bs = BANNERS;
    $('banners').innerHTML = `
      ${bs.map((b, i) => `<div class="banner tema-${b.tema} ${i === idx ? 'on' : ''}" role="group" aria-roledescription="slide" aria-label="${i + 1} de ${bs.length}" ${i === idx ? '' : 'aria-hidden="true"'}>
        <div class="banner-txt"><span>${esc(b.kicker)}</span><h2>${esc(b.titulo)}</h2><p>${esc(b.texto)}</p>
          <a class="btn btn-claro" href="${b.link}" ${i === idx ? '' : 'tabindex="-1"'}>${esc(b.botao)}</a></div>
        <div class="banner-img">${b.imagens.map(s => `<img src="${s}" alt="">`).join('')}</div>
      </div>`).join('')}
      <div class="banner-nav"><button type="button" data-b="-1" aria-label="Banner anterior">‹</button>${bs.map((_, i) => `<button type="button" class="dot ${i === idx ? 'on' : ''}" data-i="${i}" aria-label="Ir para o banner ${i + 1}"></button>`).join('')}<button type="button" data-b="1" aria-label="Próximo banner">›</button></div>`;
  }
  function ir(n) { idx = (n + BANNERS.length) % BANNERS.length; desenharBanners(); }
  $('banners').onclick = e => { const b = e.target.closest('button'); if (!b) return; ir(b.dataset.i !== undefined ? +b.dataset.i : idx + +b.dataset.b); };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => { if (!document.hidden && !$('banners').matches(':hover, :focus-within')) ir(idx + 1); }, 6500);

  /* ---------- vitrine de ofertas (promoções cadastradas no painel) ---------- */
  function desenharOfertas() {
    const promos = APX.store.get().promocoes || [];
    const lista = APX.catalogo.todos().filter(i => APX.precos.promocaoPara(i, promos)).slice(0, 8);
    $('ofertas').hidden = !lista.length;
    $('trilhoOfertas').innerHTML = lista.map(i => APX.views.produto.card(APX.catalogo.produto(i.sku), APX.store.veiculoAtivo())).join('');
  }

  function tudo() { desenharCategorias(); desenharOfertas(); }
  let ultimo = '';
  APX.store.assinar(s => {
    const chave = JSON.stringify([s.produtos, s.produtosRemovidos, s.promocoes, s.reservas]);
    if (chave !== ultimo) { ultimo = chave; tudo(); }
  });
  tudo();
  desenharBanners();
})();
