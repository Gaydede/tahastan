/**
 * TAHASTAN - Faz 5: Han Yoldaşları (Özel Kahramanlar)
 * Yoldaşlar 3D savaşta yanında savaşır, ölmezler (sadece bayılırlar) ve pasif bonus verirler.
 */

export const COMPANIONS = [
  {
    id: 'boran',
    name: 'Demirci Boran',
    role: 'Savaş Ustası',
    homeCityId: 'karakale',
    hireCost: 140,
    bonusText: '3D savaşta yüksek hasarlı zırhlı kahraman (+%15 birlik gücü).',
    bonusType: 'combat',
    hp: 115,
    damage: 24,
    armor: 12,
    bannerColor: '#b54434',
  },
  {
    id: 'leyla',
    name: 'Kervancı Leyla',
    role: 'Usta Tüccar',
    homeCityId: 'sisliman',
    hireCost: 125,
    bonusText: 'Şehir gümrük vergisini yarıya indirir ve +15 Kargo kapasitesi sağlar.',
    bonusType: 'trade',
    hp: 85,
    damage: 16,
    armor: 6,
    bannerColor: '#2f7c9e',
  },
  {
    id: 'meryem',
    name: 'Şifacı Meryem',
    role: 'Cerrah',
    homeCityId: 'gunesli_kent',
    hireCost: 130,
    bonusText: 'Savaşta düşen askerlerin %45’ini kurtarır, Kaptan canını hızla yeniler.',
    bonusType: 'medic',
    hp: 88,
    damage: 14,
    armor: 6,
    bannerColor: '#c99b32',
  },
  {
    id: 'tarkan',
    name: 'İzci Tarkan',
    role: 'Kılavuz',
    homeCityId: 'kizilhisar',
    hireCost: 120,
    bonusText: 'Haritada +%16 yürüyüş hızı sağlar, ağır kervanla haydutlardan kaçmayı kolaylaştırır.',
    bonusType: 'scout',
    hp: 95,
    damage: 19,
    armor: 8,
    bannerColor: '#3d8a68',
  },
];
