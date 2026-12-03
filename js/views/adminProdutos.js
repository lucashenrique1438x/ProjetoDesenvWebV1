/* =========================================================
   Painel › Produtos — cadastro de peças e APLICAÇÕES VEICULARES.
   É daqui que sai a compatibilidade usada na busca por veículo:
   uma peça só aparece para um carro se tiver aplicação cadastrada.
   Os dados ficam no navegador (localStorage) — em produção,
   na tabela de produtos/aplicações do PostgreSQL.
   ========================================================= */
APX.views.adminProdutos = (() => {
  const { esc, CATS, brl } = APX.ui;
  const IMAGENS = ['disco', 'pastilhas', 'bieleta', 'filtro-oleo', 'filtro-ar', 'filtro-cabine', 'filtro-comb', 'valvula', 'oleo'];
  let editando = null;   // rascunho do produto em edição
  let importando = null; // estado do importador em lote (colar do portal de um fornecedor)
  let busca = '';

  const vazioAplic = () => ({ marca: '', modelo: '', versao: '', de: '', ate: '', motor: '', oem: '', observacao: '', confirmada: true });

  /* =========================================================
     Importação em lote — "colar da tela" de um catálogo que não
     tem exportação (ex.: portal fechado de um fornecedor como a
     Rede Âncora). Cola-se o texto copiado de uma tabela; o texto
     é dividido em colunas e o usuário diz o que cada coluna é.
     Aplicações veiculares NUNCA vêm desse processo — ficam em
     branco e são cadastradas peça por peça depois, porque
     compatibilidade exige revisão humana (ver regra do spec:
     nunca inventar aplicação).
     ========================================================= */
  const CAMPOS_IMPORT = { ignorar: 'Ignorar esta coluna', nome: 'Nome do produto', sku: 'Código/SKU', preco: 'Preço (R$)', estoque: 'Estoque', fabricante: 'Fabricante', oem: 'Código OEM' };
  const PALAVRAS_CABECALHO = {
    nome: ['nome', 'produto', 'descricao', 'descrição', 'item', 'peca', 'peça'],
    sku: ['sku', 'codigo', 'código', 'referencia', 'referência', 'cod', 'ref'],
    preco: ['preco', 'preço', 'valor', 'venda', 'vlr'],
    estoque: ['estoque', 'qtd', 'quantidade', 'saldo', 'disponivel', 'disponível'],
    fabricante: ['fabricante', 'marca', 'fornecedor'],
    oem: ['oem', 'original']
  };

  function dividirLinhas(texto) {
    const linhas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const testar = regex => linhas.filter(l => regex.test(l)).length / Math.max(1, linhas.length);
    let partir;
    if (testar(/\t/) > 0.6) partir = l => l.split('\t');
    else if (testar(/;/) > 0.6) partir = l => l.split(';');
    else if (testar(/ {2,}/) > 0.6) partir = l => l.split(/ {2,}/);
    else if (testar(/,/) > 0.6 && linhas.some(l => l.split(',').length > 2)) partir = l => l.split(',');
    else partir = l => [l];
    const tabela = linhas.map(l => partir(l).map(c => c.trim()));
    const nCols = Math.max(1, Math.round(tabela.reduce((s, l) => s + l.length, 0) / tabela.length));
    return tabela.map(l => { const r = l.slice(0, nCols); while (r.length < nCols) r.push(''); return r; });
  }

  function pareceCabecalho(linha) {
    const achados = linha.map(c => {
      const t = c.toLowerCase();
      return Object.entries(PALAVRAS_CABECALHO).find(([, palavras]) => palavras.some(p => t.includes(p)))?.[0] || null;
    });
    return achados.filter(Boolean).length >= Math.min(2, linha.length);
  }

  function chutarColuna(cabecalhoTxt, amostras) {
    if (cabecalhoTxt) {
      const t = cabecalhoTxt.toLowerCase();
      const achado = Object.entries(PALAVRAS_CABECALHO).find(([, palavras]) => palavras.some(p => t.includes(p)));
      if (achado) return achado[0];
    }
    const vals = amostras.filter(Boolean);
    if (!vals.length) return 'ignorar';
    if (vals.every(v => /^r?\$?\s*\d[\d.,]*$/i.test(v) && /[.,]\d{2}$/.test(v))) return 'preco';
    if (vals.every(v => /^\d+$/.test(v)) && vals.every(v => Number(v) < 10000)) return 'estoque';
    if (vals.every(v => /^[A-Za-z0-9.\-/]{3,15}$/.test(v) && /\d/.test(v) && /[A-Za-z]/.test(v))) return 'sku';
    return 'nome';
  }

  function parsePreco(txt) {
    if (!txt) return null;
    let t = String(txt).replace(/[Rr]\$\s*/, '').trim();
    if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 1.234,56 (BR) → 1234.56
    else t = t.replace(/,/g, '');
    const n = parseFloat(t);
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
  }
  function parseEstoque(txt) {
    const n = parseInt(String(txt || '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? n : 0;
  }
  function sanitizarSku(txt, indiceLinha) {
    const limpo = String(txt || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (limpo.length >= 3 && !APX.catalogo.obter(limpo)) return { sku: limpo, novo: true };
    if (limpo.length >= 3 && APX.catalogo.obter(limpo)) return { sku: limpo, novo: false }; // atualiza produto existente
    return { sku: `IMP-${Date.now().toString().slice(-7)}-${indiceLinha}`, novo: true };
  }
  function heuristicaCategoria(nome) {
    const t = (nome || '').toLowerCase();
    if (/freio|pastilha|disco|lona|pinça|cilindro/.test(t)) return 'freios';
    if (/amortecedor|bieleta|batente|coxim|suspens|molas?/.test(t)) return 'suspensao';
    if (/motor|correia|vela|filtro|óleo|oleo|bomba|junta|radiador/.test(t)) return 'motor';
    return null;
  }

  // monta os rascunhos de produto a partir do texto colado + mapeamento de colunas escolhido
  function montarProdutosImportados({ tabela, temCabecalho, mapa, categoriaPadrao }) {
    const linhas = temCabecalho ? tabela.slice(1) : tabela;
    return linhas.map((linha, i) => {
      const porCampo = {};
      mapa.forEach((campo, col) => { if (campo !== 'ignorar') porCampo[campo] = linha[col]; });
      const nome = (porCampo.nome || '').trim();
      const preco = parsePreco(porCampo.preco);
      const erros = [];
      if (!nome) erros.push('sem nome');
      if (!preco) erros.push('sem preço válido');
      const { sku, novo } = sanitizarSku(porCampo.sku, i + 1);
      return {
        linha: i + 1, erros, sku, novo, nome,
        fabricante: (porCampo.fabricante || '').trim() || 'A definir',
        oem: (porCampo.oem || '').trim() || null,
        preco: preco || 0,
        estoque: parseEstoque(porCampo.estoque),
        categoria: heuristicaCategoria(nome) || categoriaPadrao
      };
    });
  }

  function origem(sku) {
    const s = APX.store.get();
    const ehBase = APX.dados.catalogo.some(i => i.sku === sku);
    if (!ehBase) return ['novo', 'Cadastrado no painel'];
    return s.produtos?.[sku] ? ['editado', 'Editado no painel'] : ['base', 'Catálogo de demonstração'];
  }

  /* ---------- lista ---------- */
  function lista() {
    const t = busca.toLowerCase();
    const itens = APX.catalogo.todos().filter(i => !t || `${i.nome} ${i.sku} ${i.fabricante} ${(i.aplicacoes || []).map(a => a.modelo).join(' ')}`.toLowerCase().includes(t));
    const removidos = (APX.store.get().produtosRemovidos || []).filter(sku => APX.dados.catalogo.some(i => i.sku === sku));
    return `
      <div class="admin-barra">
        <input id="buscaProd" class="busca-prod" type="search" placeholder="Buscar por nome, código, fabricante ou modelo" value="${esc(busca)}">
        <button class="btn btn-ghost btn-sm" id="importarProd">Importar da Rede Âncora (colar da tela)</button>
        <button class="btn btn-red btn-sm" id="novoProd">+ Novo produto</button>
      </div>
      <div class="tabela-wrap"><table class="tabela">
        <thead><tr><th></th><th>Produto</th><th>Categoria</th><th>Preço</th><th>Estoque</th><th>Aplicações</th><th>Origem</th><th></th></tr></thead>
        <tbody>${itens.map(i => {
          const [tipo, rot] = origem(i.sku);
          const nAp = i.universal ? 'Universal' : (i.aplicacoes || []).length;
          return `<tr>
            <td><img class="mini-thumb" src="${esc(i.img)}" alt=""></td>
            <td><b>${esc(i.nome)}</b><small>${esc(i.fabricante)} · ${esc(i.sku)}${i.oem ? ' · OEM ' + esc(i.oem) : ''}</small></td>
            <td>${CATS[i.categoria] || esc(i.categoria)}</td><td>${brl(i.preco)}</td><td>${i.estoque}</td>
            <td>${nAp === 0 ? '<span class="pill red">nenhuma</span>' : nAp}</td>
            <td><span class="pill ${tipo === 'base' ? '' : tipo === 'novo' ? 'green' : 'blue'}">${rot}</span></td>
            <td class="acoes-status">
              <button class="btn btn-ghost btn-sm" data-editar="${esc(i.sku)}">Editar</button>
              ${tipo === 'editado' ? `<button class="btn btn-ghost btn-sm" data-restaurar="${esc(i.sku)}">Desfazer edição</button>` : ''}
              <button class="il-remover" data-remover-prod="${esc(i.sku)}" aria-label="Remover ${esc(i.nome)}">✕</button>
            </td></tr>`;
        }).join('') || '<tr><td colspan="8" class="muted">Nenhum produto encontrado.</td></tr>'}</tbody>
      </table></div>
      ${removidos.length ? `<p class="muted mini">Removidos do catálogo de demonstração: ${removidos.map(s => `<button class="link-btn" data-restaurar="${esc(s)}">${esc(s)}</button>`).join(', ')} (clique para restaurar)</p>` : ''}
      <p class="muted mini">Peças sem aplicação cadastrada não aparecem na busca por veículo: o site não deduz compatibilidade.</p>`;
  }

  /* ---------- importar (colar da tela) ---------- */
  function telaImportar() {
    const topo = `<div class="conta-topo"><h3>Importar produtos — colar da tela</h3>
      <button type="button" class="btn btn-ghost btn-sm" id="voltarListaImp">← Voltar à lista</button></div>`;

    if (importando.etapa === 'colar') return `${topo}
      <p class="muted mini">No portal do fornecedor (ex.: Rede Âncora), selecione a tabela de produtos na tela, copie (Ctrl+C) e cole aqui. Também funciona colando de uma planilha.</p>
      <textarea id="textoColado" rows="12" class="ck-box" style="width:100%;font:13px monospace" placeholder="Cole aqui o texto copiado da tela do portal...">${esc(importando.texto || '')}</textarea>
      <p class="form-erro" id="impErro" role="alert"></p>
      <div class="ficha-acoes"><button type="button" class="btn btn-red" id="analisarTexto">Analisar texto colado</button></div>`;

    if (importando.etapa === 'mapear') {
      const { tabela, temCabecalho, mapa } = importando;
      const amostraLinhas = (temCabecalho ? tabela.slice(1) : tabela).slice(0, 3);
      const nCols = tabela[0].length;
      return `${topo}
        <p class="muted mini">Encontramos ${tabela.length - (temCabecalho ? 1 : 0)} linha(s) em ${nCols} coluna(s). Diga o que cada coluna significa.</p>
        <label class="check"><input type="checkbox" id="temCabecalho" ${temCabecalho ? 'checked' : ''}> A primeira linha é cabeçalho (não é um produto)</label>
        <div class="tabela-wrap"><table class="tabela mapa-tabela">
          <thead><tr>${Array.from({ length: nCols }, (_, c) => `<th><select data-col="${c}" class="mapa-col">
            ${Object.entries(CAMPOS_IMPORT).map(([k, v]) => `<option value="${k}" ${mapa[c] === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select></th>`).join('')}</tr></thead>
          <tbody>${amostraLinhas.map(l => `<tr>${l.map(c => `<td class="muted mini">${esc(c).slice(0, 40)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>
        <label class="campo-unico" style="max-width:420px;margin-top:14px">Categoria padrão (para peças sem categoria detectada automaticamente)
          <select id="categoriaPadrao">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === importando.categoriaPadrao ? 'selected' : ''}>${v}</option>`).join('')}</select>
        </label>
        <p class="form-erro" id="impErro" role="alert"></p>
        <div class="ficha-acoes"><button type="button" class="btn btn-red" id="revisarImportacao">Ver prévia</button>
          <button type="button" class="btn btn-ghost" id="voltarColar">← Colar outro texto</button></div>`;
    }

    // etapa 'revisar'
    const produtos = importando.produtos;
    const validos = produtos.filter(p => !p.erros.length);
    const comErro = produtos.filter(p => p.erros.length);
    return `${topo}
      <p class="muted mini">${validos.length} produto(s) prontos para importar (${validos.filter(p => p.novo).length} novos, ${validos.filter(p => !p.novo).length} vão atualizar peças existentes)${comErro.length ? `, ${comErro.length} com problema (não serão importados)` : ''}.</p>
      <p class="aviso-caixa">Essas peças entram <b>sem aplicação veicular</b> — elas não vão aparecer na busca por veículo até você abrir cada uma e cadastrar para quais veículos ela serve.</p>
      <div class="tabela-wrap"><table class="tabela">
        <thead><tr><th>Linha</th><th>Produto</th><th>SKU</th><th>Categoria</th><th>Preço</th><th>Estoque</th><th>Situação</th></tr></thead>
        <tbody>${produtos.map(p => `<tr class="${p.erros.length ? 'linha-erro' : ''}">
          <td>${p.linha}</td><td>${esc(p.nome) || '<em>sem nome</em>'}</td><td>${esc(p.sku)}</td>
          <td>${CATS[p.categoria] || p.categoria}</td><td>${brl(p.preco)}</td><td>${p.estoque}</td>
          <td>${p.erros.length ? `<span class="pill red">${esc(p.erros.join(', '))}</span>` : `<span class="pill ${p.novo ? 'green' : 'blue'}">${p.novo ? 'novo' : 'atualiza existente'}</span>`}</td>
        </tr>`).join('')}</tbody>
      </table></div>
      <p class="form-erro" id="impErro" role="alert"></p>
      <div class="ficha-acoes"><button type="button" class="btn btn-red" id="confirmarImportacao" ${validos.length ? '' : 'disabled'}>Importar ${validos.length} produto(s)</button>
        <button type="button" class="btn btn-ghost" id="voltarMapear">← Ajustar colunas</button></div>`;
  }

  /* ---------- formulário ---------- */
  function formulario() {
    const p = editando;
    const novo = !APX.catalogo.obter(p.skuOriginal || '___');
    return `
      <form id="fProduto" class="ck-box prod-form" novalidate>
        <div class="conta-topo"><h3>${novo ? 'Novo produto' : 'Editar produto'}</h3>
          <button type="button" class="btn btn-ghost btn-sm" id="voltarLista">← Voltar à lista</button></div>
        <div class="campos quatro">
          <label class="span2">Nome<input name="nome" required value="${esc(p.nome)}" placeholder="Ex.: Pastilha de freio dianteira"></label>
          <label>Código interno (SKU)<input name="sku" required value="${esc(p.sku)}" ${novo ? '' : 'readonly'}></label>
          <label>Código OEM<input name="oem" value="${esc(p.oem || '')}" placeholder="Opcional"></label>
          <label>Categoria<select name="categoria">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === p.categoria ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label>Fabricante<input name="fabricante" required value="${esc(p.fabricante)}" placeholder="Ex.: Cobreq"></label>
          <label>Preço de venda (R$)<input name="preco" type="number" step="0.01" min="0.01" required value="${esc(p.preco)}"></label>
          <label>Estoque (Asa Norte)<input name="estoque" type="number" step="1" min="0" required value="${esc(p.estoque)}"></label>
          <label>Posição<select name="posicao"><option value="">Não se aplica</option><option value="dianteira" ${p.posicao === 'dianteira' ? 'selected' : ''}>Dianteira</option><option value="traseira" ${p.posicao === 'traseira' ? 'selected' : ''}>Traseira</option></select></label>
          <label>Lado<select name="lado"><option value="">Não se aplica / ambos</option><option value="direito" ${p.lado === 'direito' ? 'selected' : ''}>Direito</option><option value="esquerdo" ${p.lado === 'esquerdo' ? 'selected' : ''}>Esquerdo</option></select></label>
          <label>Foto<select name="img">
            ${p.img && !IMAGENS.some(n => p.img === `img/${n}.webp`) ? '<option value="__atual" selected>Foto enviada</option>' : ''}
            ${IMAGENS.map(n => `<option value="img/${n}.webp" ${p.img === `img/${n}.webp` ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label>Enviar foto<input name="foto" type="file" accept="image/*"></label>
        </div>
        <div class="foto-preview"><img id="previewFoto" src="${esc(p.img || 'img/disco.webp')}" alt="Pré-visualização da foto"></div>
        <label class="check"><input type="checkbox" name="universal" ${p.universal ? 'checked' : ''}> Uso universal (serve em qualquer veículo — ex.: óleo, fluido). O cliente será avisado para conferir a especificação.</label>

        <h3 class="aplic-titulo">Aplicações veiculares <small>${p.aplicacoes.length} cadastrada(s)</small></h3>
        <p class="muted mini">Uma linha por veículo. Ano inicial e final valem para o ano modelo. Motor: deixe em branco para todos, ou separe por vírgula (1.0, 1.4). Versão: deixe em branco para todas.</p>
        <div class="tabela-wrap"><table class="tabela aplic-edit">
          <thead><tr><th>Marca*</th><th>Modelo*</th><th>Versão</th><th>Ano inicial*</th><th>Ano final*</th><th>Motor</th><th>OEM</th><th>Observação</th><th>Confirmada</th><th></th></tr></thead>
          <tbody>${p.aplicacoes.map((a, i) => `<tr data-ap="${i}">
            <td><input data-k="marca" list="listaMarcasAdm" value="${esc(a.marca)}" aria-label="Marca"></td>
            <td><input data-k="modelo" value="${esc(a.modelo)}" placeholder="Ex.: ONIX" aria-label="Modelo"></td>
            <td><input data-k="versao" value="${esc(a.versao || '')}" placeholder="Todas" aria-label="Versão"></td>
            <td><input data-k="de" type="number" min="1950" max="2035" value="${esc(a.de)}" aria-label="Ano inicial"></td>
            <td><input data-k="ate" type="number" min="1950" max="2035" value="${esc(a.ate)}" aria-label="Ano final"></td>
            <td><input data-k="motor" value="${esc(Array.isArray(a.motor) ? a.motor.join(', ') : (a.motor || ''))}" placeholder="Todos" aria-label="Motor"></td>
            <td><input data-k="oem" value="${esc(a.oem || '')}" aria-label="OEM"></td>
            <td><input data-k="observacao" value="${esc(a.observacao || '')}" aria-label="Observação"></td>
            <td class="center"><input data-k="confirmada" type="checkbox" ${a.confirmada === false ? '' : 'checked'} aria-label="Aplicação confirmada"></td>
            <td><button type="button" class="il-remover" data-rm-ap="${i}" aria-label="Remover aplicação">✕</button></td></tr>`).join('') || '<tr><td colspan="10" class="muted">Nenhuma aplicação. Sem aplicação, a peça não aparece na busca por veículo.</td></tr>'}</tbody>
        </table></div>
        <datalist id="listaMarcasAdm">${['Chevrolet', 'Volkswagen', 'Fiat', 'Ford', 'Honda', 'Hyundai', 'Toyota', 'Renault', 'Jeep', 'Nissan', 'Peugeot', 'Citroën'].map(m => `<option value="${m}">`).join('')}</datalist>
        <button type="button" class="btn btn-ghost btn-sm" id="addAplic">+ Adicionar aplicação</button>
        <p class="form-erro" id="prodErro" role="alert"></p>
        <div class="ficha-acoes"><button class="btn btn-red">Salvar produto</button><button type="button" class="btn btn-ghost" id="cancelarProd">Cancelar</button></div>
      </form>`;
  }

  // lê o formulário para o rascunho (antes de redesenhar ou salvar)
  function lerForm(f) {
    const d = new FormData(f);
    Object.assign(editando, {
      nome: d.get('nome').trim(), sku: d.get('sku').trim().toUpperCase(), oem: d.get('oem').trim() || null,
      categoria: d.get('categoria'), fabricante: d.get('fabricante').trim(),
      preco: d.get('preco'), estoque: d.get('estoque'),
      posicao: d.get('posicao') || null, lado: d.get('lado') || null, universal: !!d.get('universal')
    });
    const img = d.get('img');
    if (editando._upload) editando.img = editando._upload;   // foto enviada tem prioridade
    else if (img && img !== '__atual') editando.img = img;
    editando.aplicacoes = [...f.querySelectorAll('[data-ap]')].map(tr => {
      const a = {};
      tr.querySelectorAll('[data-k]').forEach(inp => { a[inp.dataset.k] = inp.type === 'checkbox' ? inp.checked : inp.value.trim(); });
      return a;
    });
  }

  function validar(p) {
    const erros = [];
    if (!p.nome) erros.push('nome');
    if (!/^[A-Z0-9-]{3,}$/.test(p.sku)) erros.push('código interno (letras, números e hífen)');
    if (!p.fabricante) erros.push('fabricante');
    if (!(Number(p.preco) > 0)) erros.push('preço maior que zero');
    if (!(Number.isInteger(Number(p.estoque)) && Number(p.estoque) >= 0)) erros.push('estoque (número inteiro)');
    p.aplicacoes.forEach((a, i) => {
      if (!a.marca || !a.modelo || !a.de || !a.ate) erros.push(`aplicação ${i + 1}: marca, modelo e anos`);
      else if (Number(a.de) > Number(a.ate)) erros.push(`aplicação ${i + 1}: ano inicial maior que o final`);
    });
    return erros;
  }

  function paraCadastro(p) {
    return {
      sku: p.sku, nome: p.nome, fabricante: p.fabricante, categoria: p.categoria, img: p.img || 'img/disco.webp',
      preco: Math.round(Number(p.preco) * 100) / 100, estoque: Number(p.estoque),
      ...(p.oem ? { oem: p.oem } : {}), ...(p.posicao ? { posicao: p.posicao } : {}), ...(p.lado ? { lado: p.lado } : {}),
      ...(p.universal ? { universal: true } : {}),
      aplicacoes: p.aplicacoes.map(a => ({
        marca: APX.placa.marcaLegivel(a.marca) || a.marca, modelo: a.modelo.toUpperCase(), de: Number(a.de), ate: Number(a.ate),
        ...(a.versao ? { versao: a.versao } : {}),
        ...(a.motor ? { motor: String(a.motor).split(/[,/]/).map(m => m.trim()).filter(Boolean) } : {}),
        ...(a.oem ? { oem: a.oem } : {}), ...(a.observacao ? { observacao: a.observacao } : {}),
        ...(a.confirmada === false ? { confirmada: false } : {})
      }))
    };
  }

  async function reduzirImagem(arquivo) {
    const url = URL.createObjectURL(arquivo);
    try {
      const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
      const k = Math.min(1, 480 / Math.max(img.width, img.height));
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/webp', 0.82);
    } finally { URL.revokeObjectURL(url); }
  }

  return {
    html: () => (importando ? telaImportar() : editando ? formulario() : lista()),
    ligar(el, view) {
      const redesenhar = () => view.render(el);

      if (importando) {
        el.querySelector('#voltarListaImp').onclick = () => { importando = null; redesenhar(); };

        if (importando.etapa === 'colar') {
          el.querySelector('#analisarTexto').onclick = () => {
            const texto = el.querySelector('#textoColado').value.trim();
            if (!texto) { el.querySelector('#impErro').textContent = 'Cole o texto copiado da tela antes de analisar.'; return; }
            const tabela = dividirLinhas(texto);
            if (!tabela.length) { el.querySelector('#impErro').textContent = 'Não encontramos nenhuma linha nesse texto.'; return; }
            const temCabecalho = pareceCabecalho(tabela[0]);
            const amostra = (temCabecalho ? tabela.slice(1) : tabela).slice(0, 5);
            const mapa = tabela[0].map((_, c) => chutarColuna(temCabecalho ? tabela[0][c] : null, amostra.map(l => l[c])));
            importando = { etapa: 'mapear', texto, tabela, temCabecalho, mapa, categoriaPadrao: 'freios' };
            redesenhar();
          };
          return;
        }

        if (importando.etapa === 'mapear') {
          el.querySelector('#voltarColar').onclick = () => { importando = { etapa: 'colar', texto: importando.texto }; redesenhar(); };
          el.querySelectorAll('.mapa-col').forEach(s => s.onchange = () => { importando.mapa[Number(s.dataset.col)] = s.value; });
          el.querySelector('#temCabecalho').onchange = e => { importando.temCabecalho = e.target.checked; redesenhar(); };
          el.querySelector('#categoriaPadrao').onchange = e => { importando.categoriaPadrao = e.target.value; };
          el.querySelector('#revisarImportacao').onclick = () => {
            if (!importando.mapa.includes('nome') || !importando.mapa.includes('preco')) {
              el.querySelector('#impErro').textContent = 'Mapeie ao menos uma coluna como "Nome do produto" e outra como "Preço (R$)".'; return;
            }
            importando.produtos = montarProdutosImportados(importando);
            importando.etapa = 'revisar';
            redesenhar();
          };
          return;
        }

        // etapa 'revisar'
        el.querySelector('#voltarMapear').onclick = () => { importando.etapa = 'mapear'; redesenhar(); };
        el.querySelector('#confirmarImportacao').onclick = () => {
          const validos = importando.produtos.filter(p => !p.erros.length);
          const prontos = validos.map(p => ({
            sku: p.sku, nome: p.nome, fabricante: p.fabricante, categoria: p.categoria,
            img: 'img/disco.webp', preco: p.preco, estoque: p.estoque, ...(p.oem ? { oem: p.oem } : {}), aplicacoes: []
          }));
          APX.store.salvarProdutos(prontos);
          APX.ui.toast(`${prontos.length} produto(s) importado(s) — cadastre as aplicações de cada um para aparecerem na busca por veículo`);
          importando = null;
          redesenhar();
        };
        return;
      }

      if (!editando) {
        const b = el.querySelector('#buscaProd');
        b.oninput = () => { busca = b.value; const pos = b.selectionStart; redesenhar(); const nb = el.querySelector('#buscaProd'); nb.focus(); nb.setSelectionRange(pos, pos); };
        el.querySelector('#importarProd').onclick = () => { importando = { etapa: 'colar', texto: '' }; redesenhar(); };
        el.querySelector('#novoProd').onclick = () => {
          editando = { sku: `APX-NV-${Date.now().toString().slice(-6)}`, nome: '', fabricante: '', categoria: 'freios', img: 'img/disco.webp', preco: '', estoque: 0, aplicacoes: [vazioAplic()] };
          redesenhar();
        };
        el.querySelectorAll('[data-editar]').forEach(x => x.onclick = () => {
          const i = APX.catalogo.obter(x.dataset.editar);
          editando = JSON.parse(JSON.stringify({ ...i, skuOriginal: i.sku, aplicacoes: (i.aplicacoes || []).map(a => ({ ...a })) }));
          redesenhar();
        });
        el.querySelectorAll('[data-restaurar]').forEach(x => x.onclick = () => { APX.store.restaurarProduto(x.dataset.restaurar); APX.ui.toast('Produto restaurado'); });
        el.querySelectorAll('[data-remover-prod]').forEach(x => x.onclick = () => {
          if (x.dataset.confirma) { APX.store.removerProduto(x.dataset.removerProd); APX.ui.toast('Produto removido do catálogo'); return; }
          x.dataset.confirma = '1'; x.textContent = 'Remover?'; x.classList.add('confirmar');
        });
        return;
      }
      const f = el.querySelector('#fProduto');
      const sair = () => { editando = null; redesenhar(); };
      el.querySelector('#voltarLista').onclick = sair;
      el.querySelector('#cancelarProd').onclick = sair;
      el.querySelector('#addAplic').onclick = () => { lerForm(f); editando.aplicacoes.push(vazioAplic()); redesenhar(); };
      el.querySelectorAll('[data-rm-ap]').forEach(b => b.onclick = () => { lerForm(f); editando.aplicacoes.splice(Number(b.dataset.rmAp), 1); redesenhar(); });
      f.img.onchange = () => { editando._upload = null; if (f.img.value !== '__atual') el.querySelector('#previewFoto').src = f.img.value; };
      f.foto.onchange = async () => {
        const arq = f.foto.files[0]; if (!arq) return;
        try { editando._upload = await reduzirImagem(arq); el.querySelector('#previewFoto').src = editando._upload; }
        catch { el.querySelector('#prodErro').textContent = 'Não foi possível ler essa imagem.'; }
      };
      f.onsubmit = e => {
        e.preventDefault();
        lerForm(f);
        const erros = validar(editando);
        const novo = !editando.skuOriginal;
        if (novo && APX.catalogo.obter(editando.sku)) erros.push('código interno já usado por outro produto');
        if (erros.length) { el.querySelector('#prodErro').textContent = 'Corrija: ' + erros.join(', ') + '.'; return; }
        try {
          APX.store.salvarProduto(paraCadastro(editando));
        } catch {
          el.querySelector('#prodErro').textContent = 'Não foi possível salvar (a foto pode ser grande demais para o navegador).'; return;
        }
        const semAplic = !editando.universal && !editando.aplicacoes.length;
        APX.ui.toast(semAplic ? 'Produto salvo — sem aplicações, ele não aparece na busca por veículo' : 'Produto salvo');
        editando = null;
        redesenhar();
      };
    },
    // usado nos testes
    _paraCadastro: paraCadastro, _validar: validar,
    _dividirLinhas: dividirLinhas, _pareceCabecalho: pareceCabecalho, _chutarColuna: chutarColuna,
    _parsePreco: parsePreco, _parseEstoque: parseEstoque, _sanitizarSku: sanitizarSku,
    _heuristicaCategoria: heuristicaCategoria, _montarProdutosImportados: montarProdutosImportados
  };
})();
