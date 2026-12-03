/* =========================================================
   router — navegação por hash (#carrinho, #produto-APX-FR-1001...).
   Sem rota → mostra a página inicial. Âncoras da página inicial
   (#busca, #loja...) continuam funcionando normalmente.
   ========================================================= */
window.APX = window.APX || {};
APX.views = APX.views || {};

APX.router = (() => {
  const ROTAS = ['produto', 'carrinho', 'checkout', 'pedido', 'conta', 'admin', 'privacidade'];
  const TITULO = 'autoPeçasX — Autopeças em Brasília';

  const home = () => document.getElementById('home');
  const view = () => document.getElementById('view');
  let rotaAtual = null;

  function identificar(hash) {
    for (const r of ROTAS) {
      if (hash === r) return { rota: r, param: null };
      if (hash.startsWith(r + '-')) return { rota: r, param: hash.slice(r.length + 1) };
    }
    return null;
  }

  function resolver() {
    const hash = decodeURIComponent(location.hash.slice(1));
    const alvo = identificar(hash);

    if (!alvo || !APX.views[alvo.rota]) {
      const vinhaDeView = rotaAtual !== null;
      rotaAtual = null;
      view().hidden = true; view().innerHTML = '';
      home().hidden = false;
      document.title = TITULO;
      window.dispatchEvent(new Event('resize')); // a animação recalcula as medidas
      const ancora = hash && document.getElementById(hash);
      if (ancora) requestAnimationFrame(() => ancora.scrollIntoView({ behavior: vinhaDeView ? 'auto' : 'smooth' }));
      else if (vinhaDeView) scrollTo(0, 0);
      return;
    }

    rotaAtual = alvo.rota;
    home().hidden = true;
    view().hidden = false;
    const def = APX.views[alvo.rota];
    try {
      def.render(view(), alvo.param);
    } catch (e) {
      console.error(e);
      view().innerHTML = `<section class="pagina"><h1 tabindex="-1">Algo deu errado</h1><p class="lead">${APX.ui.esc(e.message)}</p><a class="btn btn-red" href="#">Voltar ao início</a></section>`;
    }
    document.title = (typeof def.titulo === 'function' ? def.titulo(alvo.param) : def.titulo) + ' · autoPeçasX';
    scrollTo(0, 0);
    // acessibilidade: leva o foco ao título da nova tela
    const h1 = view().querySelector('h1');
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
  }

  // re-renderiza a tela atual quando o estado muda (ex.: outra aba atualizou o pedido)
  function atualizar() {
    if (!rotaAtual) return;
    const def = APX.views[rotaAtual];
    if (def.reativo === false) return;
    const ativo = document.activeElement;
    if (ativo && view().contains(ativo) && /INPUT|SELECT|TEXTAREA/.test(ativo.tagName)) return; // não atrapalha quem está digitando
    const y = scrollY;
    resolverSemFoco();
    scrollTo(0, y);
  }
  function resolverSemFoco() {
    const alvo = identificar(decodeURIComponent(location.hash.slice(1)));
    if (alvo && APX.views[alvo.rota]) APX.views[alvo.rota].render(view(), alvo.param);
  }

  window.addEventListener('hashchange', resolver);
  return { resolver, atualizar, ir: h => { location.hash = h; } };
})();
