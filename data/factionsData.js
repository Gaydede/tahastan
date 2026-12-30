/**
 * TAHASTAN - Faz 5: Krallıklar, Liderler ve Başlangıç Diplomasi Durumu
 */

export const FACTIONS = {
  demir_yemin: {
    id: 'demir_yemin',
    name: 'Demir Yemin Krallığı',
    leader: 'Kral Demirhan',
    color: '#9e2e2e',
    capitalId: 'karakale',
    initialWars: ['bozkir_beyligi'],
  },
  gri_yelken: {
    id: 'gri_yelken',
    name: 'Gri Yelken Cumhuriyeti',
    leader: 'Doç Alparslan',
    color: '#2d6a8f',
    capitalId: 'sisliman',
    initialWars: [],
  },
  bozkir_beyligi: {
    id: 'bozkir_beyligi',
    name: 'Kızıl Bozkır Beyliği',
    leader: 'Han Kızılkurt',
    color: '#c4782b',
    capitalId: 'kizilhisar',
    initialWars: ['demir_yemin'],
  },
  altin_vadi: {
    id: 'altin_vadi',
    name: 'Altın Vadi Kontluğu',
    leader: 'Kontes Aylin',
    color: '#c9972e',
    capitalId: 'gunesli_kent',
    initialWars: ['kuzey_ocagi'],
  },
  kuzey_ocagi: {
    id: 'kuzey_ocagi',
    name: 'Kuzey Ocağı Klanları',
    leader: 'Yarl Borak',
    color: '#3e7a78',
    capitalId: 'ayazkale',
    initialWars: ['altin_vadi'],
  },
  player: {
    id: 'player',
    name: 'Tahastan Krallığı',
    leader: 'Kaptan (Sen)',
    color: '#d9a841',
    capitalId: null,
    initialWars: [],
  },
};
