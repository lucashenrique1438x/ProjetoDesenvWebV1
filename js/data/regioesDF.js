/* =========================================================
   Distância aproximada (de carro) da loja — SCLRN 706, Asa Norte —
   até cada região do DF e cidades do entorno.

   O ViaCEP devolve o bairro com a região administrativa entre
   parênteses, ex.: "Taguatinga Norte (Taguatinga)",
   "Jardins Mangueiral (Jardim Botânico)". O freteService procura
   as palavras-chave abaixo no bairro e no logradouro.

   Valores em km, estimados pelo trajeto usual. Ajuste à vontade:
   a loja conhece melhor do que ninguém o tempo real de entrega.
   A ordem importa: entradas mais específicas vêm primeiro
   (ex.: "Riacho Fundo II" antes de "Riacho Fundo").
   ========================================================= */
window.APX = window.APX || {};
APX.dados = APX.dados || {};

APX.dados.regioesDF = [
  // ---- Plano Piloto e arredores ----
  { regiao: 'Asa Norte',                  km: 3,  chaves: ['asa norte', 'scln', 'sclrn', 'sqn', 'cln', 'crn', 'shcgn', 'sgan', 'sepn', 'setor de grandes areas norte'] },
  { regiao: 'Noroeste',                   km: 4,  chaves: ['noroeste', 'sqnw', 'clnw', 'cnw'] },
  { regiao: 'Zona Central',               km: 5,  chaves: ['zona central', 'scn', 'sbn', 'sdn', 'shn', 'scs', 'sbs', 'sds', 'shs', 'srtvn', 'srtvs', 'setor comercial sul', 'setor bancario'] },
  { regiao: 'Esplanada dos Ministérios',  km: 6,  chaves: ['zona civico', 'esplanada', 'praca dos tres poderes'] },
  { regiao: 'Cruzeiro',                   km: 7,  chaves: ['cruzeiro'] },
  { regiao: 'Vila Planalto',              km: 8,  chaves: ['vila planalto'] },
  { regiao: 'Asa Sul',                    km: 8,  chaves: ['asa sul', 'sqs', 'cls', 'crs', 'shcgs', 'sgas', 'seps', 'setor de grandes areas sul'] },
  { regiao: 'Sudoeste',                   km: 8,  chaves: ['sudoeste', 'sqsw', 'clsw', 'crsw'] },
  { regiao: 'Granja do Torto',            km: 9,  chaves: ['granja do torto'] },
  { regiao: 'Lago Norte',                 km: 9,  chaves: ['lago norte', 'shin', 'shtq', 'taquari'] },
  { regiao: 'Octogonal',                  km: 10, chaves: ['octogonal', 'aos ', 'aos-'] },
  { regiao: 'SIA',                        km: 10, chaves: ['sia', 'setor de industria e abastecimento', 'sof'] },
  { regiao: 'Varjão',                     km: 11, chaves: ['varjao'] },
  { regiao: 'Lago Sul',                   km: 15, chaves: ['lago sul', 'shis'] },
  { regiao: 'SCIA / Estrutural',          km: 15, chaves: ['estrutural', 'scia'] },
  { regiao: 'Guará',                      km: 14, chaves: ['guara'] },
  { regiao: 'Candangolândia',             km: 16, chaves: ['candangolandia'] },
  { regiao: 'Núcleo Bandeirante',         km: 17, chaves: ['nucleo bandeirante'] },
  { regiao: 'Vicente Pires',              km: 17, chaves: ['vicente pires'] },
  { regiao: 'Park Way',                   km: 20, chaves: ['park way', 'smpw'] },
  { regiao: 'Paranoá',                    km: 20, chaves: ['paranoa'] },
  { regiao: 'Águas Claras',               km: 21, chaves: ['aguas claras'] },
  { regiao: 'Riacho Fundo II',            km: 26, chaves: ['riacho fundo ii', 'riacho fundo 2'] },
  { regiao: 'Riacho Fundo',               km: 22, chaves: ['riacho fundo'] },
  { regiao: 'Arniqueira',                 km: 22, chaves: ['arniqueira'] },
  { regiao: 'Taguatinga',                 km: 22, chaves: ['taguatinga'] },
  { regiao: 'Itapoã',                     km: 22, chaves: ['itapoa'] },
  { regiao: 'Jardim Botânico',            km: 23, chaves: ['jardim botanico', 'mangueiral'] },
  { regiao: 'Sobradinho II',              km: 26, chaves: ['sobradinho ii', 'sobradinho 2'] },
  { regiao: 'Sobradinho',                 km: 23, chaves: ['sobradinho'] },
  { regiao: 'Ceilândia (Sol Nascente/Pôr do Sol)', km: 32, chaves: ['sol nascente', 'por do sol'] },
  { regiao: 'Ceilândia',                  km: 28, chaves: ['ceilandia'] },
  { regiao: 'São Sebastião',              km: 28, chaves: ['sao sebastiao'] },
  { regiao: 'Samambaia',                  km: 30, chaves: ['samambaia'] },
  { regiao: 'Recanto das Emas',           km: 32, chaves: ['recanto das emas'] },
  { regiao: 'Santa Maria',                km: 32, chaves: ['santa maria'] },
  { regiao: 'Fercal',                     km: 33, chaves: ['fercal'] },
  { regiao: 'Gama',                       km: 36, chaves: ['gama'] },
  { regiao: 'Planaltina',                 km: 42, chaves: ['planaltina', 'arapoanga', 'mestre darmas', 'vale do amanhecer'] },
  { regiao: 'Brazlândia',                 km: 47, chaves: ['brazlandia'] }
];

// Cidades de Goiás no entorno (o ViaCEP devolve o nome em "localidade")
APX.dados.entornoGO = [
  { cidade: 'Valparaíso de Goiás', km: 38 },
  { cidade: 'Novo Gama', km: 42 },
  { cidade: 'Cidade Ocidental', km: 45 },
  { cidade: 'Planaltina', km: 48 },             // Planaltina de Goiás
  { cidade: 'Águas Lindas de Goiás', km: 50 },
  { cidade: 'Santo Antônio do Descoberto', km: 50 },
  { cidade: 'Luziânia', km: 58 },
  { cidade: 'Padre Bernardo', km: 70 },
  { cidade: 'Formosa', km: 80 }
];
