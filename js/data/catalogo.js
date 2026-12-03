/* =========================================================
   CATÁLOGO DE DEMONSTRAÇÃO
   Preços, códigos e estoques são fictícios. Em produção estes
   dados vêm da Rede Âncora (catálogo e compatibilidade) e do
   Datacar (preço e estoque), via backend — ver ADR-002.

   aplicacoes: lista de veículos compatíveis
     marca  — como aparece na FIPE (sem prefixo "GM -"/"VW -")
     modelo — família do modelo (é buscada dentro do nome FIPE)
     de/ate — faixa de anos
     motor  — motorizações aceitas (vazio = todas)
     versao — versão específica (ex.: 'LT'), opcional
     oem    — código original da montadora, opcional
     confirmada: false + observacao — aplicação que o cliente deve conferir
   universal: true = serve para qualquer veículo (óleo, fluido...)
   posicao: 'dianteira' | 'traseira' · lado: 'direito' | 'esquerdo' (quando aplicável)
   oem: código original (OEM) da peça, quando houver.
   Novos produtos e aplicações são cadastrados no Painel da loja › Produtos.
   ========================================================= */
window.APX = window.APX || {};
APX.dados = APX.dados || {};

APX.dados.catalogo = [
  // ------------------------- FREIOS -------------------------
  { sku:'APX-FR-1001', nome:'Disco de freio dianteiro ventilado (par)', fabricante:'Fremax', posicao:'dianteira', categoria:'freios', img:'img/disco.webp', preco:289.90, estoque:7,
    aplicacoes:[{marca:'Chevrolet',modelo:'ONIX',de:2013,ate:2026,motor:['1.0','1.4']},{marca:'Chevrolet',modelo:'PRISMA',de:2013,ate:2019,motor:['1.0','1.4']}] },
  { sku:'APX-FR-1002', nome:'Disco de freio dianteiro sólido (par)', fabricante:'Hipper Freios', posicao:'dianteira', categoria:'freios', img:'img/disco.webp', preco:219.90, estoque:5,
    aplicacoes:[{marca:'Volkswagen',modelo:'GOL',de:2008,ate:2023},{marca:'Volkswagen',modelo:'VOYAGE',de:2009,ate:2023},{marca:'Volkswagen',modelo:'FOX',de:2004,ate:2021}] },
  { sku:'APX-FR-1003', nome:'Disco de freio dianteiro ventilado (par)', fabricante:'Fremax', posicao:'dianteira', categoria:'freios', img:'img/disco.webp', preco:349.90, estoque:3,
    aplicacoes:[{marca:'Volkswagen',modelo:'POLO',de:2018,ate:2026},{marca:'Volkswagen',modelo:'VIRTUS',de:2018,ate:2026},{marca:'Volkswagen',modelo:'T-CROSS',de:2019,ate:2026}] },
  { sku:'APX-FR-1004', nome:'Disco de freio dianteiro (par)', fabricante:'Fremax', posicao:'dianteira', categoria:'freios', img:'img/disco.webp', preco:269.90, estoque:4,
    aplicacoes:[{marca:'Hyundai',modelo:'HB20',de:2013,ate:2026},{marca:'Fiat',modelo:'ARGO',de:2018,ate:2026},{marca:'Fiat',modelo:'CRONOS',de:2018,ate:2026}] },
  { sku:'APX-FR-2001', nome:'Jogo de pastilhas de freio dianteiras', fabricante:'Cobreq', posicao:'dianteira', categoria:'freios', img:'img/pastilhas.webp', preco:119.90, estoque:14,
    aplicacoes:[{marca:'Chevrolet',modelo:'ONIX',de:2013,ate:2026},{marca:'Chevrolet',modelo:'PRISMA',de:2013,ate:2019},{marca:'Chevrolet',modelo:'COBALT',de:2012,ate:2019}] },
  { sku:'APX-FR-2002', nome:'Jogo de pastilhas de freio dianteiras', fabricante:'Fras-le', posicao:'dianteira', categoria:'freios', img:'img/pastilhas.webp', preco:109.90, estoque:11,
    aplicacoes:[{marca:'Volkswagen',modelo:'GOL',de:2008,ate:2023},{marca:'Volkswagen',modelo:'VOYAGE',de:2009,ate:2023},{marca:'Volkswagen',modelo:'FOX',de:2004,ate:2021},{marca:'Volkswagen',modelo:'UP',de:2014,ate:2021}] },
  { sku:'APX-FR-2003', nome:'Jogo de pastilhas de freio dianteiras', fabricante:'Bosch', posicao:'dianteira', categoria:'freios', img:'img/pastilhas.webp', preco:149.90, estoque:9,
    aplicacoes:[{marca:'Hyundai',modelo:'HB20',de:2013,ate:2026},{marca:'Hyundai',modelo:'CRETA',de:2017,ate:2026},{marca:'Fiat',modelo:'ARGO',de:2018,ate:2026},{marca:'Fiat',modelo:'MOBI',de:2017,ate:2026}] },
  { sku:'APX-FR-2004', nome:'Jogo de pastilhas de freio dianteiras', fabricante:'Cobreq', posicao:'dianteira', categoria:'freios', img:'img/pastilhas.webp', preco:134.90, estoque:6,
    aplicacoes:[{marca:'Toyota',modelo:'COROLLA',de:2009,ate:2026},{marca:'Toyota',modelo:'YARIS',de:2018,ate:2026},{marca:'Honda',modelo:'CIVIC',de:2007,ate:2021},{marca:'Honda',modelo:'FIT',de:2009,ate:2021}] },
  { sku:'APX-FR-2005', nome:'Jogo de pastilhas de freio dianteiras', fabricante:'Fras-le', posicao:'dianteira', categoria:'freios', img:'img/pastilhas.webp', preco:124.90, estoque:8,
    aplicacoes:[{marca:'Renault',modelo:'SANDERO',de:2008,ate:2026},{marca:'Renault',modelo:'LOGAN',de:2008,ate:2026},{marca:'Renault',modelo:'KWID',de:2018,ate:2026},{marca:'Ford',modelo:'KA',de:2015,ate:2021}] },
  { sku:'APX-FR-3001', nome:'Fluido de freio DOT 4 — 500 ml', fabricante:'Bosch', categoria:'fluidos', img:'img/oleo.webp', preco:39.90, estoque:32, universal:true, aplicacoes:[] },

  // ----------------------- SUSPENSÃO ------------------------
  { sku:'APX-SU-1001', nome:'Bieleta da barra estabilizadora dianteira', fabricante:'Nakata', posicao:'dianteira', categoria:'suspensao', img:'img/bieleta.webp', preco:79.90, estoque:12,
    aplicacoes:[{marca:'Chevrolet',modelo:'ONIX',de:2013,ate:2026},{marca:'Chevrolet',modelo:'PRISMA',de:2013,ate:2019},{marca:'Chevrolet',modelo:'SPIN',de:2013,ate:2026}] },
  { sku:'APX-SU-1002', nome:'Bieleta da barra estabilizadora dianteira', fabricante:'Viemar', posicao:'dianteira', categoria:'suspensao', img:'img/bieleta.webp', preco:69.90, estoque:10,
    aplicacoes:[{marca:'Volkswagen',modelo:'GOL',de:2008,ate:2023},{marca:'Volkswagen',modelo:'FOX',de:2004,ate:2021},{marca:'Volkswagen',modelo:'POLO',de:2003,ate:2026},{marca:'Volkswagen',modelo:'VIRTUS',de:2018,ate:2026}] },
  { sku:'APX-SU-1003', nome:'Bieleta da barra estabilizadora dianteira', fabricante:'Nakata', posicao:'dianteira', categoria:'suspensao', img:'img/bieleta.webp', preco:84.90, estoque:7,
    aplicacoes:[{marca:'Hyundai',modelo:'HB20',de:2013,ate:2026},{marca:'Hyundai',modelo:'CRETA',de:2017,ate:2026},{marca:'Fiat',modelo:'ARGO',de:2018,ate:2026},{marca:'Fiat',modelo:'STRADA',de:2021,ate:2026}] },
  { sku:'APX-SU-1004', nome:'Bieleta da barra estabilizadora dianteira', fabricante:'Viemar', posicao:'dianteira', categoria:'suspensao', img:'img/bieleta.webp', preco:89.90, estoque:5,
    aplicacoes:[{marca:'Toyota',modelo:'COROLLA',de:2009,ate:2026},{marca:'Toyota',modelo:'ETIOS',de:2013,ate:2021},{marca:'Honda',modelo:'CIVIC',de:2007,ate:2021},{marca:'Honda',modelo:'HR-V',de:2015,ate:2026}] },
  { sku:'APX-SU-1005', nome:'Bieleta da barra estabilizadora dianteira', fabricante:'Nakata', posicao:'dianteira', categoria:'suspensao', img:'img/bieleta.webp', preco:74.90, estoque:9,
    aplicacoes:[{marca:'Renault',modelo:'SANDERO',de:2008,ate:2026},{marca:'Renault',modelo:'LOGAN',de:2008,ate:2026},{marca:'Renault',modelo:'DUSTER',de:2012,ate:2026},{marca:'Ford',modelo:'KA',de:2015,ate:2021},{marca:'Ford',modelo:'ECOSPORT',de:2013,ate:2021}] },

  // ------------------------- MOTOR --------------------------
  { sku:'APX-MO-1001', nome:'Filtro de óleo', fabricante:'Tecfil', categoria:'motor', img:'img/filtro-oleo.webp', preco:29.90, estoque:40,
    aplicacoes:[{marca:'Chevrolet',modelo:'ONIX',de:2013,ate:2019,motor:['1.0','1.4']},{marca:'Chevrolet',modelo:'PRISMA',de:2013,ate:2019},{marca:'Chevrolet',modelo:'COBALT',de:2012,ate:2019}] },
  { sku:'APX-MO-1002', nome:'Filtro de óleo', fabricante:'Mann-Filter', categoria:'motor', img:'img/filtro-oleo.webp', preco:39.90, estoque:22,
    aplicacoes:[{marca:'Chevrolet',modelo:'ONIX',de:2020,ate:2026},{marca:'Chevrolet',modelo:'TRACKER',de:2021,ate:2026}] },
  { sku:'APX-MO-1003', nome:'Filtro de óleo', fabricante:'Tecfil', categoria:'motor', img:'img/filtro-oleo.webp', preco:27.90, estoque:35,
    aplicacoes:[{marca:'Volkswagen',modelo:'GOL',de:2008,ate:2023},{marca:'Volkswagen',modelo:'VOYAGE',de:2009,ate:2023},{marca:'Volkswagen',modelo:'FOX',de:2004,ate:2021},{marca:'Volkswagen',modelo:'UP',de:2014,ate:2021}] },
  { sku:'APX-MO-1004', nome:'Filtro de óleo', fabricante:'Wega', categoria:'motor', img:'img/filtro-oleo.webp', preco:31.90, estoque:28,
    aplicacoes:[{marca:'Hyundai',modelo:'HB20',de:2013,ate:2026},{marca:'Hyundai',modelo:'CRETA',de:2017,ate:2026},{marca:'Fiat',modelo:'ARGO',de:2018,ate:2026},{marca:'Fiat',modelo:'MOBI',de:2017,ate:2026},{marca:'Fiat',modelo:'UNO',de:2010,ate:2021}] },
  { sku:'APX-MO-1005', nome:'Filtro de óleo', fabricante:'Mann-Filter', categoria:'motor', img:'img/filtro-oleo.webp', preco:36.90, estoque:18,
    aplicacoes:[{marca:'Toyota',modelo:'COROLLA',de:2009,ate:2026},{marca:'Toyota',modelo:'ETIOS',de:2013,ate:2021},{marca:'Honda',modelo:'CIVIC',de:2007,ate:2021},{marca:'Honda',modelo:'FIT',de:2009,ate:2021},{marca:'Honda',modelo:'CITY',de:2010,ate:2026}] },
  { sku:'APX-MO-2001', nome:'Filtro de ar do motor', fabricante:'Tecfil', categoria:'motor', img:'img/filtro-ar.webp', preco:44.90, estoque:20,
    aplicacoes:[{marca:'Chevrolet',modelo:'ONIX',de:2013,ate:2026},{marca:'Chevrolet',modelo:'PRISMA',de:2013,ate:2019},{marca:'Chevrolet',modelo:'SPIN',de:2013,ate:2026}] },
  { sku:'APX-MO-2002', nome:'Filtro de ar do motor', fabricante:'Mann-Filter', categoria:'motor', img:'img/filtro-ar.webp', preco:49.90, estoque:16,
    aplicacoes:[{marca:'Volkswagen',modelo:'GOL',de:2008,ate:2023},{marca:'Volkswagen',modelo:'POLO',de:2018,ate:2026},{marca:'Volkswagen',modelo:'VIRTUS',de:2018,ate:2026},{marca:'Volkswagen',modelo:'T-CROSS',de:2019,ate:2026}] },
  { sku:'APX-MO-2003', nome:'Filtro de ar do motor', fabricante:'Wega', categoria:'motor', img:'img/filtro-ar.webp', preco:42.90, estoque:15,
    aplicacoes:[{marca:'Hyundai',modelo:'HB20',de:2013,ate:2026},{marca:'Fiat',modelo:'ARGO',de:2018,ate:2026},{marca:'Fiat',modelo:'STRADA',de:2021,ate:2026},{marca:'Renault',modelo:'KWID',de:2018,ate:2026},{marca:'Renault',modelo:'SANDERO',de:2008,ate:2026}] },
  { sku:'APX-MO-2004', nome:'Filtro de ar do motor', fabricante:'Tecfil', categoria:'motor', img:'img/filtro-ar.webp', preco:54.90, estoque:10,
    aplicacoes:[{marca:'Toyota',modelo:'COROLLA',de:2009,ate:2026},{marca:'Toyota',modelo:'YARIS',de:2018,ate:2026},{marca:'Honda',modelo:'CIVIC',de:2007,ate:2021},{marca:'Honda',modelo:'HR-V',de:2015,ate:2026},{marca:'Ford',modelo:'KA',de:2015,ate:2021}] },
  { sku:'APX-MO-3001', nome:'Filtro de cabine (ar-condicionado) com carvão ativado', fabricante:'Wega', categoria:'motor', img:'img/filtro-cabine.webp', preco:59.90, estoque:18,
    aplicacoes:[{marca:'Chevrolet',modelo:'ONIX',de:2013,ate:2026},{marca:'Chevrolet',modelo:'TRACKER',de:2021,ate:2026},{marca:'Volkswagen',modelo:'POLO',de:2018,ate:2026},{marca:'Volkswagen',modelo:'VIRTUS',de:2018,ate:2026},{marca:'Volkswagen',modelo:'T-CROSS',de:2019,ate:2026}] },
  { sku:'APX-MO-3002', nome:'Filtro de cabine (ar-condicionado)', fabricante:'Tecfil', categoria:'motor', img:'img/filtro-cabine.webp', preco:39.90, estoque:24,
    aplicacoes:[{marca:'Hyundai',modelo:'HB20',de:2013,ate:2026},{marca:'Hyundai',modelo:'CRETA',de:2017,ate:2026},{marca:'Fiat',modelo:'ARGO',de:2018,ate:2026},{marca:'Toyota',modelo:'COROLLA',de:2009,ate:2026},{marca:'Honda',modelo:'CIVIC',de:2007,ate:2021},{marca:'Renault',modelo:'SANDERO',de:2008,ate:2026}] },
  { sku:'APX-MO-4001', nome:'Filtro de combustível', fabricante:'Tecfil', categoria:'motor', img:'img/filtro-comb.webp', preco:24.90, estoque:30,
    aplicacoes:[{marca:'Volkswagen',modelo:'GOL',de:2008,ate:2023},{marca:'Volkswagen',modelo:'FOX',de:2004,ate:2021},{marca:'Fiat',modelo:'UNO',de:2010,ate:2021},{marca:'Fiat',modelo:'STRADA',de:2010,ate:2026},{marca:'Renault',modelo:'SANDERO',de:2008,ate:2026},{marca:'Renault',modelo:'LOGAN',de:2008,ate:2026}] },
  { sku:'APX-MO-5001', nome:'Válvula termostática com carcaça', fabricante:'MTE-Thomson', categoria:'motor', img:'img/valvula.webp', preco:189.90, estoque:4,
    aplicacoes:[{marca:'Volkswagen',modelo:'GOL',de:2008,ate:2023},{marca:'Volkswagen',modelo:'FOX',de:2004,ate:2021},{marca:'Volkswagen',modelo:'POLO',de:2003,ate:2017}] },
  { sku:'APX-MO-5002', nome:'Válvula termostática com carcaça', fabricante:'MTE-Thomson', categoria:'motor', img:'img/valvula.webp', preco:209.90, estoque:3,
    aplicacoes:[{marca:'Chevrolet',modelo:'ONIX',de:2013,ate:2019},{marca:'Chevrolet',modelo:'PRISMA',de:2013,ate:2019},{marca:'Hyundai',modelo:'HB20',de:2013,ate:2026}] },
  { sku:'APX-MO-6001', nome:'Óleo de motor 5W-30 sintético — 1 L', fabricante:'Lubrax', categoria:'fluidos', img:'img/oleo.webp', preco:42.90, estoque:60, universal:true, aplicacoes:[] },
  { sku:'APX-MO-6002', nome:'Aditivo para radiador concentrado — 1 L', fabricante:'Paraflu', categoria:'fluidos', img:'img/oleo.webp', preco:34.90, estoque:25, universal:true, aplicacoes:[] }
];
