/* =========================================================
   pagamentoService — SIMULAÇÃO do gateway (Mercado Pago, ADR-003).
   Nenhum dado de cartão é digitado nem passa por este site: na
   versão real o cartão é preenchido no formulário seguro do
   gateway (tokenização) e a confirmação chega por webhook.
   Aqui a confirmação é disparada por um botão "simular".
   ========================================================= */
window.APX = window.APX || {};

APX.pagamento = (() => {
  /* ---- Pix "copia e cola" no padrão BR Code (EMV), com chave de demonstração ---- */
  const campo = (id, valor) => id + String(valor.length).padStart(2, '0') + valor;

  function crc16(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  function pixCopiaCola({ valor, txid }) {
    const conta = campo('00', 'br.gov.bcb.pix') + campo('01', 'demo@autopecasx.example') + campo('02', 'Pedido autoPecasX (DEMO)');
    const corpo =
      campo('00', '01') +
      campo('26', conta) +
      campo('52', '0000') +
      campo('53', '986') +
      campo('54', valor.toFixed(2)) +
      campo('58', 'BR') +
      campo('59', 'AUTOPECASX DEMO') +
      campo('60', 'BRASILIA') +
      campo('62', campo('05', txid.slice(0, 25))) +
      '6304';
    return corpo + crc16(corpo);
  }

  function boletoLinha(numero, valor) {
    // linha digitável fictícia (47 dígitos) — apenas para demonstração
    const base = ('00190' + String(numero).padStart(10, '0') + String(Math.round(valor * 100)).padStart(10, '0')).padEnd(47, '7');
    const d = base.slice(0, 47);
    return `${d.slice(0, 5)}.${d.slice(5, 10)} ${d.slice(10, 15)}.${d.slice(15, 21)} ${d.slice(21, 26)}.${d.slice(26, 32)} ${d[32]} ${d.slice(33)}`;
  }

  function iniciar(metodo, { numero, total, parcelas = 1 }) {
    const txid = `APX${numero}${Date.now().toString(36).toUpperCase()}`;
    if (metodo === 'pix') {
      return { metodo, status: 'pendente', txid, copiaCola: pixCopiaCola({ valor: total, txid }), expiraEm: new Date(Date.now() + 30 * 60e3).toISOString() };
    }
    if (metodo === 'boleto') {
      const venc = new Date(Date.now() + 3 * 864e5);
      return { metodo, status: 'pendente', txid, linha: boletoLinha(numero, total), vencimento: venc.toISOString() };
    }
    if (metodo === 'cartao') {
      // simula a tokenização + aprovação imediata do gateway
      return { metodo, status: 'aprovado', txid, parcelas, token: 'tok_demo_' + Math.random().toString(36).slice(2, 10) };
    }
    throw new Error('Forma de pagamento desconhecida');
  }

  return { iniciar, pixCopiaCola, crc16 };
})();
