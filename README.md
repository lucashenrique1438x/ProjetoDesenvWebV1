# autoPeçasX — frontend

**Acesse a aplicação:** [https://projeto-desenv-web-v1.vercel.app/](https://projeto-desenv-web-v1.vercel.app/)
Documentação/Arquitetura do projeto: https://docs.google.com/document/d/1xXZTjSMgIDV00fyACa1j-Xqf3mYofCFKyfNAPARNT4I/edit?usp=sharing

E-commerce de autopeças integrado à loja física (Duauto Autopeças, Asa Norte, Brasília).
Projeto acadêmico de Desenvolvimento Web: Lucas Henrique e Filipe Batista.

## Como rodar

```bash
cp .env.example .env   # (opcional) tokens das integrações
npm start              # node server.js → http://localhost:3000
npm test               # 82 testes (regras de negócio + servidor)
```

Precisa só do **Node 18+**: o projeto não tem dependências, então nem `npm install` é necessário.
Abrir o `index.html` direto também funciona, mas aí o catálogo externo fica desligado
e algumas APIs podem ser bloqueadas por CORS.

## Visual

Layout de loja: barra superior com endereço e contatos, cabeçalho com logotipo, busca (nome, código ou referência) e carrinho,
barra de categorias (vira menu lateral no celular), banners, busca por veículo em destaque, cards das categorias,
vitrine de ofertas (promoções do painel), animação de montagem, atendimento, loja e rodapé com WhatsApp flutuante.
O conteúdo usa tema claro; cabeçalho, animação e rodapé ficam no tema escuro.

## Linha ilustrativa de peças (todas as marcas e modelos)

Para qualquer veículo escolhido na Tabela FIPE, o site completa a lista com a linha de
reposição: **freios** (pastilhas, discos, sapatas, cilindro, flexível), **suspensão** (amortecedores, batente e coifa,
coxim, bieleta, pivô, buchas, terminal, barra axial, rolamento), **motor** (filtros, velas, bobina, correias, bomba d'água,
válvula termostática, junta) e **óleos e fluidos** (óleo de motor e de câmbio, aditivo, fluido de freio e de direção).
Arquivo: `js/services/linhaVeiculoService.js`.

- O tipo de peça respeita o veículo: diesel não recebe vela nem bobina (recebe filtro diesel); elétrico não recebe óleo de motor, filtros de motor nem correia.
- Fabricantes são marcas que produzem aquele tipo de peça; **preço, estoque e código são fictícios**, calculados a partir de uma faixa de preço de mercado e ajustados pela marca do carro (popular, intermediária, premium) e pelo porte (picapes/SUVs). O mesmo carro gera sempre os mesmos valores.
- Imagens ilustrativas (`img/ilustrativas/`), com a etiqueta "Imagem e preço ilustrativos" no card e aviso na página da peça.
- A aplicação nunca aparece como confirmada: sempre "confira com a loja", com os avisos de cada tipo (ex.: sapatas só para freio a tambor; alguns motores usam corrente em vez de correia).
- Peças reais cadastradas no painel têm prioridade e aparecem primeiro; o tipo ilustrativo equivalente some.
- Para desligar: `linhaIlustrativa: false` em `js/config.js`.
- Todas as marcas e modelos vêm da Tabela FIPE (online, ou baixada com `npm run baixar-fipe`); sem internet, a busca por modelo usa a lista reserva.

## Busca de peças por veículo

1. O cliente escolhe **marca, modelo e ano** (Tabela FIPE) e clica em **Buscar peças**.
2. Pode **corrigir os dados** (motor, versão, combustível) para a lista ficar mais precisa.
3. **Peças compatíveis** com foto, nome, código interno, fabricante, OEM, aplicações (modelos e anos),
   preço, estoque, **Ver detalhes** e **Adicionar ao carrinho**. Itens de uso universal aparecem separados.
4. **Filtros**: categoria, fabricante, faixa de preço, só com estoque, posição (dianteira/traseira) e lado,
   esses dois quando algum resultado tiver a informação.

A consulta por placa foi retirada do site (v1.12). O código dela continua no projeto, sem uso pela interface
(`js/services/placaService.js` e a rota `/api/placa` do `server.js`), caso queiram reativá-la.

### Regras de compatibilidade (`js/services/catalogoService.js`)

| Situação | O que o site faz |
|---|---|
| Aplicação cadastrada bate com marca, modelo, ano modelo (e motor/versão, se a aplicação restringir) | mostra **✓ Compatível** |
| Aplicação existe, mas o veículo não tem motor/versão informados, ou a aplicação está marcada "não confirmada" | mostra **⚠ Confira a compatibilidade** com o motivo |
| Peça de uso universal (óleo, fluido) | mostra em "uso universal", com aviso para conferir |
| Motor, versão ou ano diferentes da aplicação | **não mostra** |
| Nenhuma aplicação cadastrada para o veículo | "Não encontramos peças cadastradas para este veículo" |
| Placa não identificada | "Não foi possível localizar o veículo", com opção de informar os dados |

O site não deduz compatibilidade: sem aplicação cadastrada, a peça não aparece.

### Cadastro de produtos e aplicações (Painel da loja › Produtos)

Entre como **Administrador** e abra **Painel › Produtos**. Lá dá para criar, editar e remover peças:
nome, código interno, OEM, categoria, fabricante, preço, estoque, posição, lado, foto (das imagens do site ou
enviada) e uso universal. Cada peça tem uma lista de **aplicações veiculares**: marca, modelo, versão, ano
inicial, ano final, motorização, OEM, observação e "confirmada". Uma peça pode ter quantas aplicações forem
necessárias. O que for salvo vale na hora para a busca por veículo, o carrinho e o checkout, porque usa o mesmo
cadastro, estoque e preço. Os dados ficam no navegador; em produção, nas tabelas de produtos e aplicações do
PostgreSQL.

#### Importar catálogo de um fornecedor sem exportação (ex.: portal da Rede Âncora)

A Rede Âncora não tem API pública e o portal dela só pode ser acessado por login — não dá para automatizar
essa consulta, e o portal não tem botão de exportar (CSV/Excel). O caminho é: no portal, selecione a tabela de
produtos na tela e copie (Ctrl+C); em **Painel › Produtos**, clique em **"Importar da Rede Âncora (colar da
tela)"** e cole o texto. O importador:

1. Divide o texto colado em colunas (detecta automaticamente tabulação, `;`, `,` ou 2+ espaços como separador)
   e tenta adivinhar se a primeira linha é cabeçalho.
2. Deixa você confirmar o que cada coluna significa (Nome, Código/SKU, Preço, Estoque, Fabricante, OEM), com um
   chute automático baseado no texto do cabeçalho ou no formato dos valores.
3. Mostra uma prévia linha a linha antes de importar, com o que vai ser criado, o que vai **atualizar** um
   produto existente (mesmo SKU) e o que foi **rejeitado** (sem nome ou sem preço válido) — nada é importado
   sem você conferir essa prévia.
4. Grava os produtos (nome, SKU, preço, estoque, fabricante, categoria) de uma vez.

As peças importadas entram **sem aplicação veicular** — por isso elas não aparecem na busca por veículo até você
abrir cada uma em "Editar" e cadastrar para quais veículos ela serve. Isso é propositalmente manual: a regra do
projeto é nunca inventar compatibilidade, e qual peça serve em qual carro é uma decisão que precisa de revisão
humana, não pode vir de uma importação em lote sem conferência.

## Frete pelo CEP (ViaCEP)

O CEP é consultado no **ViaCEP**, a única API usada no frete, pública e sem chave. O ViaCEP
devolve o bairro com a região administrativa entre parênteses, como `Taguatinga Norte (Taguatinga)`,
e a cidade. Com isso o site acha a região na tabela `js/data/regioesDF.js`, que traz a
distância aproximada de carro até a loja (SCLRN 706, Asa Norte), e aplica o preço:

| Distância da loja | Frete | Exemplos de região |
|---|---|---|
| até 5 km | R$ 10,00 | Asa Norte, Noroeste, setores centrais |
| de 5 a 10 km | R$ 15,00 | Asa Sul, Sudoeste, Cruzeiro, Lago Norte, SIA |
| acima de 10 km | R$ 30,00 | Guará, Taguatinga, Ceilândia, Gama, Valparaíso (GO)... |
| acima de 60 km ou fora do DF/entorno | transportadora (tabela por região do país) | Formosa, outros estados |

- As distâncias da tabela são **estimativas**: a loja pode ajustar qualquer região editando o arquivo.
- Bairro não reconhecido: usa a média (CEP 70xxx-xxx = Plano Piloto, R$ 15; demais do DF, R$ 30) e avisa na tela.
- Faixas de preço e raio de entrega própria ficam em `js/config.js` (`frete`).

## Catálogo de peças: Mercado Livre (real)

Não existe API de catálogo de autopeças gratuita sem cadastro. A Rede Âncora e as fabricantes só
liberam integração para parceiros, e o TecDoc é pago. A opção gratuita mais completa para carros
brasileiros é a **API do Mercado Livre**. Ela exige um access token, e o `server.js` guarda e renova
esse token sozinho (ver `ml.js`).

Quando o cliente escolhe o veículo, o site busca 8 tipos de peça para ele (pastilha, disco,
amortecedor, bieleta, filtros, vela, correia) e mostra os resultados no bloco **"Mais peças
encontradas"**, abaixo das peças da loja. Na busca por texto, procura o termo digitado + o carro
da garagem. Cada card tem o **preço de referência** do mercado e o botão **"Pedir na loja"**, que
abre o WhatsApp da loja com a peça e o carro, para a loja confirmar disponibilidade e preço.

### Como ligar (uma vez, ~5 minutos)

1. Com a conta do Mercado Livre da loja, crie um aplicativo em
   <https://developers.mercadolivre.com.br/devcenter> (permissão de leitura + offline_access).
   Em **URI de redirect** coloque um endereço HTTPS, por exemplo `https://www.google.com/`.
   O Mercado Livre não aceita `http://localhost`.
2. No `.env`, preencha `ML_CLIENT_ID`, `ML_CLIENT_SECRET` e `ML_REDIRECT_URI` (o mesmo do passo 1).
3. `npm start` e abra **http://localhost:3000/admin/mercadolivre**:
   - clique em **Autorizar no Mercado Livre** e permita;
   - você cai na página do redirect: copie o endereço inteiro da barra (tem `?code=TG-...`),
     cole na página e clique em **Conectar**.
4. Pronto. O token fica em `.ml-token.json` (fora do Git) e é renovado automaticamente.
   Teste em `http://localhost:3000/api/ml/busca?q=pastilha de freio onix 2018`.

A página `/admin/mercadolivre` só abre no próprio computador do servidor.

## Tabela FIPE completa no projeto

```bash
npm run baixar-fipe                    # carros: todas as marcas e modelos (~100 requisições, 1-2 min)
npm run baixar-fipe -- --tipo=todos    # carros, motos e caminhões
npm run baixar-fipe -- --anos          # também os anos de cada modelo (milhares de requisições)
```

O script grava `js/data/fipeLocal.js` e o site passa a usar esse arquivo: a busca por modelo e o
"Corrigir dados" (sugestões de marca e modelo) funcionam sem internet e sem limite diário. O selo da busca
mostra "Tabela FIPE baixada (data)".

A API FIPE gratuita permite cerca de 500 requisições por dia (1.000 com token gratuito em fipe.api.br,
em `FIPE_TOKEN` no `.env`). Marcas e modelos cabem num dia. Com `--anos` o limite acaba no meio: o script
salva o progresso e **continua de onde parou** quando você rodar o mesmo comando no dia seguinte. Enquanto
isso, os anos que faltam vêm da API online.

## O que o site faz

| Funcionalidade (seção 2.2 do documento) | Onde |
|---|---|
| Animação de montagem das peças no scroll | `js/montagem.js` |
| Busca por veículo (API FIPE) ou por nome/código | `js/app.js` |
| Garagem: salvar veículos e ver "serve no seu carro" no site todo | `js/store.js`, `js/app.js` |
| Página de detalhe com aplicações e "quem leva também leva" | `js/views/produto.js` |
| Carrinho com estoque por unidade | `js/views/carrinho.js` |
| Checkout: dados, retirada na loja ou entrega (CEP), Pix/cartão/boleto | `js/views/checkout.js` |
| Pedido: Pix copia e cola + QR, linha de boleto, linha do tempo de status | `js/views/pedido.js` |
| Conta: perfis (cliente, oficina, atendente, admin), pedidos, garagem, LGPD | `js/views/conta.js` |
| Painel da loja: pedidos, promoções, relatórios, estoque, integrações | `js/views/admin.js` |
| Política de privacidade e consentimento de cookies | `js/views/privacidade.js` |

### Para demonstrar na apresentação

1. Escolha um carro (ex.: Chevrolet Onix 2018), salve na garagem e adicione peças.
2. Finalize no Pix. O pedido fica "Aguardando pagamento".
3. Em **outra aba**, entre como **Administrador** e abra o Painel. O pedido aparece lá.
4. Clique em *Confirmar pagamento › Separar › Pronto p/ retirada*: a aba do cliente
   atualiza sozinha (as abas se sincronizam pelo `localStorage`).
5. Crie uma promoção no painel e veja os preços mudarem na vitrine.
6. Entre como **Oficina**: o desconto profissional de 10% aparece em todos os preços.
7. Abra "Ver eventos do sistema" no pedido: são os eventos da fila (seção 5.3).

Para começar do zero: Painel › Integrações › *Restaurar dados iniciais*.

## Integrações

| Serviço | Situação | Arquivo |
|---|---|---|
| **API FIPE** (marcas, modelos, anos, valor) | **Real**, pública. ~500 req/dia por IP sem token; ou a tabela baixada com `npm run baixar-fipe` | `js/services/fipeService.js`, `scripts/baixar-fipe.js` |
| **ViaCEP** (endereço e base do frete) | **Real**, pública, sem chave | `js/services/cepService.js` |
| QR code do Pix | **Real** (biblioteca qrcodejs via cdnjs) | `js/views/pedido.js` |
| Catálogo de peças | **Real**: Mercado Livre via `server.js` (token do `.env`). Catálogo da loja: local de demonstração (Rede Âncora quando liberarem API) | `ml.js`, `js/services/catalogoService.js` |
| Consulta de placa | Retirada do site (código mantido sem uso) | `js/services/placaService.js`, `server.js` |
| Mercado Pago (pagamento) | Simulado: Pix BR Code válido com chave fictícia, botão "simular pagamento" | `js/services/pagamentoService.js` |
| Frete | Região do endereço do ViaCEP → distância da tabela → faixa de preço | `js/services/freteService.js`, `js/data/regioesDF.js` |
| Datacar (estoque) | Simulado: estoque do catálogo menos as reservas | `js/store.js` |

Cada integração simulada tem a **mesma interface** que a real terá. Para ligar a de verdade,
basta trocar a implementação daquele arquivo (ou apontar para o backend). As outras telas não mudam.
Isso é a camada anticorrupção da ADR-002.

**Cartão:** o site **não pede dados de cartão**. Na versão final o cartão é digitado no formulário
seguro do Mercado Pago (tokenização, ADR-003). Na demonstração, o pagamento é aprovado sem dados.

**Login:** não há senha. Escolhe-se um perfil para demonstrar o controle de acesso (RBAC, seção 6.1).
Em produção: JWT + refresh token, e 2FA para administradores.

## Arquitetura do frontend

```
index.html                 cabeçalho, página inicial e contêiner das telas (#view)
css/style.css
img/                       peças recortadas + logo Rede Âncora
js/config.js               URLs, token opcional da FIPE, dados da loja
js/data/                   catálogo de demonstração, ícones, veículos reserva
img/ilustrativas/          desenhos ilustrativos das peças da linha por veículo
js/services/               integrações e regras de negócio (sem DOM, testáveis)
  http.js                  fetch com timeout + cache (sessionStorage)
  precos.js                promoções, desconto oficina, Pix, parcelas
  pedidoService.js         máquina de estados do pedido + eventos
  linhaVeiculoService.js   linha ilustrativa de peças para qualquer veículo
js/store.js                estado (carrinho, garagem, pedidos...) no localStorage
js/router.js               navegação por hash (#carrinho, #produto-APX-FR-1001...)
js/home.js                 cabeçalho, menu de categorias, banners e ofertas da página inicial
js/ui.js                   utilitários de interface (preço, toast, escape de HTML)
js/views/                  uma tela por arquivo (adminProdutos.js = cadastro de peças e aplicações)
js/app.js                  busca na página inicial
js/main.js                 inicialização
server.js                  servidor: arquivos, /api/placa, /api/ml/busca, /api/proxy
scripts/baixar-fipe.js     baixa a Tabela FIPE para js/data/fipeLocal.js
ml.js                      integração Mercado Livre (OAuth, renovação de token, busca)
tests/                     testes com node:test
```

### Migração para Next.js (seção 4.1)

A separação já segue o que o Next.js pede:

- `js/services/*` → `src/lib/services/*.ts` (só adicionar tipos)
- `js/store.js` → store do Zustand (`create()` com `persist`)
- `js/views/*` → `src/app/<rota>/page.tsx` (`/produto/[sku]`, `/carrinho`, `/checkout`, `/pedido/[numero]`, `/conta`, `/admin`)
- `tests/*.test.js` → Jest (a sintaxe `describe/it/assert` é praticamente a mesma)

## Acessibilidade e SEO

- Link "pular para o conteúdo", foco no título a cada troca de tela, `aria-live` nos resultados
- Navegação por teclado (cards de categoria, abas e botões), foco visível
- Animação desativada com `prefers-reduced-motion`
- Metatags, Open Graph, dados estruturados `AutoPartsStore` e `Product` (schema.org)
- Escape de todo texto vindo de APIs/usuário antes de ir para o HTML (XSS — seção 6.4)

## Publicação na Vercel (frontend + APIs)

O projeto mantém o servidor HTTP para execução local (`npm start`) e expõe as mesmas rotas de API por uma Vercel Function em `api/[...path].js`. Os arquivos `index.html`, `css/`, `js/` e `img/` são servidos diretamente como arquivos estáticos pela Vercel.

1. Envie `api/[...path].js`, `vercel.json` e a alteração de `server.js` para o GitHub.
2. Na Vercel, use **Framework Preset: Other**, **Root Directory: `./`**, **Build Command: vazio** e **Output Directory: `.`**.
3. Faça um novo deployment. Teste `https://SEU-DOMINIO/` e `https://SEU-DOMINIO/api/health`.
4. Para consulta de placa, cadastre `CONSULTADEPLACA_KEY` nas Environment Variables da Vercel e faça redeploy.

**Atenção — Mercado Livre:** a integração atual salva e renova o token em `.ml-token.json` e a tela de autorização foi projetada para localhost. O filesystem de uma Vercel Function não é armazenamento persistente, portanto a conexão OAuth do Mercado Livre ainda exige adaptar o callback e guardar tokens em armazenamento persistente (por exemplo, Vercel KV/Postgres). Não configure credenciais do Mercado Livre esperando que o fluxo atual funcione na Vercel.
