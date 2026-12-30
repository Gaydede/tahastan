/**
 * TAHASTAN - Kültür Verileri (Faz 2+ için hazır veri şeması)
 * Kendi hikâyenize (lore) göre kültür adlarını, renklerini ve bonuslarını düzenleyebilirsiniz.
 */

export const CULTURES = {
  demir_yemin: {
    id: 'demir_yemin',
    name: 'Demir Yeminliler',
    color: '#8c2d2d',
    accent: '#c89d54',
    summary: 'Ağır zırhlı piyadeleri ve ocak ateşiyle dövülmüş çelikleriyle tanınan dağ halkı.',
    recruitTroopId: 'demir_acemi',
    mercenaryTroopId: 'kara_muhafiz',
  },
  gri_yelken: {
    id: 'gri_yelken',
    name: 'Gri Yelken Birliği',
    color: '#3a627a',
    accent: '#9bb3c4',
    summary: 'Sisli denizlerin tüccarları ve arbaletli paralı askerleri.',
    recruitTroopId: 'liman_milisi',
    mercenaryTroopId: 'sis_nisancisi',
  },
  bozkir_beyligi: {
    id: 'bozkir_beyligi',
    name: 'Kızıl Bozkır Beyliği',
    color: '#a86a28',
    accent: '#d9a45b',
    summary: 'Hızlı akıncıları ve sert kışlara dayanıklı göçebe savaşçılarıyla bilinir.',
    recruitTroopId: 'bozkir_eri',
    mercenaryTroopId: 'kizil_akinci',
  },
};
