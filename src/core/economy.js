/**
 * TAHASTAN - Yerleşim Ekonomisi, Dinamik Ticaret, Asker Toplama ve Dinlenme
 */

import { SETTLEMENTS } from '../../data/worldData.js?v=4';
import { CULTURES } from '../../data/culturesData.js?v=4';
import { GOODS } from '../../data/goodsData.js?v=4';
import { TROOPS } from '../../data/troopsData.js?v=4';

export function createAllSettlementsRuntime() {
  const runtime = {};
  for (const s of SETTLEMENTS) {
    runtime[s.id] = buildSettlementRuntime(s);
  }
  return runtime;
}

function buildSettlementRuntime(settlement) {
  const culture = CULTURES[settlement.cultureId];
  const market = {};

  for (const good of Object.values(GOODS)) {
    const isProduced = (settlement.produces || []).includes(good.id);
    const isDemanded = (settlement.demands || []).includes(good.id);

    let stock = 0;
    if (settlement.type === 'city') {
      stock = isProduced ? 14 + randInt(0, 8) : isDemanded ? randInt(0, 3) : 4 + randInt(0, 5);
    } else {
      // Köylerde özellikle ürettikleri mallar ve temel gıdalar bol olur
      stock = isProduced ? 10 + randInt(0, 6) : good.isFood ? 5 + randInt(0, 4) : randInt(0, 2);
    }

    market[good.id] = {
      stock,
      priceShift: (Math.random() - 0.5) * 0.12, // %±6 küçük bölgesel dalgalanma
    };
  }

  const recruits = [];
  if (settlement.type === 'village') {
    const troopId = culture?.recruitTroopId || 'demir_acemi';
    recruits.push({ troopId, count: 3 + randInt(0, 4) });
  } else {
    // Şehir hanları: hem yerel milis hem de daha güçlü paralı asker
    const baseId = culture?.recruitTroopId || 'demir_acemi';
    const mercId = culture?.mercenaryTroopId || 'kara_muhafiz';
    recruits.push({ troopId: baseId, count: 2 + randInt(0, 3) });
    recruits.push({ troopId: mercId, count: 1 + randInt(0, 3) });
  }

  return {
    market,
    recruits,
    lastRefreshDay: 1,
  };
}

export function ensureSettlementFresh(state, settlementId) {
  const settlement = SETTLEMENTS.find((s) => s.id === settlementId);
  if (!settlement) return null;

  if (!state.settlementsRuntime[settlementId]) {
    state.settlementsRuntime[settlementId] = buildSettlementRuntime(settlement);
  }

  const rt = state.settlementsRuntime[settlementId];
  if (state.day > (rt.lastRefreshDay || 1)) {
    const daysPassed = Math.min(5, state.day - (rt.lastRefreshDay || 1));
    rt.lastRefreshDay = state.day;

    // Her yeni günde stoklar ve han/köy askerleri yavaşça yenilenir
    for (const good of Object.values(GOODS)) {
      const entry = rt.market[good.id] || { stock: 2, priceShift: 0 };
      const isProduced = (settlement.produces || []).includes(good.id);
      const targetStock = isProduced ? 16 : settlement.type === 'city' ? 6 : 2;
      if (entry.stock < targetStock) {
        entry.stock = Math.min(targetStock, entry.stock + daysPassed * (isProduced ? 3 : 1));
      }
      entry.priceShift = Math.max(-0.1, Math.min(0.1, (entry.priceShift || 0) + (Math.random() - 0.5) * 0.06));
      rt.market[good.id] = entry;
    }

    for (const rec of rt.recruits) {
      const maxRec = settlement.type === 'village' ? 7 : 4;
      rec.count = Math.min(maxRec, rec.count + daysPassed);
    }
  }

  return rt;
}

/**
 * Şehir/köy için dinamik alış ve satış fiyatını hesaplar.
 */
export function getGoodPrices(settlement, runtime, goodId) {
  const good = GOODS[goodId];
  if (!good) return { buyPrice: 10, sellPrice: 8, trend: 'normal' };

  const isProduced = (settlement.produces || []).includes(goodId);
  const isDemanded = (settlement.demands || []).includes(goodId);
  const entry = runtime.market[goodId] || { stock: 0, priceShift: 0 };

  let multiplier = 1.0 + (entry.priceShift || 0);
  let trend = 'normal';

  if (isProduced) {
    multiplier *= 0.68;
    trend = 'cheap';
  } else if (isDemanded) {
    multiplier *= 1.42;
    trend = 'expensive';
  }

  // Stok azaldıkça fiyat hafif yükselir, bollaşınca düşer
  if (entry.stock <= 1) multiplier *= 1.1;
  else if (entry.stock >= 14) multiplier *= 0.93;

  const buyPrice = Math.max(6, Math.round(good.basePrice * multiplier));
  // Satış fiyatı alışa yakın ama tüccar kâr marjı var; talep edilen şehirde çok kârlı!
  const sellPrice = Math.max(4, Math.round(buyPrice * 0.88));

  return { buyPrice, sellPrice, trend };
}

export function getRecruitCost(settlement, troopId) {
  const def = TROOPS[troopId];
  if (!def) return 20;
  // Köylerden acemi toplamak %15 daha ucuz, şehir hanları normal/paralı fiyat
  const factor = settlement.type === 'village' ? 0.85 : 1.05;
  return Math.max(10, Math.round(def.recruitCost * factor));
}

export function getRestOffer(settlement) {
  if (settlement.type === 'city') {
    return {
      cost: 22,
      hours: 8,
      hpGain: 45,
      moraleGain: 18,
      label: 'Şehir Hanında Konakla (8 Saat)',
    };
  }
  return {
    cost: 10,
    hours: 6,
    hpGain: 25,
    moraleGain: 12,
    label: 'Köy Ocağında Dinlen (6 Saat)',
  };
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}
