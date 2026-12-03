/* =========================================================
   autoPeçasX — configuração central
   Troque aqui URLs, tokens e dados da loja. Nenhuma chave
   secreta deve ficar no frontend: tokens privados (Rede Âncora,
   Datacar, Melhor Envio) vão no backend (NestJS), conforme a
   seção 6.3 do documento de arquitetura.
   ========================================================= */
window.APX = window.APX || {};

APX.config = {
  // API FIPE (marcas, modelos e anos de veículos brasileiros).
  // Pública, sem chave: ~500 requisições/24h por IP.
  // Com token gratuito (fipe.api.br/register) o limite sobe.
  fipe: {
    bases: [
      'https://fipe.parallelum.com.br/api/v2',
      'https://parallelum.com.br/fipe/api/v2',
      'https://fipe.api.br/api/v2'
    ],
    token: '',            // opcional: X-Subscription-Token
    tipo: 'cars',         // cars | motorcycles | trucks
    timeoutMs: 7000
  },

  // CEP: 4 APIs públicas e sem chave, tentadas nesta ordem. Se uma cair, a próxima responde.
  cep: {
    provedores: [
      { nome: 'ViaCEP',     url: 'https://viacep.com.br/ws/{cep}/json/' },
      { nome: 'BrasilAPI',  url: 'https://brasilapi.com.br/api/cep/v1/{cep}' },
      { nome: 'OpenCEP',    url: 'https://opencep.com/v1/{cep}' },
      { nome: 'AwesomeAPI', url: 'https://cep.awesomeapi.com.br/json/{cep}' }
    ],
    timeoutMs: 5000
  },

  // Catálogo: enquanto não houver credencial da Rede Âncora,
  // o adaptador usa o catálogo local de demonstração (js/data/catalogo.js).
  catalogo: {
    fonte: 'local',
    // linha ilustrativa de peças para qualquer veículo (preço/código fictícios) — false para desligar
    linhaIlustrativa: true,       // 'local' | 'api'
    apiBase: '/api/catalogo' // endpoint do backend autoPeçasX que fala com a Rede Âncora
  },

  // Catálogo externo: Mercado Livre, consultado pelo server.js (token no servidor)
  catalogoExterno: {
    endpoint: '/api/ml/busca'
  },

  // Consulta de placa: feita pelo server.js (o token do provedor fica no servidor).
  // Sem servidor rodando, o site usa as placas de demonstração.
  placa: {
    usarServidor: true,
    endpoint: '/api/placa/{placa}'
  },

  // Frete por distância da loja (entrega própria).
  // A distância vem da região do endereço do ViaCEP (tabela em js/data/regioesDF.js).
  frete: {
    faixas: [
      { ateKm: 5, valor: 10 },
      { ateKm: 10, valor: 15 },
      { ateKm: Infinity, valor: 30 }   // acima de 10 km
    ],
    raioMaxKm: 60,                     // além disso: transportadora (tabela por região)
    prazoEntregaPropria: 'no mesmo dia (pedidos até 15h) ou no próximo dia útil'
  },

  // Quando o site roda pelo server.js, chamadas bloqueadas por CORS passam pelo proxy dele
  proxy: '/api/proxy?url=',

  loja: {
    nome: 'Duauto Autopeças — Asa Norte',
    uf: 'DF',
    cep: '70740-512',
    endereco: 'SCLRN 706, Bloco B, Loja 51 - Asa Norte, Brasília - DF, 70740-512',
    googleMapsCid: '7034646684554303257', // ficha da Duauto no Google Maps (link do Perfil da Empresa)
    whatsapp: '5561984169151',
    telefone: '(61) 3962-2422'
  }
};
