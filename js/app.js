/* =========================================================
   app.js — busca de peças na página inicial (modelo do veículo),
   garagem de veículos e consulta rápida de CEP.
   Só conversa com os serviços; não sabe de onde os dados vêm.
   ========================================================= */
(() => {
  const $ = id => document.getElementById(id);
  const { esc } = APX.ui;

  const el = {
    marca: $('marca'), modelo: $('modelo'), ano: $('ano'), form: $('finder'),

    status: $('apiStatus'), msg: $('finderMsg'), veiculo: $('veiculoInfo'), garagem: $('garagemChips'),
    tabs: $('catTabs'), grid: $('resultados'), texto: $('buscaTexto'),
    cepForm: $('cepForm'), cep: $('cep'), cepOut: $('cepOut')
  };

  let produtos = [];          // resultado atual
  let filtroCat = '';         // categoria ativa
  let veiculoAtual = null;    // veículo da busca atual
  let termoAtual = '';

  /* ---------- helpers de select ---------- */
  function preencher(select, itens, placeholder) {
    select.innerHTML = `<option value="">${placeholder}</option>` +
      itens.map(i => `<option value="${esc(i.codigo)}">${esc(i.nome)}</option>`).join('');
    select.disabled = !itens.length;
  }
  function carregando(select, texto = 'Carregando…') {
    select.innerHTML = `<option value="">${texto}</option>`;
    select.disabled = true;
  }
  const textoSel = s => s.options[s.selectedIndex]?.text || '';

  function mostrarStatus() {
    const m = APX.fipe.modo;
    el.status.className = 'api-status ' + (m === 'offline' ? 'off' : 'ok');
    el.status.innerHTML = m === 'local'
      ? `<i></i> Veículos: Tabela FIPE <b>baixada</b> (${new Date(APX.fipe.geradoEm()).toLocaleDateString('pt-BR')})`
      : m === 'api' ? '<i></i> Veículos: API FIPE <b>online</b>' : '<i></i> API FIPE indisponível — usando lista local de veículos';
  }

  /* ---------- FIPE: marca → modelo → ano ---------- */
  async function iniciarFipe() {
    carregando(el.marca); carregando(el.modelo, 'Escolha a marca'); carregando(el.ano, 'Escolha o modelo');
    const marcas = await APX.fipe.marcas();
    const top = ['Chevrolet', 'VolksWagen', 'Fiat', 'Hyundai', 'Toyota', 'Honda', 'Renault', 'Ford', 'Jeep', 'Nissan'];
    marcas.sort((a, b) => {
      const ia = top.findIndex(t => a.nome.toLowerCase().includes(t.toLowerCase()));
      const ib = top.findIndex(t => b.nome.toLowerCase().includes(t.toLowerCase()));
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.nome.localeCompare(b.nome);
    });
    preencher(el.marca, marcas, 'Selecione a marca');
    mostrarStatus();
  }

  el.marca.addEventListener('change', async () => {
    carregando(el.ano, 'Escolha o modelo');
    if (!el.marca.value) return carregando(el.modelo, 'Escolha a marca');
    carregando(el.modelo);
    try {
      preencher(el.modelo, await APX.fipe.modelos(el.marca.value), 'Selecione o modelo');
    } catch {
      carregando(el.modelo, 'Erro ao carregar modelos');
      aviso('Não foi possível carregar os modelos agora (o limite diário da API FIPE pode ter sido atingido). Tente a busca por nome ou código da peça.', true);
    }
  });

  el.modelo.addEventListener('change', async () => {
    if (!el.modelo.value) return carregando(el.ano, 'Escolha o modelo');
    carregando(el.ano);
    try { preencher(el.ano, await APX.fipe.anos(el.marca.value, el.modelo.value), 'Selecione o ano'); }
    catch { carregando(el.ano, 'Erro ao carregar anos'); }
  });

  el.form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!el.marca.value || !el.modelo.value || !el.ano.value) return aviso('Escolha marca, modelo e ano.', true);
    elFicha.hidden = true;
    const v = APX.fipe.normalizarVeiculo(textoSel(el.marca), textoSel(el.modelo), textoSel(el.ano));
    v.anoModelo = v.ano;
    await buscarVeiculo(v, { rolar: true });
    APX.fipe.detalhe(el.marca.value, el.modelo.value, el.ano.value).then(d => d && renderVeiculo(v, d));
  });

  /* ---------- ficha do veículo: corrigir dados (motor, versão...) → peças ---------- */
  const elFicha = $('fichaVeiculo');
  let fichaAtual = null; // veículo identificado aguardando confirmação

  const MOTORES = ['1.0', '1.2', '1.3', '1.4', '1.5', '1.6', '1.8', '2.0', '2.4', '2.5', '2.8', '3.0'];
  const COMBUSTIVEIS = ['Flex', 'Gasolina', 'Etanol', 'Diesel', 'GNV', 'Híbrido', 'Elétrico'];
  const MARCAS = ['Chevrolet', 'Volkswagen', 'Fiat', 'Ford', 'Honda', 'Hyundai', 'Toyota', 'Renault', 'Jeep', 'Nissan', 'Peugeot', 'Citroën', 'Mitsubishi', 'Kia', 'Caoa Chery', 'BYD'];

  function linhaFicha(rotulo, valor) {
    return `<div><dt>${rotulo}</dt><dd>${valor ? esc(valor) : '<span class="muted">não informado</span>'}</dd></div>`;
  }

  function mostrarFicha(v, { editando = false, titulo } = {}) {
    fichaAtual = v;
    elFicha.hidden = false;
    const anos = v.anoFabricacao && v.anoModelo && v.anoFabricacao !== v.anoModelo ? `${v.anoFabricacao}/${v.anoModelo}` : (v.anoModelo || v.anoFabricacao || v.ano || '');
    if (!editando) {
      const extras = [v.cor && `Cor: ${v.cor}`, (v.municipio || v.uf) && `Emplacado em ${[v.municipio, v.uf].filter(Boolean).join(' - ')}`, v.situacao && `Situação: ${v.situacao}`].filter(Boolean);
      elFicha.innerHTML = `
        <div class="ficha-topo">
          <div><small>${esc(titulo || 'Veículo encontrado')}${v.placa ? ' · placa ' + esc(v.placa) : ''}</small>
          <h3>${esc(v.marca)} ${esc(v.modelo)}</h3></div>
          ${v.fonte ? `<span class="pill">${esc(v.fonte === 'consulta real' ? 'Consulta veicular' : v.fonte === 'minhas placas' ? 'Identificado por você' : v.fonte === 'manual' ? 'Informado por você' : 'Demonstração')}</span>` : ''}
        </div>
        <dl class="ficha-dados">
          ${linhaFicha('Marca', v.marca)}${linhaFicha('Modelo', v.modelo)}${linhaFicha('Ano (fabricação/modelo)', String(anos))}
          ${linhaFicha('Versão', v.versao)}${linhaFicha('Motor', v.motor)}${linhaFicha('Combustível', v.combustivel)}
        </dl>
        ${extras.length ? `<p class="ficha-extra">${extras.map(esc).join(' · ')}</p>` : ''}
        ${!v.motor || !v.versao ? '<p class="ficha-aviso">Dica: informe motor e versão (em "Corrigir dados") para a lista de peças ficar mais precisa.</p>' : ''}
        <div class="ficha-acoes">
          <button type="button" class="btn btn-red" id="btnConfirmarVeiculo">Confirmar e ver peças</button>
          <button type="button" class="btn btn-ghost" id="btnCorrigirVeiculo">Corrigir dados</button>
        </div>`;
      $('btnConfirmarVeiculo').onclick = () => confirmarVeiculo(v);
      $('btnCorrigirVeiculo').onclick = () => mostrarFicha(v, { editando: true, titulo });
      return;
    }
    // modo edição: o cliente corrige ou completa os dados
    elFicha.innerHTML = `
      <form id="fFicha" class="ficha-form" novalidate>
        <div class="ficha-topo"><div><small>${v.placa ? 'Placa ' + esc(v.placa) + ' · ' : ''}confira e corrija os dados</small><h3>Dados do veículo</h3></div></div>
        <div class="campos ficha-campos">
          <label>Marca<input name="marca" list="listaMarcas" required value="${esc(v.marca || '')}"></label>
          <label class="span2">Modelo<input name="modelo" list="listaModelos" required placeholder="Ex.: Gol, Onix, HB20" value="${esc(v.modelo || '')}"></label>
          <label>Versão<input name="versao" placeholder="Ex.: LT, Comfort" value="${esc(v.versao || '')}"></label>
          <label>Ano fabricação<input name="anoFabricacao" type="number" min="1950" max="2030" value="${esc(v.anoFabricacao || '')}"></label>
          <label>Ano modelo<input name="anoModelo" type="number" min="1950" max="2030" required value="${esc(v.anoModelo || v.ano || '')}"></label>
          <label>Motor<select name="motor"><option value="">Não sei</option>${MOTORES.map(m => `<option ${m === v.motor ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
          <label>Combustível<select name="combustivel"><option value="">Não sei</option>${COMBUSTIVEIS.map(c => `<option ${c === v.combustivel ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        </div>
        <datalist id="listaMarcas">${MARCAS.map(m => `<option value="${m}">`).join('')}</datalist>
        <datalist id="listaModelos"></datalist>
        <p class="form-erro" id="fichaErro" role="alert"></p>
        <div class="ficha-acoes">
          <button class="btn btn-red">Salvar e ver peças</button>
          ${v.marca ? '<button type="button" class="btn btn-ghost" id="btnCancelarFicha">Cancelar</button>' : ''}
        </div>
      </form>`;
    const f = $('fFicha');
    ligarListasFipe(f);
    const cancelar = $('btnCancelarFicha');
    if (cancelar) cancelar.onclick = () => mostrarFicha(v, { titulo });
    f.querySelector(v.marca ? '[name=versao]' : '[name=marca]').focus();
    f.onsubmit = ev => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      const anoModelo = Number(d.anoModelo), anoFab = Number(d.anoFabricacao) || anoModelo;
      if (!d.marca.trim() || !d.modelo.trim() || !(anoModelo >= 1950 && anoModelo <= 2030)) {
        $('fichaErro').textContent = 'Informe pelo menos marca, modelo e ano modelo.'; return;
      }
      const marca = APX.placa.marcaLegivel(d.marca.trim()) || d.marca.trim();
      const novo = {
        ...v, marca, modelo: d.modelo.trim(), versao: d.versao.trim() || null,
        anoFabricacao: anoFab, anoModelo, ano: anoModelo, motor: d.motor || (d.modelo.match(/(\d\.\d)/) || [])[1] || null,
        combustivel: d.combustivel || null, fonte: v.fonte === 'consulta real' || v.fonte === 'demonstração' ? v.fonte : 'manual', corrigido: true
      };
      confirmarVeiculo(novo);
    };
  }

  /* listas de marca e modelo da Tabela FIPE no formulário de correção (continua aceitando texto livre) */
  let marcasFipe = null;
  async function ligarListasFipe(f) {
    try { marcasFipe = marcasFipe || await APX.fipe.marcas(); } catch { return; }
    const dlMarcas = $('listaMarcas'), dlModelos = $('listaModelos');
    if (!dlMarcas || !marcasFipe.length) return;
    dlMarcas.innerHTML = marcasFipe.map(m => `<option value="${esc(APX.placa.marcaLegivel(m.nome.replace(/^(GM|VW)\s*-\s*/i, '')) || m.nome)}">`).join('');
    const chave = s => APX.placa.marcaLegivel(String(s).replace(/^(GM|VW)\s*-\s*/i, '')).toLowerCase();
    const carregarModelos = async () => {
      const m = marcasFipe.find(x => chave(x.nome) === chave(f.marca.value));
      if (!m) { dlModelos.innerHTML = ''; return; }
      try { dlModelos.innerHTML = (await APX.fipe.modelos(m.codigo)).map(md => `<option value="${esc(md.nome)}">`).join(''); }
      catch { dlModelos.innerHTML = ''; }
    };
    f.marca.addEventListener('change', carregarModelos);
    if (f.marca.value) carregarModelos();
  }

  async function confirmarVeiculo(v) {
    if (v.placa) APX.store.salvarPlaca(v.placa, v);  // lembra a placa (e a correção) neste navegador
    elFicha.hidden = true;
    fichaAtual = null;
    await buscarVeiculo(v, { rolar: true });
  }

  $('btnEscolherCarro').addEventListener('click', () => setTimeout(() => el.marca.focus({ preventScroll: true }), 400));

  async function buscarVeiculo(v, { rolar = false } = {}) {
    veiculoAtual = v;
    filtroCat = '';
    APX.veiculoConsultado = v;   // as outras telas (detalhe, carrinho) usam o veículo consultado
    zerarFiltros();
    termoAtual = '';
    el.texto.value = '';
    aviso('Buscando peças compatíveis…');
    produtos = await APX.catalogo.buscarPorVeiculo(v);
    aviso('');
    renderVeiculo(v);
    render();
    carregarExterno({ veiculo: v });
    if (rolar) $('resultadosTopo').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- busca por texto (nome, código, modelo) ---------- */
  let debounce;
  el.texto.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(async () => {
      const termo = el.texto.value.trim();
      if (termo.length < 2) {
        termoAtual = '';
        const ativo = APX.store.veiculoAtivo();
        if (ativo) return buscarVeiculo(ativo);
        produtos = []; return render();
      }
      termoAtual = termo;
      filtroCat = '';
      veiculoAtual = null;
      el.veiculo.hidden = true;
      produtos = await APX.catalogo.buscarPorTexto(termo);
      render();
      carregarExterno({ texto: termo, veiculo: APX.store.veiculoAtivo() });
    }, 450);
  });

  /* ---------- atalhos usados pelo cabeçalho e pelos cards de categoria ---------- */
  APX.verCategoria = async cat => {
    if (location.hash && location.hash !== '#busca') location.hash = 'busca';
    veiculoAtual = null; termoAtual = ''; el.texto.value = ''; el.veiculo.hidden = true;
    zerarFiltros();
    produtos = await APX.catalogo.listar();
    filtroCat = cat || '';
    render();
    setTimeout(() => $('resultadosTopo').scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };
  APX.buscarTexto = termo => {
    if (location.hash && location.hash !== '#busca') location.hash = 'busca';
    el.texto.value = termo;
    el.texto.dispatchEvent(new Event('input'));
    setTimeout(() => $('resultadosTopo').scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  /* ---------- abas de categoria ---------- */
  el.tabs.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    filtroCat = b.dataset.cat;
    render();
  });

  /* ---------- garagem ---------- */
  function renderGaragem() {
    const s = APX.store.get();
    if (!s.garagem.length) { el.garagem.hidden = true; return; }
    el.garagem.hidden = false;
    el.garagem.innerHTML = `<span class="muted">Minha garagem:</span>` + s.garagem.map(g =>
      `<button type="button" class="chip ${g.id === s.veiculoAtivo ? 'on' : ''}" data-gid="${esc(g.id)}">${esc(g.marca)} ${esc(g.modelo.split(' ')[0])} ${g.ano}</button>`).join('') +
      `<a href="#conta" class="chip-link">gerenciar</a>`;
  }
  el.garagem.addEventListener('click', e => {
    const b = e.target.closest('[data-gid]'); if (!b) return;
    APX.store.ativarVeiculo(b.dataset.gid);
    buscarVeiculo(APX.store.veiculoAtivo(), { rolar: true });
  });

  /* ---------- renderização ---------- */
  function renderVeiculo(v, fipe) {
    const salvo = APX.store.get().garagem.some(g => g.id === `${v.marca}|${v.modelo}|${v.ano}`.toLowerCase());
    const anos = v.anoFabricacao && v.anoModelo && v.anoFabricacao !== v.anoModelo ? `${v.anoFabricacao}/${v.anoModelo}` : (v.anoModelo || v.ano || '');
    const det = [anos, v.versao && 'versão ' + v.versao, v.motor && 'motor ' + v.motor, v.combustivel].filter(Boolean).map(esc).join(' · ');
    el.veiculo.hidden = false;
    el.veiculo.innerHTML = `
      <div><small>Peças para o seu veículo${v.placa ? ' · placa ' + esc(v.placa) : ''}</small><strong>${esc(v.marca)} · ${esc(v.modelo)}</strong>
      <span>${det}</span>
      <div class="veiculo-acoes">
        ${salvo ? '<span class="salvo">✓ Na sua garagem</span>' : '<button type="button" class="btn btn-ghost btn-sm" id="btnSalvarVeiculo">+ Salvar na minha garagem</button>'}
        <button type="button" class="btn btn-ghost btn-sm" id="btnEditarVeiculo">Corrigir dados do veículo</button>
      </div></div>
      ${fipe ? `<div class="fipe"><small>Valor FIPE (${esc(fipe.referencia)})</small><strong>${esc(fipe.preco)}</strong><span>Código FIPE ${esc(fipe.codigoFipe)}</span></div>` : ''}`;
    const b = $('btnSalvarVeiculo');
    if (b) b.onclick = () => {
      const { familia, fonte, corrigido, ...dados } = v;
      APX.store.salvarVeiculo(dados);
      APX.ui.toast('Veículo salvo na garagem. O site vai avisar quais peças servem nele.');
      renderVeiculo(v, fipe);
    };
    $('btnEditarVeiculo').onclick = () => {
      mostrarFicha({ ...v }, { editando: true });
      elFicha.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
  }

  /* ---------- filtros da listagem ---------- */
  const elFiltros = $('filtros');
  const filtros = { fabricante: '', preco: '', estoque: false, posicao: '', lado: '' };
  const FAIXAS_PRECO = [['ate50', 'Até R$ 50', 0, 50], ['50a150', 'R$ 50 a R$ 150', 50, 150], ['150a300', 'R$ 150 a R$ 300', 150, 300], ['acima300', 'Acima de R$ 300', 300, Infinity]];
  const precoFinal = p => APX.precos.calcular(APX.catalogo.obter(p.sku) || p, APX.store.contextoPreco()).final;

  function aplicarFiltros(lista) {
    const faixa = FAIXAS_PRECO.find(f => f[0] === filtros.preco);
    return lista.filter(p =>
      (!filtroCat || p.categoria === filtroCat) &&
      (!filtros.fabricante || p.fabricante === filtros.fabricante) &&
      (!faixa || (precoFinal(p) >= faixa[2] && precoFinal(p) < faixa[3])) &&
      (!filtros.estoque || APX.store.disponivel(p.sku) > 0) &&
      (!filtros.posicao || p.posicao === filtros.posicao) &&
      (!filtros.lado || !p.lado || p.lado === filtros.lado));
  }

  function renderFiltros() {
    if (!produtos.length) { elFiltros.hidden = true; return; }
    elFiltros.hidden = false;
    const fabs = [...new Set(produtos.map(p => p.fabricante))].sort();
    const temPos = produtos.some(p => p.posicao), temLado = produtos.some(p => p.lado);
    const ativos = Object.values(filtros).filter(Boolean).length;
    elFiltros.innerHTML = `
      <label>Fabricante<select data-f="fabricante"><option value="">Todos</option>${fabs.map(f => `<option ${f === filtros.fabricante ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select></label>
      <label>Preço<select data-f="preco"><option value="">Qualquer</option>${FAIXAS_PRECO.map(f => `<option value="${f[0]}" ${f[0] === filtros.preco ? 'selected' : ''}>${f[1]}</option>`).join('')}</select></label>
      ${temPos ? `<label>Posição<select data-f="posicao"><option value="">Todas</option><option value="dianteira" ${filtros.posicao === 'dianteira' ? 'selected' : ''}>Dianteira</option><option value="traseira" ${filtros.posicao === 'traseira' ? 'selected' : ''}>Traseira</option></select></label>` : ''}
      ${temLado ? `<label>Lado<select data-f="lado"><option value="">Ambos</option><option value="direito" ${filtros.lado === 'direito' ? 'selected' : ''}>Direito</option><option value="esquerdo" ${filtros.lado === 'esquerdo' ? 'selected' : ''}>Esquerdo</option></select></label>` : ''}
      <label class="check"><input type="checkbox" data-f="estoque" ${filtros.estoque ? 'checked' : ''}> Só com estoque</label>
      ${ativos ? '<button type="button" class="link-btn" id="limparFiltros">Limpar filtros</button>' : ''}`;
  }
  elFiltros.addEventListener('change', e => {
    const k = e.target.dataset.f; if (!k) return;
    filtros[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    render();
  });
  elFiltros.addEventListener('click', e => {
    if (e.target.id !== 'limparFiltros') return;
    Object.assign(filtros, { fabricante: '', preco: '', estoque: false, posicao: '', lado: '' });
    render();
  });
  function zerarFiltros() { Object.assign(filtros, { fabricante: '', preco: '', estoque: false, posicao: '', lado: '' }); }

  function render() {
    const lista = aplicarFiltros(produtos);
    // abas: só os departamentos presentes no resultado
    const ordem = Object.keys(APX.ui.CATS);
    const cats = [...new Set(produtos.map(p => p.categoria))].sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b));
    if (filtroCat && !cats.includes(filtroCat)) filtroCat = '';
    el.tabs.innerHTML = [['', 'Todas', produtos.length], ...cats.map(c => [c, APX.ui.CATS[c] || c, produtos.filter(p => p.categoria === c).length])]
      .map(([c, nome, n]) => `<button type="button" data-cat="${c}" class="${c === filtroCat ? 'on' : ''}" aria-pressed="${c === filtroCat}">${esc(nome)} <em>${produtos.length ? n : ''}</em></button>`).join('');
    renderFiltros();
    renderExterno();
    if (!produtos.length) {
      el.grid.innerHTML = veiculoAtual
        ? `<p class="vazio"><b>Não encontramos peças cadastradas para este veículo.</b><br>Confira os dados do veículo ou fale com a loja pelo WhatsApp que a gente consulta para você.</p>`
        : termoAtual
          ? `<p class="vazio">Nenhuma peça encontrada para “${esc(termoAtual)}”.</p>`
          : `<p class="vazio">Escolha o modelo do carro ou digite o nome/código de uma peça.</p>`;
      return;
    }
    const ref = veiculoAtual || APX.store.veiculoAtivo();
    const reais = lista.filter(p => !p.universal && !p.ilustrativo), ilustrativas = lista.filter(p => p.ilustrativo);
    const especificas = reais, universais = lista.filter(p => p.universal);
    const totalEsp = produtos.filter(p => !p.universal && !p.ilustrativo).length;
    let html = '';
    if (veiculoAtual && totalEsp === 0 && ilustrativas.length) {
      html += `<p class="contagem">Ainda não há peças da loja cadastradas para este veículo.</p>`;
    } else if (veiculoAtual && totalEsp === 0) {
      html += `<p class="vazio"><b>Não encontramos peças cadastradas para este veículo.</b><br>Confira os dados do veículo ou fale com a loja pelo WhatsApp que a gente consulta para você.</p>`;
    } else if (especificas.length) {
      html += `<p class="contagem">${especificas.length} ${especificas.length === 1 ? 'peça' : 'peças'}${veiculoAtual ? ' com aplicação para este veículo' : ''}${especificas.length < (veiculoAtual ? totalEsp : produtos.length) ? ` (de ${veiculoAtual ? totalEsp : produtos.length})` : ''}</p>`
            + especificas.map(p => APX.views.produto.card(p, ref)).join('');
    } else if (!universais.length && !ilustrativas.length) {
      html += '<p class="vazio">Nenhuma peça com esses filtros. <button type="button" class="link-btn" onclick="document.getElementById(\'limparFiltros\')?.click()">Limpar filtros</button></p>';
    }
    if (ilustrativas.length) {
      html += `<div class="aviso-ilustrativo contagem divisor"><b>Linha completa para este veículo — ${ilustrativas.length} peças</b>
        <span>Catálogo ilustrativo: imagem ilustrativa, preço e código fictícios. Confirme a aplicação com a loja antes de comprar.</span></div>`
            + ilustrativas.map(p => APX.views.produto.card(p, ref)).join('');
    }
    if (universais.length) {
      html += `<p class="contagem divisor">${veiculoAtual ? 'Também pode interessar — itens de uso universal (confira a especificação no manual do veículo)' : 'Itens de uso universal'}</p>`
            + universais.map(p => APX.views.produto.card(p, ref)).join('');
    }
    el.grid.innerHTML = html;
  }

  /* ---------- catálogo externo (Mercado Livre) ---------- */
  const elExt = $('externos');
  let externo = { status: null, itens: [] };
  let reqExt = 0;
  async function carregarExterno(params) {
    const id = ++reqExt;
    externo = { status: 'carregando', itens: [] };
    renderExterno();
    let r;
    try { r = await APX.catalogo.buscarExterno(params); } catch (e) { r = { status: 'erro', erro: e.message, itens: [] }; }
    if (id !== reqExt) return; // chegou uma busca mais nova
    externo = r;
    renderExterno();
  }

  function cardExterno(i) {
    const v = veiculoAtual || APX.store.veiculoAtivo();
    const msg = encodeURIComponent(`Olá! Vocês têm esta peça? "${i.titulo}"${i.codigo ? ' (cód. ' + i.codigo + ')' : ''}${v ? ` — para ${v.marca} ${v.modelo} ${v.ano}` : ''}. Vi como referência: ${i.link}`);
    return `<article class="prod ext">
      <a class="prod-link" href="${esc(i.link)}" target="_blank" rel="noopener">
        <div class="prod-img">${i.imagem ? `<img src="${esc(i.imagem)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</div>
        <span class="prod-cat">${i.categoria ? APX.ui.CATS[i.categoria] : 'Mercado Livre'}${i.condicao ? ' · ' + esc(i.condicao) : ''}</span>
        <h4>${esc(i.titulo)}</h4>
      </a>
      <div class="prod-meta">${esc(i.marca || '')}${i.codigo ? ` · <code>${esc(i.codigo)}</code>` : ''}</div>
      <div class="prod-foot">
        <div><small>Preço de referência</small><div class="preco"><strong>${APX.ui.brl(i.preco)}</strong></div></div>
        <a class="btn btn-red btn-sm" target="_blank" rel="noopener" href="https://wa.me/${APX.config.loja.whatsapp}?text=${msg}">Pedir na loja</a>
      </div>
    </article>`;
  }

  function renderExterno() {
    const st = externo.status;
    elExt.hidden = !st || !(veiculoAtual || termoAtual || produtos.length);
    const titulo = '<div class="ext-head"><h3>Mais peças encontradas</h3><span>Catálogo Mercado Livre · consulte disponibilidade e preço com a loja</span></div>';
    if (st === 'sem_servidor') {
      elExt.innerHTML = titulo + '<p class="vazio">O catálogo completo (Mercado Livre) funciona com o servidor do projeto: rode <code>npm start</code> e abra <code>http://localhost:3000</code>.</p>';
      return;
    }
    if (st === 'carregando') { elExt.innerHTML = titulo + '<p class="vazio">Consultando o catálogo do Mercado Livre…</p>'; return; }
    if (st === 'nao_configurado') { elExt.innerHTML = titulo + '<p class="vazio">Catálogo do Mercado Livre ainda não configurado no servidor (preencha ML_CLIENT_ID, ML_CLIENT_SECRET e ML_REDIRECT_URI no <code>.env</code>).</p>'; return; }
    if (st === 'desconectado') { elExt.innerHTML = titulo + '<p class="vazio">Falta conectar a conta: abra <a href="/admin/mercadolivre" target="_blank">/admin/mercadolivre</a> no computador do servidor.</p>'; return; }
    if (st === 'erro') { elExt.innerHTML = titulo + `<p class="vazio erro">Não foi possível consultar o Mercado Livre agora: ${esc(externo.erro || 'erro desconhecido')}.</p>`; return; }
    if (st === 'ok') {
      const lista = externo.itens.filter(i => !filtroCat || !i.categoria || i.categoria === filtroCat);
      elExt.innerHTML = titulo + (lista.length ? `<div class="grid-prod">${lista.map(cardExterno).join('')}</div>` : '<p class="vazio">Nenhuma peça encontrada no Mercado Livre para essa busca.</p>');
    }
  }

  function aviso(texto, erro = false) {
    el.msg.textContent = texto;
    el.msg.classList.toggle('erro', erro);
  }

  /* ---------- CEP rápido → endereço → estimativa ---------- */
  el.cep.addEventListener('input', () => {
    const d = el.cep.value.replace(/\D/g, '').slice(0, 8);
    el.cep.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
  });
  el.cepForm.addEventListener('submit', async e => {
    e.preventDefault();
    el.cepOut.innerHTML = '<span class="muted">Consultando CEP…</span>';
    try {
      const end = await APX.cep.buscar(el.cep.value);
      el.cepOut.innerHTML = `<div class="end">${esc([end.logradouro, end.bairro].filter(Boolean).join(', ') || (end.offline ? 'Endereço não consultado (serviços de CEP fora do ar)' : ''))}<br><b>${esc(end.cidade)} - ${esc(end.uf)}</b>
        <small>via ${esc(end.fonte)}</small></div><span class="muted">Calculando o frete…</span>`;
      const c = await APX.frete.cotar(end);
      el.cepOut.innerHTML = `<div class="end">${esc([end.logradouro, end.bairro].filter(Boolean).join(', ') || (end.offline ? 'Endereço não consultado (serviços de CEP fora do ar)' : ''))}<br><b>${esc(end.cidade)} - ${esc(end.uf)}</b>
        <small>via ${esc(end.fonte)}</small></div>
        ${APX.ui.cotacaoHTML(c, '<div class="retira"><small>Retirada na loja</small><strong>Grátis</strong><span>SCLRN 706, Asa Norte</span></div>')}`;
    } catch (err) {
      el.cepOut.innerHTML = `<span class="erro">${esc(err.message)}</span>`;
    }
  });

  /* ---------- reage a mudanças de estado (promoção, perfil, garagem, estoque) ---------- */
  APX.store.assinar(() => { renderGaragem(); if (produtos.length) render(); });

  iniciarFipe();
  renderGaragem();
  // se já existe um veículo na garagem, mostra direto as peças dele
  const ativo = APX.store.veiculoAtivo();
  if (ativo) buscarVeiculo(ativo); else render();
})();
