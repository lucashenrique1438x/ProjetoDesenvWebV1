/* Tela: política de privacidade (#privacidade) e banner de cookies (LGPD) */
APX.views.privacidade = {
  titulo: 'Política de Privacidade',
  reativo: false,
  render(el) {
    const c = APX.store.get().consentimento;
    el.innerHTML = `
      <section class="pagina texto-legal">
        <h1>Política de Privacidade</h1>
        <p class="muted">Versão de demonstração — projeto acadêmico autoPeçasX. Última atualização: novembro de 2026.</p>

        <h2>1. Quem somos</h2>
        <p>O autoPeçasX é o canal de vendas online da loja Duauto Autopeças (SCLRN 706, Bloco B, Loja 51, Asa Norte, Brasília - DF). Para falar sobre seus dados, use o WhatsApp (61) 98416-9151.</p>

        <h2>2. Quais dados coletamos e por quê</h2>
        <table class="tabela"><thead><tr><th>Dado</th><th>Finalidade</th><th>Base legal (LGPD, art. 7º)</th></tr></thead><tbody>
          <tr><td>Nome, e-mail e celular</td><td>Identificar o pedido e avisar sobre pagamento, retirada e entrega</td><td>Execução de contrato</td></tr>
          <tr><td>Endereço</td><td>Calcular frete e entregar</td><td>Execução de contrato</td></tr>
          <tr><td>Veículos da garagem</td><td>Mostrar peças compatíveis</td><td>Execução de contrato / legítimo interesse</td></tr>
          <tr><td>E-mail para ofertas</td><td>Enviar promoções</td><td>Consentimento (opcional)</td></tr>
          <tr><td>Cookies de análise</td><td>Entender o uso do site</td><td>Consentimento (opcional)</td></tr>
        </tbody></table>
        <p><b>Não coletamos dados de cartão.</b> O pagamento é processado pelo Mercado Pago, que recebe o cartão diretamente (tokenização).</p>

        <h2>3. Com quem compartilhamos</h2>
        <p>Somente com quem é necessário para concluir a compra: Datacar (sistema da loja), Mercado Pago (pagamento), Melhor Envio (frete) e Amazon Web Services (hospedagem e e-mail). Não vendemos dados.</p>

        <h2>4. Por quanto tempo guardamos</h2>
        <p>Dados de conta: enquanto a conta existir. Dados de pedidos e fiscais: pelo prazo exigido em lei, mesmo após a exclusão da conta, de forma anonimizada quando possível.</p>

        <h2>5. Seus direitos</h2>
        <p>Você pode, a qualquer momento: acessar e copiar seus dados, corrigi-los, pedir a exclusão e revogar consentimentos. Em <a href="#conta">Minha conta › Dados e privacidade</a> você faz isso sozinho.</p>

        <h2>6. Segurança</h2>
        <p>Tráfego criptografado (HTTPS/TLS 1.2+), dados criptografados em repouso, acesso por perfis e dados pessoais mascarados nos registros do sistema.</p>

        <h2>7. Cookies</h2>
        <div class="ck-box">
          <p>Situação atual: ${c ? `essenciais <b>ativos</b> · análise <b>${c.analise ? 'permitidos' : 'recusados'}</b> (escolhido em ${APX.ui.data(c.em)})` : 'você ainda não escolheu.'}</p>
          <button class="btn btn-ghost btn-sm" id="btnCookies">Alterar preferências de cookies</button>
        </div>
      </section>`;
    el.querySelector('#btnCookies').onclick = () => APX.cookies.abrir(true);
  }
};

/* ---------------- banner de cookies ---------------- */
APX.cookies = {
  abrir(forcar = false) {
    if (!forcar && APX.store.get().consentimento) return;
    let b = document.getElementById('cookieBanner');
    if (b) b.remove();
    b = document.createElement('div');
    b.id = 'cookieBanner'; b.className = 'cookie-banner';
    b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Preferências de cookies');
    const atual = APX.store.get().consentimento;
    b.innerHTML = `
      <div>
        <b>Sua privacidade</b>
        <p>Usamos cookies essenciais para o carrinho e a sua conta funcionarem. Com a sua permissão, também usamos cookies de análise. <a href="#privacidade">Saiba mais</a></p>
        <label class="check"><input type="checkbox" checked disabled> Essenciais (sempre ativos)</label>
        <label class="check"><input type="checkbox" id="ckAnalise" ${atual?.analise ? 'checked' : ''}> Análise de uso</label>
      </div>
      <div class="cookie-acoes">
        <button class="btn btn-ghost btn-sm" data-ck="essenciais">Só essenciais</button>
        <button class="btn btn-ghost btn-sm" data-ck="salvar">Salvar escolha</button>
        <button class="btn btn-red btn-sm" data-ck="todos">Aceitar todos</button>
      </div>`;
    document.body.appendChild(b);
    b.addEventListener('click', e => {
      const k = e.target.dataset.ck; if (!k) return;
      const analise = k === 'todos' ? true : k === 'essenciais' ? false : b.querySelector('#ckAnalise').checked;
      APX.store.set({ consentimento: { essenciais: true, analise, em: new Date().toISOString() } });
      b.remove();
      APX.ui.toast('Preferências de cookies salvas');
    });
  }
};
