/* =========================================================
   main.js — inicialização: cabeçalho, roteador e cookies.
   ========================================================= */
(() => {
  const cont = document.getElementById('cartCount');
  const cartBtn = document.getElementById('cartBtn');
  const contaLink = document.getElementById('contaLink');
  const adminLink = document.getElementById('adminLink');

  function cabecalho() {
    const n = APX.store.qtdCarrinho();
    cont.textContent = n;
    cont.hidden = n === 0;
    cartBtn.setAttribute('aria-label', `Carrinho, ${n} ${n === 1 ? 'item' : 'itens'}`);
    const u = APX.store.get().usuario;
    contaLink.textContent = u ? u.nome.split(' ')[0] : 'Entrar';
    contaLink.previousElementSibling.textContent = u ? 'Olá,' : 'Minha conta';
    adminLink.hidden = !APX.store.pode('admin.ver');
  }

  let ultimo = APX.store.qtdCarrinho();
  APX.store.assinar(() => {
    cabecalho();
    const n = APX.store.qtdCarrinho();
    if (n > ultimo) { cartBtn.classList.remove('pulse'); void cartBtn.offsetWidth; cartBtn.classList.add('pulse'); }
    ultimo = n;
    APX.router.atualizar();
  });

  document.getElementById('linkCookies').addEventListener('click', e => { e.preventDefault(); APX.cookies.abrir(true); });

  cabecalho();
  APX.router.resolver();
  setTimeout(() => APX.cookies.abrir(), 1200);
})();
