/**
 * TAHASTAN - Faz 4: Genişletilmiş Haritada Gezen Düşman Grupları
 */

export const ENEMY_TEMPLATES = [
  {
    id: 'yol_haydutlari',
    name: 'Yol Haydutları',
    bannerColor: '#b33434',
    biome: 'forest',
    speed: 9.2,
    patrolRadius: 28,
    aggroRadius: 20,
    minCount: 3,
    maxCount: 6,
    powerPerUnit: 8.5,
    goldReward: [40, 85],
    foodReward: [2, 6],
    lootGoods: ['tahil', 'deri', 'kereste'],
    xpReward: 28,
    description: 'Ticaret yollarını kesen haydut çetesi. Küçük kervanların baş belası.',
  },
  {
    id: 'bozkir_yagmacilari',
    name: 'Kızıl Yağmacılar',
    bannerColor: '#cf6827',
    biome: 'steppe',
    speed: 11.2,
    patrolRadius: 34,
    aggroRadius: 22,
    minCount: 5,
    maxCount: 9,
    powerPerUnit: 11.2,
    goldReward: [70, 140],
    foodReward: [3, 7],
    lootGoods: ['kurk', 'deri', 'tuz', 'sarap'],
    xpReward: 40,
    description: 'Açık ovalarda hızla gezen bozkır yağmacıları. Zayıf birlikleri görür görmez kovalarlar.',
  },
  {
    id: 'lanetli_gezginler',
    name: 'Sis Akıncıları',
    bannerColor: '#488c6c',
    biome: 'cursed',
    speed: 8.8,
    patrolRadius: 24,
    aggroRadius: 22,
    minCount: 4,
    maxCount: 8,
    powerPerUnit: 14.0,
    goldReward: [105, 190],
    foodReward: [1, 4],
    lootGoods: ['demir', 'silah', 'baharat', 'ipek'],
    xpReward: 55,
    description: 'Bataklık ve yarık kenarlarında dolaşan sert ve zengin ganimetli haydutlar.',
  },
];

/**
 * 320×220 genişletilmiş haritada 9 devriye noktası
 */
export const ENEMY_SPAWNS = [
  { templateId: 'yol_haydutlari', homeX: -14, homeZ: -6 },
  { templateId: 'yol_haydutlari', homeX: 18, homeZ: 20 },
  { templateId: 'yol_haydutlari', homeX: -48, homeZ: 44 },
  { templateId: 'yol_haydutlari', homeX: 46, homeZ: 48 },
  { templateId: 'bozkir_yagmacilari', homeX: 54, homeZ: -34 },
  { templateId: 'bozkir_yagmacilari', homeX: -36, homeZ: -44 },
  { templateId: 'bozkir_yagmacilari', homeX: 16, homeZ: -30 },
  { templateId: 'lanetli_gezginler', homeX: -84, homeZ: 36 },
  { templateId: 'lanetli_gezginler', homeX: 82, homeZ: -42 },
];
