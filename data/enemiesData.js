/**
 * TAHASTAN - Haritada Gezen Düşman Grupları (Haydutlar, Akıncılar, Lanetliler)
 * Faz 2'de haritada devriye gezer / oyuncuyu kovalar veya kaçar;
 * Faz 3'te aynı veriler 3D Savaş Arenası'na asker olarak aktarılacaktır.
 */

export const ENEMY_TEMPLATES = [
  {
    id: 'yol_haydutlari',
    name: 'Yol Haydutları',
    bannerColor: '#9e2b2b',
    biome: 'forest',
    speed: 9.2,
    patrolRadius: 24,
    aggroRadius: 18,
    minCount: 3,
    maxCount: 6,
    powerPerUnit: 8.5,
    goldReward: [35, 75],
    foodReward: [2, 5],
    lootGoods: ['tahil', 'deri', 'kereste'],
    xpReward: 26,
    description: 'Ticaret yollarını kesen paçavralı yağmacılar. Küçük kervanların baş belası.',
  },
  {
    id: 'bozkir_yagmacilari',
    name: 'Kızıl Yağmacılar',
    bannerColor: '#b55622',
    biome: 'steppe',
    speed: 11.0,
    patrolRadius: 28,
    aggroRadius: 21,
    minCount: 5,
    maxCount: 9,
    powerPerUnit: 11.5,
    goldReward: [65, 130],
    foodReward: [3, 7],
    lootGoods: ['kurk', 'deri', 'tuz'],
    xpReward: 38,
    description: 'Hızlı hareket eden bozkır kaçakları. Zayıf birlikleri görür görmez kovalarlar.',
  },
  {
    id: 'lanetli_gezginler',
    name: 'Lanetli Gezginler',
    bannerColor: '#4c785c',
    biome: 'cursed',
    speed: 8.4,
    patrolRadius: 20,
    aggroRadius: 20,
    minCount: 4,
    maxCount: 8,
    powerPerUnit: 14.5,
    goldReward: [95, 175],
    foodReward: [0, 3],
    lootGoods: ['demir', 'silah', 'baharat'],
    xpReward: 52,
    description: 'Lanetli sisin yuttuğu eski askerlerin gölgeleri. Çarpışmak tehlikeli ama ganimeti zengindir.',
  },
];

/**
 * Haritada başlangıçta doğacak düşman devriye noktaları
 */
export const ENEMY_SPAWNS = [
  { templateId: 'yol_haydutlari', homeX: -12, homeZ: -8 },
  { templateId: 'yol_haydutlari', homeX: 16, homeZ: 28 },
  { templateId: 'bozkir_yagmacilari', homeX: 28, homeZ: -32 },
  { templateId: 'bozkir_yagmacilari', homeX: -32, homeZ: -38 },
  { templateId: 'lanetli_gezginler', homeX: -52, homeZ: 24 },
  { templateId: 'lanetli_gezginler', homeX: 56, homeZ: -26 },
];
