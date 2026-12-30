/**
 * TAHASTAN - Faz 5: Riskli & Dinamik Ekonomi (Piyasa Doygunluğu, Gümrük Vergisi & Kıtlık Söylentileri)
 */

import { SETTLEMENTS } from '../../data/worldData.js?v=5';
import { CULTURES } from '../../data/culturesData.js?v=5';
import { GOODS } from '../../data/goodsData.js?v=5';
import { TROOPS } from '../../data/troopsData.js?v=5';
import { getSettlementOwner, getRelationWithFaction, isAtWarWithFaction } from './diplomacy.js';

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
      stock = isProduced ? 11 + randInt(0, 6) : isDemanded ? randInt(0, 2) : 3 + randInt(0, 4);
    } else {
      stock = isProduced ? 8 + randInt(0, 5) : good.isFood ? 4 + randInt(0, 3) : randInt(0, 2);
    }

    market[good.id] = {
      stock,
      priceShift: (Math.random() - 0.5) * 0.14,
    };
  }

  const recruits = [];
  if (settlement.type === 'village') {
    const troopId = culture?.recruitTroopId || 'demir_acemi';
    recruits.push({ troopId, count: 3 + randInt(0, 4) });
  } else {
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

/**
 * Her gün rastgele bir şehirde Kıtlık (+%48 satış fiyatı) ve bir şehirde Bolluk (-%28 fiyat) oluşur.
 */
export function rollDailyMarketShock(day) {
  const cities = SETTLEMENTS.filter((s) => s.type === 'city');
  const shortageCity = cities[Math.floor(Math.random() * cities.length)];
  const demandPool = shortageCity.demands?.length ? shortageCity.demands : Object.keys(GOODS);
  const shortageGoodId = demandPool[Math.floor(Math.random() * demandPool.length)];

  const glutCities = cities.filter((c) => c.id !== shortageCity.id);
  const glutCity = glutCities[Math.floor(Math.random() * glutCities.length)] || shortageCity;
  const prodPool = glutCity.produces?.length ? glutCity.produces : Object.keys(GOODS);
  const glutGoodId = prodPool[Math.floor(Math.random() * prodPool.length)];

  return {
    day,
    shortage: { cityId: shortageCity.id, cityName: shortageCity.name, goodId: shortageGoodId },
    glut: { cityId: glutCity.id, cityName: glutCity.name, goodId: glutGoodId },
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

    for (const good of Object.values(GOODS)) {
      const entry = rt.market[good.id] || { stock: 2, priceShift: 0 };
      const isProduced = (settlement.produces || []).includes(good.id);
      const targetStock = isProduced ? 13 : settlement.type === 'city' ? 5 : 2;
      if (entry.stock < targetStock) {
        entry.stock = Math.min(targetStock, entry.stock + daysPassed * (isProduced ? 2 : 1));
      } else if (entry.stock > targetStock + 2) {
        // Aşırı satılan stok zamanla erir
        entry.stock = Math.max(targetStock, entry.stock - daysPassed * 2);
      }
      entry.priceShift = Math.max(-0.14, Math.min(0.14, (entry.priceShift || 0) + (Math.random() - 0.5) * 0.08));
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
 * Şehir Gümrük Vergisi oranı (0.0 .. 0.22)
 * Kendi şehrinde %0, Kervancı Leyla varsa yarı yarıya düşer!
 */
export function getTariffRate(state, settlement) {
  const ownerId = getSettlementOwner(state, settlement.id);
  if (ownerId === 'player') return 0;
  if (state.diplomacy?.playerFactionId === ownerId) return 0.04;

  const rel = getRelationWithFaction(state, ownerId);
  let base = settlement.type === 'city' ? 0.13 : 0.07;
  if (rel < -10) base += 0.08;
  else if (rel >= 25) base -= 0.04;

  const hasLeyla = Array.isArray(state.companions) && state.companions.includes('leyla');
  if (hasLeyla) base *= 0.5;

  return Math.max(0, Math.min(0.24, Number(base.toFixed(2))));
}

/**
 * Riskli & Gerçekçi Fiyatlama:
 * - Stok arttıkça satış fiyatı hızla çöker (piyasa doygunluğu!)
 * - Satışta Gümrük Vergisi kesilir
 * - Günlük Kıtlık / Bolluk şokları fiyatları sert etkiler
 */
export function getGoodPrices(settlement, runtime, goodId, state = null) {
  const good = GOODS[goodId];
  if (!good) return { buyPrice: 10, sellPrice: 7, trend: 'normal', tariffRate: 0.1, shockTag: null };

  const isProduced = (settlement.produces || []).includes(goodId);
  const isDemanded = (settlement.demands || []).includes(goodId);
  const entry = runtime.market[goodId] || { stock: 0, priceShift: 0 };

  let multiplier = 1.0 + (entry.priceShift || 0);
  let trend = 'normal';
  let shockTag = null;

  if (isProduced) {
    multiplier *= 0.74;
    trend = 'cheap';
  } else if (isDemanded) {
    multiplier *= 1.36;
    trend = 'expensive';
  }

  // Günlük Kıtlık / Bolluk şoku
  const shock = state?.marketShock;
  if (shock?.shortage?.cityId === settlement.id && shock.shortage.goodId === goodId) {
    multiplier *= 1.48;
    trend = 'expensive';
    shockTag = 'KITLIK!';
  } else if (shock?.glut?.cityId === settlement.id && shock.glut.goodId === goodId) {
    multiplier *= 0.72;
    trend = 'cheap';
    shockTag = 'BOLLUK';
  }

  // Piyasa Doygunluğu (Elastikiyet): Stok arttıkça fiyat düşer, stok azaldıkça fırlar
  const stockFactor = Math.max(0.58, Math.min(1.36, 1.16 - entry.stock * 0.032));
  multiplier *= stockFactor;

  const tariffRate = state ? getTariffRate(state, settlement) : 0.12;
  const buyPrice = Math.max(6, Math.round(good.basePrice * multiplier * 1.05));
  // Satışta hem tüccar marjı (%84) hem şehir gümrük vergisi düşer
  const sellPrice = Math.max(3, Math.round(good.basePrice * multiplier * 0.86 * (1 - tariffRate)));

  return { buyPrice, sellPrice, trend, tariffRate, shockTag };
}

export function canTradeInSettlement(state, settlement) {
  const ownerId = getSettlementOwner(state, settlement.id);
  return !isAtWarWithFaction(state, ownerId);
}

export function getRecruitCost(settlement, troopId) {
  const def = TROOPS[troopId];
  if (!def) return 20;
  const factor = settlement.type === 'village' ? 0.85 : 1.05;
  return Math.max(10, Math.round(def.recruitCost * factor));
}

export function getRestOffer(settlement, state = null) {
  const ownedByPlayer = state && getSettlementOwner(state, settlement.id) === 'player';
  if (settlement.type === 'city') {
    return {
      cost: ownedByPlayer ? 0 : 24,
      hours: 8,
      hpGain: 50,
      moraleGain: 20,
      label: ownedByPlayer ? 'Kendi Kalende Ücretsiz Dinlen (8 Saat)' : 'Şehir Hanında Konakla (8 Saat)',
    };
  }
  return {
    cost: ownedByPlayer ? 0 : 10,
    hours: 6,
    hpGain: 28,
    moraleGain: 14,
    label: ownedByPlayer ? 'Köyünde Ücretsiz Dinlen (6 Saat)' : 'Köy Ocağında Dinlen (6 Saat)',
  };
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}
