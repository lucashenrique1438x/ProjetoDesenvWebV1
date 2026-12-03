/* Tela: página do produto (#produto-SKU) e card de produto usado nas listagens */
APX.views.produto = {
  titulo: sku => {
    const p = APX.catalogo.obter(sku);
    return p ? `${p.nome} ${p.fabricante} — ${p.sku}` : 'Peça';
  },
  render(el, sku) {
    const { esc, CATS, preco, brl, icone } = APX.ui;
    const p = APX.catalogo.produto(sku);
    if (!p) {
      el.innerHTML = `<section class="pagina"><h1>Peça não encontrada</h1><p class="lead">O código ${esc(sku)} não está no catálogo.</p><a class="btn btn-red" href="#busca">Buscar peças</a></section>`;
      return;
    }
    const item = APX.catalogo.obter(sku);
    const v = APX.veiculoConsultado || APX.store.veiculoAtivo();
    const compat = v ? APX.catalogo.avaliarSku(sku, v) : null;
    const disp = APX.store.disponivel(sku);
    const rel = APX.catalogo.relacionados(sku, v);
    const calc = APX.precos.calcular(item, APX.store.contextoPreco());

    el.innerHTML = `
      <section class="pagina">
        <nav class="migalhas" aria-label="Você está em">
          <a href="#">Início</a> › <a href="#busca">${esc(CATS[p.categoria] || 'Peças')}</a> › <span>${esc(p.nome)}</span>
        </nav>
        <div class="prod-detalhe">
          <div class="pd-galeria">
            <div class="pd-img" style="position:relative"><img src="${esc(p.imagem)}" alt="${esc(p.nome)} — ${esc(p.fabricante)}">${p.ilustrativo ? '<span class="tag-ilustrativo">Imagem ilustrativa</span>' : ''}</div>
          </div>
          <div class="pd-info">
            <span class="prod-cat">${esc(CATS[p.categoria] || '')}</span>
            <h1>${esc(p.nome)}</h1>
            ${p.ilustrativo ? '<p class="aviso-demo">Catálogo ilustrativo: imagem ilustrativa, preço e código fictícios. Confirme a aplicação e o valor com a loja antes de comprar.</p>' : ''}
            <p class="prod-meta">Marca: <b>${esc(p.fabricante)}</b> · Código: <code>${esc(p.sku)}</code>${p.oem ? ` · Ref. original: <code>${esc(p.oem)}</code>` : ''}</p>

            ${v ? (compat
                ? (compat.nivel === 'confirmada'
                    ? `<div class="compat-box ok">✓ Serve no seu <b>${esc(v.marca)} ${esc(v.modelo)} ${v.anoModelo || v.ano || ''}</b> <a href="#busca">trocar veículo</a></div>`
                    : `<div class="compat-box conferir">⚠ Aplicação encontrada para o seu ${esc(v.marca)} ${v.anoModelo || v.ano || ''}, mas confira: ${esc(compat.motivos.join('; '))}. <a href="#busca">trocar veículo</a></div>`)
                : `<div class="compat-box no">✕ Não há aplicação cadastrada para o seu <b>${esc(v.marca)} ${esc(v.modelo)} ${v.anoModelo || v.ano || ''}</b> <a href="#busca">trocar veículo</a></div>`)
              : `<div class="compat-box neutro">Quer saber se serve no seu carro? <a href="#busca">Escolha o modelo do seu carro</a></div>`}

            ${preco(item, { grande: true })}
            <p class="estoque ${disp <= 0 ? 'zero' : disp <= 4 ? 'low' : ''}">${disp > 0 ? `${disp} unidade(s) em estoque na Asa Norte` : 'Sem estoque no momento — consulte prazo pelo WhatsApp'}</p>

            <div class="pd-comprar">
              <div class="qtd" role="group" aria-label="Quantidade">
                <button type="button" id="qMenos" aria-label="Diminuir">−</button>
                <input id="qtd" type="number" min="1" max="${Math.max(disp, 1)}" value="1" aria-label="Quantidade">
                <button type="button" id="qMais" aria-label="Aumentar">+</button>
              </div>
              <button class="btn btn-red" id="btnAdd" ${disp ? '' : 'disabled'}>Adicionar ao carrinho</button>
            </div>
            <ul class="pd-vantagens">
              <li>Retirada grátis na loja da Asa Norte</li>
              <li>Entrega no DF e entorno com frete pelo CEP</li>
              <li>Compra segura: confira a aplicação antes de pagar</li>
            </ul>
          </div>
        </div>

        <div class="pd-aplic">
          <h2 class="h2-sm">Aplicações veiculares</h2>
          ${p.universal ? '<p class="muted">Uso universal: serve em qualquer veículo (confira a especificação no manual do carro).</p>' :
            p.aplicacoes.length ? `<div class="tabela-wrap"><table class="tabela aplic-tabela">
              <thead><tr><th>Marca</th><th>Modelo</th><th>Versão</th><th>Anos</th><th>Motor</th><th>Ref. original</th><th>Observação</th></tr></thead>
              <tbody>${p.aplicacoes.map(a => `<tr>
                <td>${esc(a.marca)}</td><td><b>${esc(a.modelo[0] + a.modelo.slice(1).toLowerCase())}</b></td><td>${esc(a.versao || 'Todas')}</td>
                <td>${a.de}–${a.ate}</td><td>${esc((Array.isArray(a.motor) ? a.motor.join(' / ') : a.motor) || 'Todos')}</td><td>${esc(a.oem || '—')}</td>
                <td>${a.confirmada === false ? `<span class="pill amber">Conferir</span> ` : ''}${esc(a.observacao || '')}</td></tr>`).join('')}</tbody>
            </table></div>
            <p class="muted mini">Aplicações cadastradas pela loja a partir do catálogo técnico do fabricante. Itens marcados “Conferir” precisam de confirmação antes da compra.</p>`
            : '<p class="muted">Ainda não há aplicação cadastrada para esta peça. Ela não aparece na busca por veículo — confirme com a loja se serve no seu veículo.</p>'}
        </div>

        ${rel.length ? `<div class="pd-rel">
          <h2 class="h2-sm">Produtos relacionados</h2>
          <div class="grid-prod">${rel.map(r => APX.views.produto.card(r, v)).join('')}</div>
        </div>` : ''}
      </section>`;

    const q = el.querySelector('#qtd');
    const clamp = n => Math.max(1, Math.min(disp || 99, n || 1));
    el.querySelector('#qMenos').onclick = () => { q.value = clamp(+q.value - 1); };
    el.querySelector('#qMais').onclick = () => { q.value = clamp(+q.value + 1); };
    q.onchange = () => { q.value = clamp(+q.value); };
    el.querySelector('#btnAdd').onclick = () => APX.ui.adicionarAoCarrinho(sku, clamp(+q.value));
  },

  // card de produto reutilizado na busca, vitrines e relacionados
  card(p, veiculo) {
    const { esc, CATS, preco, icone } = APX.ui;
    const disp = APX.store.disponivel(p.sku);
    const c = p.compat !== undefined && p.compat !== null ? p.compat : (veiculo ? APX.catalogo.avaliarSku(p.sku, veiculo) : null);
    let compat = '';
    if (c) {
      compat = c.nivel === 'confirmada'
        ? `<div class="compat">✓ ${esc(p.compatibilidade || `Serve no seu ${veiculo.marca} ${veiculo.anoModelo || veiculo.ano || ''}`)}</div>`
        : `<div class="compat conferir">⚠ Confira a compatibilidade: ${esc(c.motivos.join('; '))}</div>`;
    }
    const pos = [p.posicao && (p.posicao === 'dianteira' ? 'Dianteira' : 'Traseira'), p.lado && (p.lado === 'direito' ? 'Lado direito' : 'Lado esquerdo')].filter(Boolean).join(' · ');
    const estoque = disp <= 0 ? ['zero', 'Sem estoque'] : disp <= 4 ? ['low', `Últimas ${disp} un.`] : ['ok', `${disp} un. em estoque`];
    const item = APX.catalogo.obter(p.sku) || p;
    return `
      <article class="prod">
        <a class="prod-link" href="#produto-${esc(p.sku)}" aria-label="Ver detalhes: ${esc(p.nome)}">
          <div class="prod-img"><img src="${esc(p.imagem)}" alt="${esc(p.nome)}" loading="lazy">${p.ilustrativo ? '<span class="tag-ilustrativo">Imagem e preço ilustrativos</span>' : ''}</div>
          <span class="prod-cat">${esc(CATS[p.categoria] || '')}${pos ? ' · ' + pos : ''}</span>
          <h4>${esc(p.nome)}</h4>
        </a>
        <div class="prod-dados">
          <span>${esc(p.fabricante)} · <b>${esc(p.sku)}</b>${p.oem ? ` · OEM ${esc(p.oem)}` : ''}</span>
        </div>
        ${p.aplicacoesResumo ? `<div class="prod-aplic" title="${esc(p.aplicacoesResumo)}">Aplicação: ${esc(p.aplicacoesResumo)}</div>` : ''}
        ${compat}
        <div class="prod-foot">
          <div>${preco(item)}
            <div class="prod-estoque ${estoque[0]}">${estoque[1]}</div></div>
        </div>
        <div class="prod-botoes">
          <button class="btn btn-red btn-sm btn-add" data-add="${esc(p.sku)}" ${disp ? '' : 'disabled'} aria-label="Adicionar ${esc(p.nome)} ao carrinho">${icone('carrinho')} Adicionar</button>
        </div>
      </article>`;
  }
};
