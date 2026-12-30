/**
 * TAHASTAN - Dünya Haritası ve Yerleşim Verileri (Veri Odaklı Şema)
 *
 * Kendi haritanızı (assets/map.png) eklediğinizde veya şehir/köy
 * koordinatlarını Dev Modu'ndan kopyalayıp buraya yapıştırdığınızda
 * oyun motoru dünyayı otomatik olarak günceller.
 */

export const WORLD_CONFIG = {
  // 3D harita düzleminin boyutları (dünya birimi)
  width: 220,
  height: 150,

  // Kendi çizdiğiniz harita görselinin yolu.
  // Dosya bulunamazsa oyun otomatik olarak karanlık fantezi prosedürel harita üretir.
  mapImagePath: './assets/map.png',

  // Oyuncunun başlangıç konumu ve başlangıç değerleri
  startPosition: { x: -8, z: 12 },
  initialState: {
    gold: 260,
    food: 24,
    morale: 84,
    captainHp: 100,
    maxCaptainHp: 100,
    maxPartySize: 20,
    maxCargo: 40,
    day: 1,
    hour: 8.5, // 08:30
    // Başlangıç birliği (data/troopsData.js kimlikleri)
    startingTroops: [
      { id: 'demir_acemi', count: 4, xp: 0 },
      { id: 'bozkir_eri', count: 2, xp: 0 },
    ],
  },

  // Atmosfer & Sis (Dark Fantasy paleti)
  atmosphere: {
    fogColor: 0x111822,
    fogDensity: 0.0044,
    skyDayColor: 0x212d3d,
    skyNightColor: 0x0b1018,
    ambientColor: 0x7a90ab,
    moonlightColor: 0xaec6e6,
    sunlightColor: 0xebd0a7,
  },

  // Harita üzerinde yürüyüş, zaman ve hayatta kalma dengesi
  gameplay: {
    playerMoveSpeed: 14.0,     // birim / saniye
    hoursPerMoveSecond: 0.42,  // hareket ederken saat akış hızı
    hoursPerWaitSecond: 1.65,  // "Bekle" modunda saat akış hızı
    settlementInteractRadius: 9.5,
    foodPerSoldierPerDay: 0.48,
    cursedMoraleLossPerHour: 1.15,
    starvationMoraleLossPerHour: 1.6,
    eventCooldownHours: 10,
  },
};

/**
 * Şehirler ve Köyler
 * Dev Modu'nu açıp haritaya dokunarak (x, z) değerlerini kolayca kopyalayabilirsiniz.
 */
export const SETTLEMENTS = [
  {
    id: 'karakale',
    name: 'Karakale',
    type: 'city', // 'city' | 'village'
    cultureId: 'demir_yemin',
    x: -44,
    z: -18,
    radius: 7.5,
    bannerColor: '#8c2d2d',
    description:
      'Kül dağlarının eteğinde yükselen siyah bazalt surlu demirci başkenti. Meşaleleri sisin içinde hiç sönmez.',
    produces: ['demir', 'silah'],
    demands: ['tahil', 'baharat', 'kurk'],
    garrisonSize: 140,
  },
  {
    id: 'sisliman',
    name: 'Sisliman',
    type: 'city',
    cultureId: 'gri_yelken',
    x: 48,
    z: 24,
    radius: 7.5,
    bannerColor: '#3a627a',
    description:
      'Soğuk kuzey denizinin puslu ticaret limanı. Kaçakçılar, paralı askerler ve tuzlu rüzgârların şehri.',
    produces: ['tuz', 'balik', 'baharat'],
    demands: ['demir', 'kereste', 'kurk'],
    garrisonSize: 115,
  },
  {
    id: 'kizilhisar',
    name: 'Kızılhisar',
    type: 'city',
    cultureId: 'bozkir_beyligi',
    x: 10,
    z: -38,
    radius: 7.5,
    bannerColor: '#a86a28',
    description:
      'Kızıl kayalıklar üzerine kurulu eski sınır kalesi. Süvari akınlarına karşı hâlâ ayakta duran son kale.',
    produces: ['at', 'deri', 'kurk'],
    demands: ['tahil', 'tuz', 'silah'],
    garrisonSize: 130,
  },
  {
    id: 'yitik_koy',
    name: 'Yitik Köy',
    type: 'village',
    cultureId: 'demir_yemin',
    x: -24,
    z: 18,
    radius: 5.0,
    bannerColor: '#7a5a3a',
    parentCityId: 'karakale',
    description:
      'Bataklık kıyısındaki yoksul ama dirençli çiftçi yerleşimi. Ucuza erzak ve acemi nefer bulunabilir.',
    produces: ['tahil', 'kereste'],
    demands: ['tuz', 'demir'],
    garrisonSize: 22,
  },
  {
    id: 'kul_ovasi',
    name: 'Kül Ovası',
    type: 'village',
    cultureId: 'bozkir_beyligi',
    x: 34,
    z: -12,
    radius: 5.0,
    bannerColor: '#8d6536',
    parentCityId: 'kizilhisar',
    description:
      'Rüzgârlı çorak tepelerde kurulmuş çoban köyü. Geceleri kuzeydeki lanetli sisten kurt ulumaları duyulur.',
    produces: ['kurk', 'tahil'],
    demands: ['tuz', 'silah'],
    garrisonSize: 18,
  },
];

/**
 * Lanetli Bölgeler (Dark Fantasy harita tehlikeleri)
 * Faz 1'de görsel sis/aura ve bölge uyarısı olarak haritada yer alır;
 * Faz 2'de moral düşüşü ve karanlık seçim kartlarını tetikleyecektir.
 */
export const CURSED_ZONES = [
  {
    id: 'aglayan_bataklik',
    name: 'Ağlayan Bataklık',
    x: -56,
    z: 30,
    radius: 20,
    curseIntensity: 1.2,
    color: '#4e6e58',
    description: 'Eski savaşların kemiklerini yutan, soluk yeşil sisle kaplı çürük topraklar.',
  },
  {
    id: 'kul_yarigi',
    name: 'Kül Yarığı',
    x: 62,
    z: -32,
    radius: 22,
    curseIntensity: 1.6,
    color: '#7a3529',
    description: 'Gökyüzünün karardığı, pusulanın şaştığı lanetli volkanik yarık.',
  },
];
