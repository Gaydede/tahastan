/**
 * TAHASTAN - Merkezi Oyun Durumu (Faz 5: Yoldaşlar, Krallık, Kervan Riski & Kargo Ağırlığı)
 */

import { WORLD_CONFIG } from '../../data/worldData.js?v=5';
import { TROOPS } from '../../data/troopsData.js?v=5';
import { GOODS } from '../../data/goodsData.js?v=5';
import { COMPANIONS } from '../../data/companionsData.js?v=5';
import { loadGameState, saveGameState, clearGameState } from './storage.js';
import { createAllSettlementsRuntime, rollDailyMarketShock } from './economy.js';
import { createInitialDiplomacy } from './diplomacy.js';

export const XP_PER_UPGRADE = 45;

export function createInitialState() {
  const init = WORLD_CONFIG.initialState;
  const saved = loadGameState();

  const defaultTroops = init.startingTroops.map((t) => ({ ...t }));
  const troops = Array.isArray(saved?.troops) && saved.troops.length > 0
    ? saved.troops.map((t) => ({ id: t.id, count: Math.max(0, t.count), xp: t.xp || 0 })).filter((t) => t.count > 0)
    : defaultTroops;

  const baseDip = createInitialDiplomacy();
  const diplomacy = saved?.diplomacy
    ? {
        ...baseDip,
        ...saved.diplomacy,
        relations: { ...baseDip.relations, ...(saved.diplomacy.relations || {}) },
        warsWithPlayer: { ...baseDip.warsWithPlayer, ...(saved.diplomacy.warsWithPlayer || {}) },
        settlementOwners: { ...baseDip.settlementOwners, ...(saved.diplomacy.settlementOwners || {}) },
        tournamentLastDay: { ...(saved.diplomacy.tournamentLastDay || {}) },
      }
    : baseDip;

  const state = {
    mode: 'overworld',
    modalOpen: false,

    player: {
      x: saved?.player?.x ?? WORLD_CONFIG.startPosition.x,
      z: saved?.player?.z ?? WORLD_CONFIG.startPosition.z,
      targetX: null,
      targetZ: null,
      targetSettlementId: null,
      isMoving: false,
      inCursedZone: null,
    },

    gold: saved?.gold ?? init.gold,
    food: saved?.food ?? init.food,
    morale: saved?.morale ?? init.morale,
    captainHp: saved?.captainHp ?? init.captainHp,
    maxCaptainHp: saved?.maxCaptainHp ?? init.maxCaptainHp,
    maxPartySize: Math.max(init.maxPartySize, saved?.maxPartySize ?? 0),
    maxCargo: Math.max(init.maxCargo, saved?.maxCargo ?? 0),

    day: saved?.day ?? init.day,
    hour: saved?.hour ?? init.hour,

    troops,
    companions: Array.isArray(saved?.companions) ? [...saved.companions] : [],
    inventory: saved?.inventory && typeof saved.inventory === 'object' ? saved.inventory : {},
    settlementsRuntime: saved?.settlementsRuntime || createAllSettlementsRuntime(),
    diplomacy,
    marketShock: saved?.marketShock || rollDailyMarketShock(saved?.day ?? init.day),

    stats: {
      battlesWon: saved?.stats?.battlesWon ?? 0,
      tradesDone: saved?.stats?.tradesDone ?? 0,
      eventsResolved: saved?.stats?.eventsResolved ?? 0,
      tournamentsWon: saved?.stats?.tournamentsWon ?? 0,
      citiesConquered: saved?.stats?.citiesConquered ?? 0,
    },

    survival: {
      lastWageDay: saved?.survival?.lastWageDay ?? (saved?.day ?? init.day),
      eventCooldown: saved?.survival?.eventCooldown ?? 5,
      desertionProgress: 0,
      cursedHourAccumulator: 0,
    },

    time: {
      isWaitingToggle: false,
      isWaitingHold: false,
      isFlowing: false,
      speedLabel: 'DURAKLATILDI',
    },

    dev: {
      enabled: false,
      showGrid: false,
      showDecor: true,
      lastPicked: null,
    },

    lastSaveElapsed: 0,
    loadedFromSave: Boolean(saved),
  };

  return state;
}

export function hasCompanion(state, companionId) {
  return Array.isArray(state.companions) && state.companions.includes(companionId);
}

export function getMaxCargo(state) {
  return state.maxCargo + (hasCompanion(state, 'leyla') ? 15 : 0);
}

export function getPartyCount(state) {
  const soldiers = state.troops.reduce((sum, entry) => sum + entry.count, 0);
  const compCount = Array.isArray(state.companions) ? state.companions.length : 0;
  return soldiers + compCount;
}

export function getDailyUpkeep(state) {
  const troopCost = state.troops.reduce((sum, entry) => {
    const def = TROOPS[entry.id];
    return sum + (def ? def.upkeep * entry.count : 0);
  }, 0);
  const compCost = (state.companions?.length || 0) * 6;
  return troopCost + compCost;
}

export function getPartyCombatPower(state) {
  let power = (state.captainHp / state.maxCaptainHp) * 20;
  for (const entry of state.troops) {
    const def = TROOPS[entry.id];
    if (!def) continue;
    const unitScore = def.hp * 0.14 + def.damage * 0.9 + def.armor * 0.65;
    power += unitScore * entry.count;
  }
  for (const cId of state.companions || []) {
    const c = COMPANIONS.find((x) => x.id === cId);
    if (c) {
      power += c.hp * 0.15 + c.damage * 1.0 + c.armor * 0.7;
    }
  }
  if (hasCompanion(state, 'boran')) {
    power *= 1.15;
  }
  const moraleFactor = 0.72 + (Math.max(0, Math.min(100, state.morale)) / 100) * 0.42;
  return Math.max(8, power * moraleFactor);
}

export function getCargoCount(state) {
  return Object.values(state.inventory).reduce((sum, item) => sum + (item?.qty || 0), 0);
}

export function getCargoValue(state) {
  let total = 0;
  for (const [goodId, item] of Object.entries(state.inventory)) {
    if (!item || item.qty <= 0) continue;
    const def = GOODS[goodId];
    total += (def?.basePrice || 20) * item.qty;
  }
  return total;
}

/**
 * Riskli Ticaret: Ağır kargo haritada yürüyüş hızını %32'ye kadar yavaşlatır!
 * İzci Tarkan (+%16 hız) bu yükü hafifletmeye yardımcı olur.
 */
export function getPlayerMoveSpeed(state) {
  const base = WORLD_CONFIG.gameplay.playerMoveSpeed;
  const maxC = Math.max(1, getMaxCargo(state));
  const loadRatio = Math.min(1, getCargoCount(state) / maxC);
  const weightPenalty = 1 - loadRatio * 0.32;
  const scoutBonus = hasCompanion(state, 'tarkan') ? 1.16 : 1.0;
  return Math.max(8.5, base * weightPenalty * scoutBonus);
}

export function addTroops(state, troopId, count) {
  if (!TROOPS[troopId] || count <= 0) return 0;
  const freeSlots = Math.max(0, state.maxPartySize - getPartyCount(state));
  const actual = Math.min(freeSlots, count);
  if (actual <= 0) return 0;

  const existing = state.troops.find((t) => t.id === troopId);
  if (existing) {
    existing.count += actual;
  } else {
    state.troops.push({ id: troopId, count: actual, xp: 0 });
  }
  return actual;
}

export function removeRandomTroop(state) {
  if (state.troops.length === 0) return null;
  const idx = Math.floor(Math.random() * state.troops.length);
  const entry = state.troops[idx];
  const def = TROOPS[entry.id];
  entry.count -= 1;
  if (entry.count <= 0) {
    state.troops.splice(idx, 1);
  }
  return def?.name || entry.id;
}

export function grantPartyXp(state, amount) {
  if (amount <= 0) return;
  for (const entry of state.troops) {
    const def = TROOPS[entry.id];
    if (!def || !def.upgradeTo || def.upgradeTo.length === 0) continue;
    entry.xp = (entry.xp || 0) + amount;
  }
}

export function upgradeTroop(state, fromId, toId) {
  const entry = state.troops.find((t) => t.id === fromId);
  const fromDef = TROOPS[fromId];
  const toDef = TROOPS[toId];
  if (!entry || !fromDef || !toDef) return { ok: false, reason: 'Geçersiz asker.' };
  if (entry.count <= 0 || (entry.xp || 0) < XP_PER_UPGRADE) {
    return { ok: false, reason: 'Yeterli tecrübe yok.' };
  }

  const cost = Math.max(12, Math.round((toDef.recruitCost - fromDef.recruitCost) * 0.7));
  if (state.gold < cost) {
    return { ok: false, reason: `Terfi için ${cost} altın gerekli.` };
  }

  state.gold -= cost;
  entry.count -= 1;
  entry.xp = Math.max(0, entry.xp - XP_PER_UPGRADE);
  if (entry.count <= 0) {
    const idx = state.troops.indexOf(entry);
    if (idx !== -1) state.troops.splice(idx, 1);
  }

  const targetEntry = state.troops.find((t) => t.id === toId);
  if (targetEntry) {
    targetEntry.count += 1;
  } else {
    state.troops.push({ id: toId, count: 1, xp: 0 });
  }

  return { ok: true, cost, name: toDef.name };
}

export function addGoodToInventory(state, goodId, qty, unitPrice = 0) {
  if (qty <= 0) return 0;
  const free = Math.max(0, getMaxCargo(state) - getCargoCount(state));
  const actual = Math.min(free, qty);
  if (actual <= 0) return 0;

  const existing = state.inventory[goodId];
  if (!existing || existing.qty <= 0) {
    state.inventory[goodId] = { qty: actual, avgPrice: unitPrice };
  } else {
    const totalCost = existing.avgPrice * existing.qty + unitPrice * actual;
    existing.qty += actual;
    existing.avgPrice = Math.round(totalCost / existing.qty);
  }
  return actual;
}

export function removeGoodFromInventory(state, goodId, qty) {
  const existing = state.inventory[goodId];
  if (!existing || existing.qty <= 0 || qty <= 0) return 0;
  const actual = Math.min(existing.qty, qty);
  existing.qty -= actual;
  if (existing.qty <= 0) {
    delete state.inventory[goodId];
  }
  return actual;
}

/**
 * Riskli Ticaret: Yenilgide, haraçta veya başarısız blöfte kargonun bir kısmı yağmalanır.
 */
export function stealCargoFraction(state, pct = 0.3) {
  let totalLost = 0;
  for (const [goodId, item] of Object.entries(state.inventory)) {
    if (!item || item.qty <= 0) continue;
    const lost = Math.max(1, Math.round(item.qty * pct));
    totalLost += removeGoodFromInventory(state, goodId, lost);
  }
  return totalLost;
}

export function resetStateToDefault(state) {
  clearGameState();
  const fresh = createInitialState();
  Object.assign(state, fresh);
  state.loadedFromSave = false;
  saveGameState(state);
}

export function tickAutoSave(state, dt, force = false) {
  state.lastSaveElapsed += dt;
  if (force || state.lastSaveElapsed >= 4.0) {
    state.lastSaveElapsed = 0;
    saveGameState(state);
  }
}
