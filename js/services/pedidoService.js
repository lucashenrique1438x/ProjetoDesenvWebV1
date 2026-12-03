/* =========================================================
   pedidoService — ciclo de vida do pedido.
   Os "eventos" gravados em cada pedido imitam as mensagens da
   fila SQS da seção 5.3 (pedido.criado, pagamento.confirmado,
   notificacao.enviar...), para mostrar o fluxo da arquitetura.
   ========================================================= */
window.APX = window.APX || {};

APX.pedidos = (() => {
  const STATUS = {
    aguardando_pagamento: { rotulo: 'Aguardando pagamento', cor: 'amber' },
    pago:                 { rotulo: 'Pagamento confirmado', cor: 'blue' },
    em_separacao:         { rotulo: 'Em separação na loja', cor: 'blue' },
    pronto_retirada:      { rotulo: 'Pronto para retirada', cor: 'green' },
    enviado:              { rotulo: 'Enviado', cor: 'green' },
    concluido:            { rotulo: 'Concluído', cor: 'green' },
    cancelado:            { rotulo: 'Cancelado', cor: 'red' }
  };

  // transições permitidas (máquina de estados)
  const PROXIMOS = {
    aguardando_pagamento: ['pago', 'cancelado'],
    pago: ['em_separacao', 'cancelado'],
    em_separacao: ['pronto_retirada', 'enviado', 'cancelado'],
    pronto_retirada: ['concluido', 'cancelado'],
    enviado: ['concluido'],
    concluido: [],
    cancelado: []
  };

  function etapas(pedido) {
    const fim = pedido.entrega.tipo === 'retirada' ? 'pronto_retirada' : 'enviado';
    return ['aguardando_pagamento', 'pago', 'em_separacao', fim, 'concluido'];
  }

  const podeIr = (de, para) => (PROXIMOS[de] || []).includes(para);
  const agora = () => new Date().toISOString();
  const evento = (p, tipo, detalhe) => p.eventos.push({ tipo, detalhe, em: agora() });

  function criar({ cliente, itens, entrega, metodo, parcelas }) {
    const s = APX.store.get();
    if (!itens.length) throw new Error('Carrinho vazio');

    // revalida estoque no momento da compra (seção 5.1, passo 6)
    for (const i of itens) {
      if (APX.store.disponivel(i.sku) < i.qtd) {
        const p = APX.catalogo.obter(i.sku);
        throw new Error(`Estoque insuficiente para ${p ? p.nome : i.sku}`);
      }
    }

    const ctx = APX.store.contextoPreco();
    const linhas = itens.map(i => {
      const prod = APX.catalogo.obter(i.sku);
      const preco = APX.precos.calcular(prod, ctx);
      return { sku: i.sku, nome: prod.nome, fabricante: prod.fabricante, imagem: prod.img, qtd: i.qtd, precoUnit: preco.final, precoBase: prod.preco };
    });
    const totais = APX.precos.totais(
      itens.map(i => ({ produto: APX.catalogo.obter(i.sku), qtd: i.qtd })),
      { ...ctx, frete: entrega.frete || 0, pagamento: metodo });

    const numero = s.seq + 1;
    const pagamento = APX.pagamento.iniciar(metodo, { numero, total: totais.total, parcelas });
    const pedido = {
      numero, criadoEm: agora(), cliente, itens: linhas, entrega, totais, pagamento,
      perfil: APX.store.perfil() || 'visitante',
      status: pagamento.status === 'aprovado' ? 'pago' : 'aguardando_pagamento',
      historico: [], eventos: []
    };
    pedido.historico.push({ status: 'aguardando_pagamento', em: pedido.criadoEm });
    evento(pedido, 'pedido.criado', `Pedido #${numero} gravado`);
    evento(pedido, 'estoque.reservado', `${totais.itens} item(ns) reservados na unidade Asa Norte (Datacar)`);
    evento(pedido, 'notificacao.enviar', `E-mail "pedido recebido" para ${cliente.email}`);
    if (pedido.status === 'pago') {
      pedido.historico.push({ status: 'pago', em: agora() });
      evento(pedido, 'pagamento.confirmado', `Cartão aprovado em ${parcelas}x (webhook Mercado Pago simulado)`);
    }

    APX.store.reservar(itens);
    APX.store.atualizar(st => { st.seq = numero; st.pedidos.unshift(pedido); st.carrinho = []; });
    return pedido;
  }

  function obter(numero) {
    return APX.store.get().pedidos.find(p => String(p.numero) === String(numero)) || null;
  }

  function mudarStatus(numero, novo, ator = 'sistema') {
    let resultado;
    APX.store.atualizar(s => {
      const p = s.pedidos.find(x => String(x.numero) === String(numero));
      if (!p) throw new Error('Pedido não encontrado');
      if (!podeIr(p.status, novo)) throw new Error(`Não é possível ir de "${STATUS[p.status].rotulo}" para "${STATUS[novo].rotulo}"`);
      p.status = novo;
      p.historico.push({ status: novo, em: agora(), ator });
      const msgs = {
        pago: ['pagamento.confirmado', 'Webhook do Mercado Pago recebido e validado'],
        em_separacao: ['datacar.pedido', 'Pedido enviado ao Datacar para separação'],
        pronto_retirada: ['notificacao.enviar', `E-mail "pronto para retirada" para ${p.cliente.email}`],
        enviado: ['notificacao.enviar', `E-mail "pedido enviado" para ${p.cliente.email}`],
        concluido: ['pedido.concluido', 'Baixa de estoque confirmada no Datacar'],
        cancelado: ['estoque.liberado', 'Reserva de estoque desfeita']
      };
      if (msgs[novo]) evento(p, ...msgs[novo]);
      if (novo === 'cancelado') {
        p.itens.forEach(i => { s.reservas[i.sku] = Math.max(0, (s.reservas[i.sku] || 0) - i.qtd); });
      }
      resultado = p;
    });
    return resultado;
  }

  // simula o webhook do gateway confirmando Pix/boleto
  const confirmarPagamento = numero => mudarStatus(numero, 'pago', 'webhook');

  return { STATUS, PROXIMOS, etapas, podeIr, criar, obter, mudarStatus, confirmarPagamento };
})();
