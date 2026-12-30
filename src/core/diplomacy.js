/**
 * TAHASTAN - Faz 5: Krallıklar, Diplomasi, Şehir Sahipliği ve Vergi Sistemi
 */

import { SETTLEMENTS } from '../../data/worldData.js?v=5';
import { FACTIONS } from '../../data/factionsData.js?v=5';

export function createInitialDiplomacy() {
  const relations = {};
  const warsWithPlayer = {};
  for (const fId of Object.keys(FACTIONS)) {
    if (fId === 'player') continue;
    relations[fId] = 5; // Nötr / hafif olumlu başlangıç
    warsWithPlayer[fId] = false;
  }

  const settlementOwners = {};
  for (const s of SETTLEMENTS) {
    settlementOwners[s.id] = s.cultureId;
  }

  return {
    playerFactionId: null, // null = Bağımsız, 'player' = Kendi Krallığın, veya NPC krallık id
    relations,
    warsWithPlayer,
    settlementOwners,
    tournamentLastDay: {}, // { [cityId]: day }
  };
}

export function getSettlementOwner(state, settlementId) {
  const owners = state.diplomacy?.settlementOwners;
  if (owners && owners[settlementId]) return owners[settlementId];
  const s = SETTLEMENTS.find((item) => item.id === settlementId);
  return s?.cultureId || 'demir_yemin';
}

export function isAtWarWithFaction(state, factionId) {
  if (!factionId || factionId === 'player') return false;
  return Boolean(state.diplomacy?.warsWithPlayer?.[factionId]);
}

export function getRelationWithFaction(state, factionId) {
  if (!factionId || factionId === 'player') return 100;
  return state.diplomacy?.relations?.[factionId] ?? 0;
}

export function changeRelation(state, factionId, delta) {
  if (!factionId || factionId === 'player') return;
  const cur = getRelationWithFaction(state, factionId);
  state.diplomacy.relations[factionId] = Math.max(-100, Math.min(100, cur + delta));
}

export function declareWarOnFaction(state, factionId) {
  if (!factionId || factionId === 'player') return;
  state.diplomacy.warsWithPlayer[factionId] = true;
  if (state.diplomacy.playerFactionId === factionId) {
    state.diplomacy.playerFactionId = null;
  }
  changeRelation(state, factionId, -45);
}

export function makePeaceWithFaction(state, factionId, cost = 180) {
  if (!isAtWarWithFaction(state, factionId)) return { ok: false, reason: 'Zaten savaşta değilsiniz.' };
  if (state.gold < cost) return { ok: false, reason: `Barış tazminatı için ${cost} Altın gerekli.` };
  state.gold -= cost;
  state.diplomacy.warsWithPlayer[factionId] = false;
  state.diplomacy.relations[factionId] = Math.max(-5, getRelationWithFaction(state, factionId) + 25);
  return { ok: true, cost };
}

export function joinFactionAsMercenary(state, factionId) {
  if (!FACTIONS[factionId] || factionId === 'player') return { ok: false, reason: 'Geçersiz krallık.' };
  if (isAtWarWithFaction(state, factionId)) {
    return { ok: false, reason: 'Savaşta olduğun bir krallığa katılamazsın.' };
  }
  state.diplomacy.playerFactionId = factionId;
  changeRelation(state, factionId, 15);
  return { ok: true, name: FACTIONS[factionId].name };
}

export function leaveCurrentFaction(state) {
  const prev = state.diplomacy.playerFactionId;
  if (!prev || prev === 'player') return;
  state.diplomacy.playerFactionId = null;
  changeRelation(state, prev, -10);
}

export function conquerSettlementForPlayer(state, settlementId) {
  const oldOwner = getSettlementOwner(state, settlementId);
  if (oldOwner && oldOwner !== 'player') {
    declareWarOnFaction(state, oldOwner);
  }

  state.diplomacy.settlementOwners[settlementId] = 'player';
  // Bağlı köyleri de oyuncunun krallığına geçer!
  for (const s of SETTLEMENTS) {
    if (s.parentCityId === settlementId) {
      state.diplomacy.settlementOwners[s.id] = 'player';
    }
  }

  // Kendi bağımsız krallığını otomatik ilan et
  state.diplomacy.playerFactionId = 'player';
  state.stats.citiesConquered = (state.stats.citiesConquered || 0) + 1;
}

export function getPlayerOwnedSettlements(state) {
  return SETTLEMENTS.filter((s) => getSettlementOwner(state, s.id) === 'player');
}

export function getDailyTaxIncome(state) {
  let total = 0;
  for (const s of SETTLEMENTS) {
    if (getSettlementOwner(state, s.id) === 'player') {
      total += s.type === 'city' ? 85 : 22;
    }
  }
  // Bir krallığa paralı asker bağlıysan günlük 35 altın maaş desteği
  if (state.diplomacy.playerFactionId && state.diplomacy.playerFactionId !== 'player') {
    total += 35;
  }
  return total;
}

export function getRelationLabel(score, atWar) {
  if (atWar) return { text: 'SAVAŞTA', cls: 'profit-neg' };
  if (score >= 30) return { text: 'Müttefik', cls: 'profit-pos' };
  if (score >= 10) return { text: 'Dost', cls: 'profit-pos' };
  if (score <= -20) return { text: 'Düşmanca', cls: 'profit-neg' };
  return { text: 'Nötr', cls: 'text-gold' };
}
