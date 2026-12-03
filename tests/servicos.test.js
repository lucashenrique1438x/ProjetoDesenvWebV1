/* Testes das regras de negócio — rode com:  node --test tests/ */
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { carregar, BASE } = require('./carregar');

describe('precos', () => {
  const APX = carregar(BASE);
  const pastilha = { sku: 'X', categoria: 'freios', preco: 100 };

  it('sem promoção nem perfil, mantém o preço', () => {
    assert.equal(APX.precos.calcular(pastilha).final, 100);
  });
  it('aplica a maior promoção ativa que vale para o produto', () => {
    const promocoes = [
      { alvo: 'freios', percentual: 10, ativa: true },
      { alvo: 'todas', percentual: 5, ativa: true },
      { alvo: 'X', percentual: 20, ativa: false }
    ];
    const r = APX.precos.calcular(pastilha, { promocoes });
    assert.equal(r.final, 90);
    assert.equal(r.promocao.percentual, 10);
  });
  it('ignora promoção vencida', () => {
    const r = APX.precos.calcular(pastilha, { promocoes: [{ alvo: 'todas', percentual: 30, ativa: true, ate: '2000-01-01' }] });
    assert.equal(r.final, 100);
  });
  it('oficina ganha 10% somado à promoção', () => {
    const r = APX.precos.calcular(pastilha, { promocoes: [{ alvo: 'freios', percentual: 10, ativa: true }], perfil: 'oficina' });
    assert.equal(r.final, 81);
    assert.ok(r.b2b);
  });
  it('totais: desconto Pix de 5% e frete', () => {
    const t = APX.precos.totais([{ produto: pastilha, qtd: 2 }], { frete: 20, pagamento: 'pix' });
    assert.equal(t.subtotal, 200);
    assert.equal(t.descontoPix, 10);
    assert.equal(t.total, 210);
    assert.equal(t.itens, 2);
  });
  it('parcelas respeitam o valor mínimo de R$ 50', () => {
    assert.equal(APX.precos.parcelas(120).length, 2);
    assert.equal(APX.precos.parcelas(1000).length, 6);
  });
});

describe('catálogo e compatibilidade', () => {
  const APX = carregar(BASE);
  const onix18 = { marca: 'Chevrolet', modelo: 'ONIX HATCH LT 1.0 8V FlexPower 5p Mec.', ano: 2018, motor: '1.0' };

  it('encontra peças do Onix 2018 e inclui itens universais', async () => {
    const r = await APX.catalogo.buscarPorVeiculo(onix18);
    const skus = r.map(p => p.sku);
    assert.ok(skus.includes('APX-FR-2001'));
    assert.ok(skus.includes('APX-MO-6001')); // óleo universal
    assert.ok(!skus.includes('APX-FR-1002')); // disco do Gol
  });
  it('respeita a faixa de anos', () => {
    assert.equal(APX.catalogo.compativel('APX-MO-1001', onix18), true);               // 2013–2019
    assert.equal(APX.catalogo.compativel('APX-MO-1001', { ...onix18, ano: 2021 }), false);
    assert.equal(APX.catalogo.compativel('APX-MO-1002', { ...onix18, ano: 2021 }), true);
  });
  it('família do modelo é palavra inteira (GOL não casa com GOLF)', () => {
    const golf = { marca: 'Volkswagen', modelo: 'GOLF 1.4 TSI', ano: 2018, motor: '1.4' };
    assert.equal(APX.catalogo.compativel('APX-FR-1002', golf), false);
  });
  it('normaliza nomes da FIPE', () => {
    const v = APX.fipe.normalizarVeiculo('VW - VolksWagen', 'GOL 1.6 MSI Flex 8V 5p', '2020 Gasolina');
    assert.deepEqual({ ...v }, { marca: 'Volkswagen', modelo: 'GOL 1.6 MSI Flex 8V 5p', motor: '1.6', ano: 2020 });
  });
  it('busca por texto encontra por código e por nome', async () => {
    assert.equal((await APX.catalogo.buscarPorTexto('apx-mo-1001')).length, 1);
    assert.ok((await APX.catalogo.buscarPorTexto('pastilha')).length >= 4);
  });
});

describe('CEP, frete e placa', () => {
  it('valida e consulta CEP no ViaCEP', async () => {
    const APX = carregar(BASE, { fetch: async () => ({ ok: true, json: async () => ({ cep: '70740-512', logradouro: 'SCLRN 706', bairro: 'Asa Norte', localidade: 'Brasília', uf: 'DF' }) }) });
    await assert.rejects(APX.cep.buscar('123'), /inválido/);
    const end = await APX.cep.buscar('70740-512');
    assert.equal(end.uf, 'DF');
    assert.equal(end.fonte, 'ViaCEP');
  });
  it('CEP inexistente em todas as APIs → "não encontrado"', async () => {
    const APX = carregar(BASE, { fetch: async () => ({ ok: true, json: async () => ({ erro: 'true' }) }) });
    await assert.rejects(APX.cep.buscar('99999999'), /não encontrado/);
  });
  it('ViaCEP fora do ar → usa BrasilAPI', async () => {
    const fetch = async url => url.includes('viacep')
      ? { ok: false, status: 503 }
      : { ok: true, json: async () => ({ cep: '70740512', state: 'DF', city: 'Brasília', neighborhood: 'Asa Norte', street: 'SCLRN 706 Bloco B' }) };
    const APX = carregar(BASE, { fetch });
    const end = await APX.cep.buscar('70740-512');
    assert.equal(end.fonte, 'BrasilAPI');
    assert.equal(end.bairro, 'Asa Norte');
  });
  it('ViaCEP, BrasilAPI e OpenCEP fora → AwesomeAPI (outro formato de campos)', async () => {
    const fetch = async url => url.includes('awesomeapi')
      ? { ok: true, json: async () => ({ cep: '72010010', address_type: 'Quadra', address_name: 'QNA 1', district: 'Taguatinga Norte (Taguatinga)', city: 'Brasília', state: 'DF' }) }
      : (() => { throw new TypeError('Failed to fetch'); })();
    const APX = carregar(BASE, { fetch });
    const end = await APX.cep.buscar('72010010');
    assert.equal(end.fonte, 'AwesomeAPI');
    assert.equal(end.logradouro, 'Quadra QNA 1');
    assert.equal((await APX.frete.cotar(end)).valor, 30);
  });
  it('todas as APIs fora → estado pela faixa do CEP, frete ainda estimado', async () => {
    const APX = carregar(BASE, { fetch: async () => { throw new TypeError('Failed to fetch'); } });
    const end = await APX.cep.buscar('70740512');
    assert.equal(end.uf, 'DF');
    assert.ok(end.offline);
    assert.equal((await APX.frete.cotar(end)).valor, 15); // Plano Piloto, média
    assert.equal(APX.cep.ufPorFaixa('01001000'), 'SP');
    assert.equal(APX.cep.ufPorFaixa('72870000'), 'GO');
  });
  it('aceita placa antiga e Mercosul', async () => {
    const APX = carregar(BASE);
    assert.ok(APX.placa.valida('ABC-1234'));
    assert.ok(APX.placa.valida('abc1d23'));
    assert.ok(!APX.placa.valida('AB12345'));
    const v = await APX.placa.consultar('ABC1D23');
    assert.equal(v.marca, 'Chevrolet');
  });
});

describe('pagamento (Pix BR Code)', () => {
  const APX = carregar(BASE);
  it('gera payload com CRC16 válido', () => {
    const codigo = APX.pagamento.pixCopiaCola({ valor: 75.9, txid: 'APX1002TESTE' });
    assert.ok(codigo.startsWith('000201'));
    assert.ok(codigo.includes('540575.90'));
    const semCrc = codigo.slice(0, -4);
    assert.equal(APX.pagamento.crc16(semCrc), codigo.slice(-4));
  });
  it('CRC16-CCITT confere com valor de referência', () => {
    assert.equal(APX.pagamento.crc16('123456789'), '29B1');
  });
});

describe('pedidos e estoque', () => {
  let APX;
  beforeEach(() => { APX = carregar(BASE); });

  const cliente = { nome: 'Ana', email: 'ana@ex.com', telefone: '61999998888' };
  const retirada = { tipo: 'retirada', frete: 0 };

  it('cria pedido no Pix aguardando pagamento e reserva estoque', () => {
    const antes = APX.store.disponivel('APX-FR-2001');
    const p = APX.pedidos.criar({ cliente, itens: [{ sku: 'APX-FR-2001', qtd: 2 }], entrega: retirada, metodo: 'pix' });
    assert.equal(p.status, 'aguardando_pagamento');
    assert.equal(APX.store.disponivel('APX-FR-2001'), antes - 2);
    assert.equal(APX.store.get().carrinho.length, 0);
    assert.ok(p.eventos.some(e => e.tipo === 'pedido.criado'));
  });
  it('cartão é aprovado na hora', () => {
    const p = APX.pedidos.criar({ cliente, itens: [{ sku: 'APX-SU-1001', qtd: 1 }], entrega: retirada, metodo: 'cartao', parcelas: 1 });
    assert.equal(p.status, 'pago');
  });
  it('bloqueia compra acima do estoque', () => {
    assert.throws(() => APX.pedidos.criar({ cliente, itens: [{ sku: 'APX-MO-5002', qtd: 99 }], entrega: retirada, metodo: 'pix' }), /Estoque insuficiente/);
  });
  it('segue a máquina de estados e impede pular etapas', () => {
    const p = APX.pedidos.criar({ cliente, itens: [{ sku: 'APX-FR-2001', qtd: 1 }], entrega: retirada, metodo: 'pix' });
    assert.throws(() => APX.pedidos.mudarStatus(p.numero, 'concluido'), /Não é possível/);
    APX.pedidos.confirmarPagamento(p.numero);
    APX.pedidos.mudarStatus(p.numero, 'em_separacao');
    APX.pedidos.mudarStatus(p.numero, 'pronto_retirada');
    assert.equal(APX.pedidos.mudarStatus(p.numero, 'concluido').status, 'concluido');
  });
  it('cancelar devolve o estoque reservado', () => {
    const antes = APX.store.disponivel('APX-FR-2001');
    const p = APX.pedidos.criar({ cliente, itens: [{ sku: 'APX-FR-2001', qtd: 3 }], entrega: retirada, metodo: 'boleto' });
    APX.pedidos.mudarStatus(p.numero, 'cancelado');
    assert.equal(APX.store.disponivel('APX-FR-2001'), antes);
  });
});

describe('controle de acesso (RBAC)', () => {
  const APX = carregar(BASE);
  const como = perfil => APX.store.set({ usuario: perfil ? { nome: 'T', email: 't@t', perfil } : null });
  it('visitante e cliente não acessam o painel', () => {
    como(null); assert.equal(APX.store.pode('admin.ver'), false);
    como('cliente'); assert.equal(APX.store.pode('admin.ver'), false);
  });
  it('atendente muda status mas não edita promoções', () => {
    como('atendente');
    assert.equal(APX.store.pode('pedido.status'), true);
    assert.equal(APX.store.pode('promocao.editar'), false);
  });
  it('administrador pode tudo', () => {
    como('admin');
    assert.ok(['admin.ver', 'pedido.status', 'promocao.editar', 'relatorio.ver'].every(a => APX.store.pode(a)));
  });
});

describe('frete pelo endereço do ViaCEP', () => {
  const APX = carregar(BASE);
  const cotar = end => APX.frete.cotar({ uf: 'DF', cidade: 'Brasília', ...end });

  it('faixas: até 5 km R$ 10, até 10 km R$ 15, acima R$ 30', () => {
    assert.equal(APX.frete.valorPorDistancia(5), 10);
    assert.equal(APX.frete.valorPorDistancia(5.1), 15);
    assert.equal(APX.frete.valorPorDistancia(10), 15);
    assert.equal(APX.frete.valorPorDistancia(10.1), 30);
    assert.equal(APX.frete.descreverFaixa(12), 'acima de 10 km');
  });
  it('Asa Norte (mesmo bairro da loja) → R$ 10', async () => {
    const c = await cotar({ cep: '70750-000', bairro: 'Asa Norte', logradouro: 'SQN 108' });
    assert.equal(c.regiao, 'Asa Norte');
    assert.equal(c.valor, 10);
  });
  it('Asa Sul e Lago Norte → R$ 15', async () => {
    assert.equal((await cotar({ cep: '70390-000', bairro: 'Asa Sul', logradouro: 'SQS 308' })).valor, 15);
    assert.equal((await cotar({ cep: '71503-000', bairro: 'Setor de Habitações Individuais Norte', logradouro: 'SHIN QL 10' })).valor, 15);
  });
  it('usa a região entre parênteses do bairro do ViaCEP', async () => {
    const c = await cotar({ cep: '72010-010', bairro: 'Taguatinga Norte (Taguatinga)', logradouro: 'QNA 1' });
    assert.equal(c.regiao, 'Taguatinga');
    assert.equal(c.valor, 30);
    const aguas = await cotar({ cep: '71900-000', bairro: 'Norte (Águas Claras)' });
    assert.equal(aguas.regiao, 'Águas Claras');
  });
  it('não confunde Riacho Fundo II com Riacho Fundo', async () => {
    assert.equal((await cotar({ cep: '71880-000', bairro: 'Riacho Fundo II' })).regiao, 'Riacho Fundo II');
  });
  it('bairro desconhecido: média por faixa de CEP', async () => {
    const plano = await cotar({ cep: '70000-000', bairro: 'Bairro Novo' });
    assert.equal(plano.identificada, false);
    assert.equal(plano.valor, 15);
  });
  it('entorno de Goiás → R$ 30; Formosa (fora do raio) → transportadora', async () => {
    assert.equal((await APX.frete.cotar({ uf: 'GO', cidade: 'Valparaíso de Goiás', cep: '72870-000' })).valor, 30);
    assert.equal((await APX.frete.cotar({ uf: 'GO', cidade: 'Formosa', cep: '73800-000' })).tipo, 'transportadora');
  });
  it('outros estados → transportadora por região', async () => {
    const c = await APX.frete.cotar({ uf: 'SP', cidade: 'São Paulo', cep: '01001-000' });
    assert.equal(c.tipo, 'transportadora');
    assert.equal(c.regiao, 'Sudeste');
  });
});

describe('placa: leitura da resposta do provedor', () => {
  const APX = carregar(BASE);
  it('formato com campos separados', () => {
    const v = APX.placa.normalizarResposta({ MARCA: 'VW', MODELO: 'GOL 1.6 MSI', anoModelo: '2020', anoFabricacao: '2019', combustivel: 'Alcool/Gasolina', cor: 'Prata', municipio: 'BRASILIA', uf: 'DF' });
    assert.equal(v.marca, 'Volkswagen');
    assert.equal(v.modelo, 'GOL 1.6 MSI');
    assert.equal(v.anoModelo, 2020);
    assert.equal(v.anoFabricacao, 2019);
    assert.equal(v.motor, '1.6');
    assert.equal(v.combustivel, 'Alcool/Gasolina');
    assert.equal(v.cor, 'Prata');
  });
  it('formato DETRAN "marca/modelo" aninhado', () => {
    const v = APX.placa.normalizarResposta({ retorno: { veiculo: { marca_modelo: 'CHEV/ONIX 1.0MT LT', ano_modelo: 2018 } } });
    assert.equal(v.marca, 'Chevrolet');
    assert.equal(v.modelo, 'ONIX 1.0MT LT');
    assert.equal(v.ano, 2018);
    assert.equal(v.motor, '1.0');
  });
  it('remove a marca repetida dentro do modelo e o prefixo de importado', () => {
    const v = APX.placa.normalizarResposta({ marca: 'I/TOYOTA', modelo: 'TOYOTA/COROLLA XEI 2.0', ano: '2019' });
    assert.equal(v.marca, 'Toyota');
    assert.equal(v.modelo, 'COROLLA XEI 2.0');
  });
  it('resposta sem marca/modelo devolve null', () => {
    assert.equal(APX.placa.normalizarResposta({ erro: 'nada' }), null);
  });
  it('provedor real (Consulta de Placa) com "model" nulo usa a "version" como modelo', () => {
    // A API documentada em consultadeplaca.net deixa "model" nulo em parte dos registros do
    // DETRAN e só preenche "version" com o nome completo — não pode mais devolver null aqui.
    const v = APX.placa.normalizarResposta({
      plate: 'ABC1D23', brand: 'FIAT', model: null, version: 'UNO MILLE ECONOMY 1.0 FLEX 4P',
      manufacture_year: 2012, model_year: 2013, color: 'PRATA', fuel: 'ALCOOL/GASOLINA',
      type: 'AUTOMOVEL', city: 'FORTALEZA', state: 'CE', theft: false
    });
    assert.equal(v.marca, 'Fiat');
    assert.equal(v.modelo, 'UNO MILLE ECONOMY 1.0 FLEX 4P');
    assert.equal(v.versao, null);
    assert.equal(v.anoModelo, 2013);
    assert.equal(v.anoFabricacao, 2012);
    assert.equal(v.motor, '1.0');
    assert.equal(v.cor, 'PRATA');
    assert.equal(v.municipio, 'FORTALEZA');
    assert.equal(v.uf, 'CE');
  });
  it('provedor real com "model" preenchido mantém model e version separados', () => {
    const v = APX.placa.normalizarResposta({
      plate: 'ABC1D23', brand: 'FIAT', model: 'UNO', version: 'Uno Mille Economy 1.0 Flex 4p',
      manufacture_year: 2012, model_year: 2013, color: 'PRATA', fuel: 'ALCOOL/GASOLINA',
      type: 'AUTOMOVEL', city: 'FORTALEZA', state: 'CE', theft: false
    });
    assert.equal(v.modelo, 'UNO');
    assert.equal(v.versao, 'Uno Mille Economy 1.0 Flex 4p');
  });
  it('o veículo da placa casa com o catálogo', () => {
    const v = APX.placa.normalizarResposta({ marca_modelo: 'CHEV/ONIX 1.0MT LT', ano_modelo: 2018 });
    assert.equal(APX.catalogo.compativel('APX-FR-2001', v), true);
  });
});

describe('placa: memória do cliente', () => {
  it('placa desconhecida → identifica o modelo uma vez → próxima busca acha', async () => {
    const APX = carregar(BASE);
    await assert.rejects(APX.placa.consultar('QWE1R23'), /Não encontramos/);
    APX.store.salvarPlaca('qwe-1r23', { marca: 'Volkswagen', modelo: 'GOL 1.0 Flex', ano: 2015, motor: '1.0' });
    const v = await APX.placa.consultar('QWE1R23');
    assert.equal(v.fonte, 'minhas placas');
    assert.equal(v.modelo, 'GOL 1.0 Flex');
    assert.equal(v.placa, 'QWE-1R23');
  });
});

describe('busca por placa: regras de compatibilidade', () => {
  const onix = { marca: 'Chevrolet', modelo: 'ONIX HATCH LT 1.0 8V FlexPower 5p Mec.', versao: 'LT', anoModelo: 2018, ano: 2018, motor: '1.0' };
  const skus = r => r.map(p => p.sku);

  it('mostra só peças com aplicação cadastrada, com nível "confirmada"', async () => {
    const APX = carregar(BASE);
    const r = await APX.catalogo.buscarPorVeiculo(onix);
    const pastilha = r.find(p => p.sku === 'APX-FR-2001');
    assert.equal(pastilha.compat.nivel, 'confirmada');
    assert.match(pastilha.compatibilidade, /Compatível com Chevrolet Onix/);
    assert.ok(!skus(r).includes('APX-FR-1002'));          // disco do Gol não aparece
    assert.ok(!skus(r).includes('APX-SU-1002'));          // bieleta do Gol não aparece
  });

  it('motor diferente do cadastrado: não mostra; motor desconhecido: pede para conferir', async () => {
    const APX = carregar(BASE);
    const filtroOleo = 'APX-MO-1001';                     // aplicação Onix 2013–2019, motor 1.0/1.4
    assert.equal(APX.catalogo.avaliarSku(filtroOleo, { ...onix, motor: '1.8' }), null);
    const semMotor = APX.catalogo.avaliarSku(filtroOleo, { ...onix, motor: null });
    assert.equal(semMotor.nivel, 'conferir');
    assert.match(semMotor.motivos[0], /motorização/);
  });

  it('ano fora da faixa: não mostra', () => {
    const APX = carregar(BASE);
    assert.equal(APX.catalogo.avaliarSku('APX-MO-1001', { ...onix, anoModelo: 2021, ano: 2021 }), null);
  });

  it('versão: diferente não mostra; desconhecida pede para conferir', () => {
    const APX = carregar(BASE);
    APX.store.salvarProduto({ sku: 'TST-1', nome: 'Amortecedor dianteiro', fabricante: 'Cofap', categoria: 'suspensao', img: 'img/bieleta.webp', preco: 300, estoque: 2,
      aplicacoes: [{ marca: 'Chevrolet', modelo: 'ONIX', versao: 'LTZ', de: 2013, ate: 2019 }] });
    assert.equal(APX.catalogo.avaliarSku('TST-1', onix), null);                                  // é LT, não LTZ
    const r = APX.catalogo.avaliarSku('TST-1', { ...onix, modelo: 'ONIX 1.0', versao: null });
    assert.equal(r.nivel, 'conferir');
    assert.equal(APX.catalogo.avaliarSku('TST-1', { ...onix, modelo: 'ONIX HATCH LTZ 1.4', versao: 'LTZ', motor: '1.4' }).nivel, 'confirmada');
  });

  it('aplicação marcada como não confirmada avisa o cliente com a observação', () => {
    const APX = carregar(BASE);
    APX.store.salvarProduto({ sku: 'TST-2', nome: 'Coxim', fabricante: 'X', categoria: 'suspensao', img: 'img/bieleta.webp', preco: 90, estoque: 1,
      aplicacoes: [{ marca: 'Chevrolet', modelo: 'ONIX', de: 2013, ate: 2019, confirmada: false, observacao: 'confirmar se é câmbio manual' }] });
    const r = APX.catalogo.avaliarSku('TST-2', onix);
    assert.equal(r.nivel, 'conferir');
    assert.match(r.motivos.join(), /câmbio manual/);
  });

  it('peça universal aparece com aviso para conferir', () => {
    const APX = carregar(BASE);
    assert.equal(APX.catalogo.avaliarSku('APX-MO-6001', onix).nivel, 'conferir');
  });

  it('veículo sem nenhuma peça cadastrada → nenhuma peça real (só a linha ilustrativa, nunca "confirmada")', async () => {
    const APX = carregar(BASE);
    const jeep = { marca: 'Jeep', modelo: 'RENEGADE 1.8', anoModelo: 2020, ano: 2020, motor: '1.8' };
    const r = await APX.catalogo.buscarPorVeiculo(jeep);
    assert.equal(r.filter(p => !p.universal && !p.ilustrativo).length, 0);
    assert.ok(r.filter(p => p.ilustrativo).every(p => p.compat.nivel === 'conferir'));
    APX.config.catalogo.linhaIlustrativa = false;
    assert.equal((await APX.catalogo.buscarPorVeiculo(jeep)).filter(p => !p.universal).length, 0, 'com a linha desligada, lista vazia');
  });

  it('produto cadastrado no painel entra na busca; removido sai; restaurado volta', async () => {
    const APX = carregar(BASE);
    APX.store.salvarProduto({ sku: 'TST-3', nome: 'Kit embreagem', fabricante: 'LUK', categoria: 'motor', img: 'img/oleo.webp', preco: 650, estoque: 3, oem: '52032179',
      aplicacoes: [{ marca: 'Chevrolet', modelo: 'ONIX', de: 2013, ate: 2019, motor: ['1.0'] }] });
    let r = await APX.catalogo.buscarPorVeiculo(onix);
    const kit = r.find(p => p.sku === 'TST-3');
    assert.equal(kit.oem, '52032179');
    assert.match(kit.aplicacoesResumo, /Onix 2013–2019 \(1\.0\)/);
    APX.store.removerProduto('APX-FR-2001');
    r = await APX.catalogo.buscarPorVeiculo(onix);
    assert.ok(!skus(r).includes('APX-FR-2001'));
    APX.store.restaurarProduto('APX-FR-2001');
    assert.ok(APX.catalogo.obter('APX-FR-2001'));
  });

  it('edição no painel (preço/estoque) vale para a busca e o carrinho', () => {
    const APX = carregar(BASE);
    const original = APX.catalogo.obter('APX-FR-2001');
    APX.store.salvarProduto({ ...original, preco: 99.9, estoque: 1 });
    assert.equal(APX.catalogo.obter('APX-FR-2001').preco, 99.9);
    assert.equal(APX.store.disponivel('APX-FR-2001'), 1);
  });

  it('placa de demonstração traz ano de fabricação, ano modelo, versão e combustível', async () => {
    const APX = carregar(BASE);
    const v = await APX.placa.consultar('ABC1D23');
    assert.equal(v.anoFabricacao, 2017);
    assert.equal(v.anoModelo, 2018);
    assert.equal(v.versao, 'LT');
    assert.equal(v.combustivel, 'Flex');
  });
});
