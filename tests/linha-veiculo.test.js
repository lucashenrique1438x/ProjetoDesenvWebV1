/* Linha ilustrativa de peças por veículo (preço/código fictícios, aplicação sempre "conferir") */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { carregar, BASE } = require('./carregar');

const onix = { marca: 'Chevrolet', modelo: 'ONIX HATCH LT 1.0 8V FlexPower 5p Mec.', versao: 'LT', anoModelo: 2018, ano: 2018, motor: '1.0' };
const s10 = { marca: 'Chevrolet', modelo: 'S10 2.8 4x4 CD 16V Turbo Diesel', anoModelo: 2020, ano: 2020 };
const bmw = { marca: 'BMW', modelo: '320i 2.0 Turbo ActiveFlex', anoModelo: 2021, ano: 2021 };
const fusca = { marca: 'VW - VolksWagen', modelo: 'Fusca 1300', anoModelo: 1980, ano: 1980 };
const eletrico = { marca: 'BYD', modelo: 'DOLPHIN Elétrico', anoModelo: 2024, ano: 2024 };

describe('linha ilustrativa por veículo', () => {
  it('cobre freios, suspensão, motor, óleos e fluidos para qualquer marca e modelo', () => {
    const APX = carregar(BASE);
    for (const v of [onix, s10, bmw, fusca]) {
      const cats = new Set(APX.linha.gerar(v).map(p => p.categoria));
      assert.deepEqual([...cats].sort(), ['fluidos', 'freios', 'motor', 'suspensao'], v.modelo);
    }
  });
  it('respeita o combustível: diesel sem vela/bobina e com filtro diesel; elétrico sem peças de motor a combustão', () => {
    const APX = carregar(BASE);
    const tipos = v => APX.linha.gerar(v).map(p => p.tipo);
    assert.ok(!tipos(s10).includes('VEL') && !tipos(s10).includes('BOB') && tipos(s10).includes('FDS'));
    assert.ok(tipos(onix).includes('VEL') && !tipos(onix).includes('FDS'));
    const ev = tipos(eletrico);
    for (const t of ['FOL', 'FAR', 'VEL', 'KCD', 'OLM']) assert.ok(!ev.includes(t), t);
    assert.ok(ev.includes('PAD') && ev.includes('AMD') && ev.includes('FFR'));
  });
  it('código, preço e estoque são estáveis para o mesmo veículo', () => {
    const APX = carregar(BASE);
    assert.equal(JSON.stringify(APX.linha.gerar(onix)), JSON.stringify(APX.linha.gerar(onix)));
    const a = APX.linha.gerar(onix).find(p => p.tipo === 'PAD'), b = APX.linha.gerar(s10).find(p => p.tipo === 'PAD');
    assert.notEqual(a.sku, b.sku);
  });
  it('preço segue a faixa de mercado do tipo de peça, maior em marca premium e picape', () => {
    const APX = carregar(BASE);
    const preco = (v, t) => APX.linha.gerar(v).find(p => p.tipo === t).preco;
    const filtro = preco(onix, 'FOL'), amort = preco(onix, 'AMD');
    assert.ok(filtro >= 25 && filtro <= 36, `filtro ${filtro}`);
    assert.ok(amort >= 440 && amort <= 545, `amortecedor ${amort}`);
    assert.ok(preco(bmw, 'PAD') > preco(onix, 'PAD') * 1.8);
    assert.ok(preco(s10, 'AMD') > amort);
    assert.ok(APX.linha.gerar(onix).every(p => /\.90$/.test(p.preco.toFixed(2))), 'preço termina em ,90');
  });
  it('nunca sai como aplicação confirmada e o aviso diz que é ilustrativo', () => {
    const APX = carregar(BASE);
    for (const g of APX.linha.gerar(onix)) {
      const c = APX.catalogo.avaliar(g, onix);
      assert.equal(c.nivel, 'conferir');
      assert.match(c.motivos.join(' '), /ilustrativo/);
    }
  });
  it('peça real cadastrada tem prioridade: o tipo ilustrativo correspondente some', async () => {
    const APX = carregar(BASE);
    const r = await APX.catalogo.buscarPorVeiculo(onix);
    const reais = r.filter(p => !p.ilustrativo);
    assert.ok(reais.some(p => p.sku === 'APX-FR-2001'), 'pastilha real do Onix');
    assert.ok(!r.some(p => p.ilustrativo && p.sku.startsWith('GEN-PAD')), 'não repete pastilha dianteira');
    assert.ok(r.some(p => p.ilustrativo && p.sku.startsWith('GEN-AMD')), 'completa com amortecedor');
    assert.ok(r.findIndex(p => p.ilustrativo) > r.findIndex(p => !p.ilustrativo), 'reais primeiro');
  });
  it('peça ilustrativa vai para o carrinho e vira pedido', async () => {
    const APX = carregar(BASE);
    const r = await APX.catalogo.buscarPorVeiculo(s10);
    const amort = r.find(p => p.ilustrativo && p.sku.startsWith('GEN-AMD'));
    assert.ok(APX.catalogo.obter(amort.sku), 'achado pelo código depois de exibido');
    assert.ok(APX.store.disponivel(amort.sku) > 0);
    APX.store.adicionar(amort.sku, 1);
    const p = APX.pedidos.criar({ cliente: { nome: 'Ana', email: 'a@x.com', telefone: '61999999999' }, itens: APX.store.get().carrinho, entrega: { tipo: 'retirada', frete: 0 }, metodo: 'boleto' });
    assert.equal(p.totais.subtotal, amort.preco);
  });
});
