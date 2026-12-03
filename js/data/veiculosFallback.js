/* Lista local usada quando a API FIPE não responde (modo degradado). */
window.APX = window.APX || {};
APX.dados = APX.dados || {};

APX.dados.veiculosFallback = {
  marcas: [
    { codigo:'fb-chevrolet', nome:'GM - Chevrolet' }, { codigo:'fb-fiat', nome:'Fiat' },
    { codigo:'fb-ford', nome:'Ford' }, { codigo:'fb-honda', nome:'Honda' },
    { codigo:'fb-hyundai', nome:'Hyundai' }, { codigo:'fb-renault', nome:'Renault' },
    { codigo:'fb-toyota', nome:'Toyota' }, { codigo:'fb-vw', nome:'VW - VolksWagen' }
  ],
  modelos: {
    'fb-chevrolet': ['ONIX HATCH 1.0', 'ONIX HATCH 1.4', 'PRISMA 1.4', 'COBALT 1.4', 'SPIN 1.8', 'TRACKER 1.0 Turbo'],
    'fb-fiat':      ['UNO 1.0', 'MOBI 1.0', 'ARGO 1.0', 'ARGO 1.3', 'CRONOS 1.3', 'STRADA 1.3'],
    'fb-ford':      ['KA 1.0', 'KA 1.5', 'ECOSPORT 1.5'],
    'fb-honda':     ['FIT 1.5', 'CITY 1.5', 'CIVIC 2.0', 'HR-V 1.8'],
    'fb-hyundai':   ['HB20 1.0', 'HB20 1.6', 'CRETA 1.6', 'CRETA 2.0'],
    'fb-renault':   ['KWID 1.0', 'SANDERO 1.0', 'SANDERO 1.6', 'LOGAN 1.6', 'DUSTER 1.6'],
    'fb-toyota':    ['ETIOS 1.5', 'YARIS 1.5', 'COROLLA 2.0'],
    'fb-vw':        ['GOL 1.0', 'GOL 1.6', 'VOYAGE 1.6', 'FOX 1.6', 'UP 1.0', 'POLO 1.0 TSI', 'VIRTUS 1.0 TSI', 'T-CROSS 1.0 TSI']
  }
};
