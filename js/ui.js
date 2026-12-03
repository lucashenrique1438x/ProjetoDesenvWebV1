/* =========================================================
   ui — utilitários de interface compartilhados pelas telas.
   ========================================================= */
window.APX = window.APX || {};

APX.ui = (() => {
  const brl = v => APX.precos.brl(v);

  // Escapa texto antes de inserir em HTML (proteção contra XSS — seção 6.4)
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const CATS = { freios: 'Freios', suspensao: 'Suspensão', motor: 'Motor', fluidos: 'Óleos e fluidos' };
  const PERFIS = {
    cliente:   { rotulo: 'Cliente', desc: 'Pessoa física' },
    oficina:   { rotulo: 'Oficina / mecânico', desc: 'Cliente profissional, 10% de desconto' },
    atendente: { rotulo: 'Atendente de loja', desc: 'Atualiza pedidos da unidade' },
    admin:     { rotulo: 'Administrador', desc: 'Pedidos, promoções e relatórios' }
  };

  /* ---- ícones de linha ---- */
  const GRANDES = new Set(['motor', 'freios', 'suspensao', 'fluidos']);
  function icone(nome, cls = '') {
    const d = APX.dados?.icones?.[nome];
    if (!d) return '';
    const vb = GRANDES.has(nome) ? 48 : 24;
    return `<svg class="ico ${cls}" viewBox="0 0 ${vb} ${vb}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="${vb === 48 ? 2.2 : 1.8}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  }

  const data = iso => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  // bloco de preço com riscado e selos de desconto
  function preco(produtoOuItem, { grande = false } = {}) {
    const p = APX.precos.calcular(produtoOuItem, APX.store.contextoPreco());
    const selos = [];
    if (p.promocao) selos.push(`<span class="selo promo">-${p.promocao.percentual}% ${esc(p.promocao.nome)}</span>`);
    if (p.b2b) selos.push(`<span class="selo b2b">-10% oficina</span>`);
    return `<div class="preco ${grande ? 'grande' : ''}">
      ${p.temDesconto ? `<s>${brl(p.base)}</s>` : ''}
      <strong>${brl(p.final)}</strong>
      ${selos.length ? `<div class="selos">${selos.join('')}</div>` : ''}
    </div>`;
  }

  function statusPill(status) {
    const s = APX.pedidos.STATUS[status];
    return `<span class="pill ${s.cor}">${s.rotulo}</span>`;
  }

  /* ---- toast (aviso rápido) ---- */
  let toastTimer;
  function toast(msg, { acao, href } = {}) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.innerHTML = `<span>${esc(msg)}</span>${acao ? `<a href="${href}">${esc(acao)}</a>` : ''}`;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), 3200);
  }

  /* ---- adicionar ao carrinho (usado em vários lugares) ---- */
  function adicionarAoCarrinho(sku, qtd = 1) {
    if (APX.store.disponivel(sku) <= 0) return toast('Peça sem estoque no momento.');
    APX.store.adicionar(sku, qtd);
    const p = APX.catalogo.obter(sku);
    toast(`${p.nome} adicionado ao carrinho`, { acao: 'Ver carrinho', href: '#carrinho' });
  }

  // delegação: qualquer botão com data-add="SKU" adiciona ao carrinho
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    e.preventDefault();
    adicionarAoCarrinho(b.dataset.add, Number(b.dataset.qtd || 1));
  });

  /* ---- copiar texto (Pix copia e cola, linha do boleto, dados LGPD) ---- */
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-copiar]');
    if (!b) return;
    const alvo = document.getElementById(b.dataset.copiar);
    const texto = alvo.value ?? alvo.textContent;
    try { await navigator.clipboard.writeText(texto); toast('Copiado!'); }
    catch { alvo.select?.(); toast('Selecione o texto e copie com Ctrl+C'); }
  });

  // tabela de faixas de frete (texto)
  const faixasFrete = () => APX.config.frete.faixas.map((f, i, fs) =>
    `${i === 0 ? 'até ' + f.ateKm + ' km' : f.ateKm === Infinity ? 'acima de ' + fs[i - 1].ateKm + ' km' : 'até ' + f.ateKm + ' km'}: ${brl(f.valor)}`).join(' · ');

  // bloco com o resultado da cotação de frete
  function cotacaoHTML(c, extra = '') {
    if (!c) return '<span class="erro">Não entregamos neste CEP.</span>';
    if (c.tipo === 'propria') {
      return `<div class="frete-res">
        <div class="km"><strong>~${c.km} km</strong><span>${esc(c.regiao)} até a loja</span></div>
        <div><small>Entrega própria · ${esc(c.faixa)}</small><strong>${brl(c.valor)}</strong><span>${esc(c.prazo)}</span></div>
        ${extra}
      </div>
      <small class="muted">${c.identificada ? 'Distância estimada pela região do endereço (ViaCEP).' : 'Região não identificada com precisão; distância média usada. Confirme com a loja se necessário.'}</small>`;
    }
    return `<div class="frete-res"><div><small>Transportadora · ${esc(c.regiao)}</small><strong>${brl(c.valor)}</strong><span>${esc(c.prazo)}</span></div>${extra}</div>
      <small class="muted">Fora da área de entrega própria (até ${APX.config.frete.raioMaxKm} km da loja). Valor estimado.</small>`;
  }

  return { brl, esc, CATS, faixasFrete, cotacaoHTML, PERFIS, data, preco, statusPill, toast, adicionarAoCarrinho, icone };
})();
