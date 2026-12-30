/**
 * TAHASTAN - Faz 4: Genişletilmiş Aydınlık Dünya Haritası ve Yerleşim Verileri
 * 320×220 dünya boyutu, 6 Şehir, 5 Köy (toplam 11 yerleşim) ve 3 Tehlike Bölgesi.
 */

export const WORLD_CONFIG = {
  // Genişletilmiş 3D harita düzlemi
  width: 320,
  height: 220,

  // Kendi çizdiğiniz harita görselinin yolu (yoksa aydınlık prosedürel harita üretilir)
  mapImagePath: './assets/map.png',

  // Oyuncunun başlangıç konumu (merkezi Altın Vadi - Yitik Köy civarı)
  startPosition: { x: -10, z: 14 },
  initialState: {
    gold: 300,
    food: 28,
    morale: 88,
    captainHp: 100,
    maxCaptainHp: 100,
    maxPartySize: 24,
    maxCargo: 50,
    day: 1,
    hour: 10.0, // 10:00 — parlak güneşli sabah
    startingTroops: [
      { id: 'demir_acemi', count: 4, xp: 0 },
      { id: 'bozkir_eri', count: 2, xp: 0 },
      { id: 'vadi_milisi', count: 2, xp: 0 },
    ],
  },

  // Aydınlık & Ferah Orta Çağ Atmosferi (Güneşli Calradia hissi)
  atmosphere: {
    fogColor: 0x9ec0d9,
    fogDensity: 0.0021,
    skyDayColor: 0x7eb0d8,
    skyNightColor: 0x243652,
    ambientColor: 0xd6ebff,
    ambientGroundColor: 0x5c6e49,
    moonlightColor: 0xb7d1f2,
    sunlightColor: 0xfff3d6,
  },

  // Harita yürüyüş, zaman ve hayatta kalma dengesi
  gameplay: {
    playerMoveSpeed: 16.5,
    hoursPerMoveSecond: 0.38,
    hoursPerWaitSecond: 1.65,
    settlementInteractRadius: 10.0,
    foodPerSoldierPerDay: 0.45,
    cursedMoraleLossPerHour: 1.0,
    starvationMoraleLossPerHour: 1.5,
    eventCooldownHours: 11,
  },
};

/**
 * 6 Şehir + 5 Köy (Toplam 11 Yerleşim)
 * Dev Modu ile koordinatları dilediğiniz gibi güncelleyebilirsiniz.
 */
export const SETTLEMENTS = [
  // --- ŞEHİRLER (6) ---
  {
    id: 'karakale',
    name: 'Karakale',
    type: 'city',
    cultureId: 'demir_yemin',
    x: -74,
    z: -24,
    radius: 7.8,
    bannerColor: '#9e2e2e',
    description:
      'Batı dağ geçidine hâkim güçlü bazalt kale. Çelik ocakları gün boyu tüter, ağır zırhlı piyadeleriyle ünlüdür.',
    produces: ['demir', 'silah'],
    demands: ['tahil', 'baharat', 'sarap'],
    garrisonSize: 150,
  },
  {
    id: 'sisliman',
    name: 'Sisliman',
    type: 'city',
    cultureId: 'gri_yelken',
    x: 84,
    z: 10,
    radius: 7.8,
    bannerColor: '#2d6a8f',
    description:
      'Doğu denizinin canlı ticaret limanı. Rıhtımları tuz, balık ve uzak diyarlardan gelen baharatlarla dolup taşar.',
    produces: ['tuz', 'balik', 'baharat'],
    demands: ['demir', 'kereste', 'kurk'],
    garrisonSize: 125,
  },
  {
    id: 'kizilhisar',
    name: 'Kızılhisar',
    type: 'city',
    cultureId: 'bozkir_beyligi',
    x: 34,
    z: -56,
    radius: 7.8,
    bannerColor: '#c4782b',
    description:
      'Güneşli kızıl kayalıkların tepesindeki bozkır başkenti. Hızlı süvarileri ve deri ustalarıyla tanınır.',
    produces: ['at', 'deri', 'kurk'],
    demands: ['tahil', 'tuz', 'silah', 'ipek'],
    garrisonSize: 135,
  },
  {
    id: 'gunesli_kent',
    name: 'Güneşlikent',
    type: 'city',
    cultureId: 'altin_vadi',
    x: -18,
    z: 58,
    radius: 8.2,
    bannerColor: '#c9972e',
    description:
      'Altın Vadi’nin bereketli bağları ve beyaz taşlı kuleleriyle parlayan güney başkenti. Şövalyeler ve zengin tüccarlar burada buluşur.',
    produces: ['tahil', 'sarap', 'ipek'],
    demands: ['demir', 'kurk', 'silah'],
    garrisonSize: 160,
  },
  {
    id: 'ayazkale',
    name: 'Ayazkale',
    type: 'city',
    cultureId: 'kuzey_ocagi',
    x: -44,
    z: -74,
    radius: 7.8,
    bannerColor: '#3e7a78',
    description:
      'Kuzeyin yüksek çam yaylalarında kurulu karlı hisar. Kış kürkü ve kaliteli kerestenin en ucuz adresidir.',
    produces: ['kurk', 'kereste'],
    demands: ['sarap', 'baharat', 'tahil'],
    garrisonSize: 130,
  },
  {
    id: 'zumrut_liman',
    name: 'Zümrüt Liman',
    type: 'city',
    cultureId: 'gri_yelken',
    x: 68,
    z: 64,
    radius: 7.8,
    bannerColor: '#2c7d63',
    description:
      'Turkuaz koyun kıyısında kurulmuş güneydoğu ipek ve baharat limanı. Deniz kervanlarının uğrak noktasıdır.',
    produces: ['ipek', 'baharat', 'balik'],
    demands: ['kereste', 'demir', 'at'],
    garrisonSize: 120,
  },

  // --- KÖYLER (5) ---
  {
    id: 'yitik_koy',
    name: 'Yitik Köy',
    type: 'village',
    cultureId: 'demir_yemin',
    x: -38,
    z: 16,
    radius: 5.2,
    bannerColor: '#8c5d38',
    parentCityId: 'karakale',
    description:
      'Yeşil nehir kıyısındaki dirençli çiftçi yerleşimi. Ucuza erzak, tahıl ve acemi nefer bulunabilir.',
    produces: ['tahil', 'kereste'],
    demands: ['tuz', 'demir'],
    garrisonSize: 24,
  },
  {
    id: 'kul_ovasi',
    name: 'Kül Ovası',
    type: 'village',
    cultureId: 'bozkir_beyligi',
    x: 42,
    z: -14,
    radius: 5.2,
    bannerColor: '#a67238',
    parentCityId: 'kizilhisar',
    description:
      'Geniş rüzgârlı ovalarda kurulu çoban köyü. Kaliteli deri ve kürk üretir.',
    produces: ['kurk', 'deri'],
    demands: ['tuz', 'silah'],
    garrisonSize: 20,
  },
  {
    id: 'basak_koyu',
    name: 'Başak Köyü',
    type: 'village',
    cultureId: 'altin_vadi',
    x: 16,
    z: 42,
    radius: 5.2,
    bannerColor: '#b58d35',
    parentCityId: 'gunesli_kent',
    description:
      'Altın başak tarlaları ve üzüm bağlarıyla çevrili huzurlu vadi köyü. Tahıl ve şarap ucuzdur.',
    produces: ['tahil', 'sarap'],
    demands: ['demir', 'tuz'],
    garrisonSize: 26,
  },
  {
    id: 'camlik_yurdu',
    name: 'Çamlık Yurdu',
    type: 'village',
    cultureId: 'kuzey_ocagi',
    x: -10,
    z: -48,
    radius: 5.2,
    bannerColor: '#487366',
    parentCityId: 'ayazkale',
    description:
      'Gür kuzey çam ormanlarının ortasındaki oduncu köyü. Baltalı kuzey acemileri burada yetişir.',
    produces: ['kereste', 'kurk'],
    demands: ['tahil', 'sarap'],
    garrisonSize: 22,
  },
  {
    id: 'tuz_burnu',
    name: 'Tuz Burnu',
    type: 'village',
    cultureId: 'gri_yelken',
    x: 86,
    z: 38,
    radius: 5.2,
    bannerColor: '#3a728a',
    parentCityId: 'sisliman',
    description:
      'Güneşli sahil tuzlaları ve balıkçı tekneleriyle geçinen kıyı köyü.',
    produces: ['tuz', 'balik'],
    demands: ['kereste', 'tahil'],
    garrisonSize: 20,
  },
];

/**
 * Tehlike / Sisli Gizem Bölgeleri (Keşif ve olay kartları tetikler)
 */
export const CURSED_ZONES = [
  {
    id: 'aglayan_bataklik',
    name: 'Ağlayan Bataklık',
    x: -96,
    z: 48,
    radius: 24,
    curseIntensity: 1.15,
    color: '#4e8a6c',
    description: 'Eski savaşların kalıntılarını saklayan, zümrüt sisli gizemli bataklık.',
  },
  {
    id: 'kul_yarigi',
    name: 'Kül Yarığı',
    x: 96,
    z: -56,
    radius: 25,
    curseIntensity: 1.45,
    color: '#a84b36',
    description: 'Kızıl kayalıkların ardındaki sıcak dumanlı kanyon. Nadir silahlar saklar.',
  },
];
