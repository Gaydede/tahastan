/**
 * TAHASTAN - Faz 5: Hayatta Kalma, Vergi Geliri, Kervan Riski Olayları & Şifacı Bonusu
 */

import { WORLD_CONFIG } from '../../data/worldData.js?v=5';
import { GOODS } from '../../data/goodsData.js?v=5';
import { DARK_EVENTS } from '../../data/eventsData.js?v=5';
import {
  getPartyCount,
  getDailyUpkeep,
  getCargoValue,
  hasCompanion,
  removeRandomTroop,
  removeGoodFromInventory,
  addTroops,
  addGoodToInventory,
  grantPartyXp,
  stealCargoFraction,
} from './state.js';
import { getDailyTaxIncome } from './diplomacy.js';
import { rollDailyMarketShock } from './economy.js';

export function updateSurvival(state, hoursDelta, { onNotify, onTriggerEvent }) {
  if (hoursDelta <= 0) return;

  const {
    foodPerSoldierPerDay,
    cursedMoraleLossPerHour,
    starvationMoraleLossPerHour,
    eventCooldownHours,
  } = WORLD_CONFIG.gameplay;

  const partySize = Math.max(1, getPartyCount(state));

  // 1. Erzak Tüketimi
  const foodConsumed = (partySize * foodPerSoldierPerDay * hoursDelta) / 24;
  state.food = Math.max(0, state.food - foodConsumed);

  if (state.food <= 0.05) {
    const eaten = autoConsumeCargoFood(state);
    if (eaten) {
      onNotify?.(`🍞 Erzak tükendi; kargodan ${eaten.name} açıldı (+${eaten.foodValue} Erzak).`);
    }
  }

  // 2. Açlık veya Tokluk Moral Etkisi
  if (state.food <= 0.01) {
    state.morale = Math.max(0, state.morale - starvationMoraleLossPerHour * hoursDelta);
  } else if (!state.player.inCursedZone && state.morale < 65) {
    state.morale = Math.min(65, state.morale + 0.18 * hoursDelta);
  }

  // 3. Tehlike Bölgesi Moral Düşüşü
  if (state.player.inCursedZone) {
    const intensity = state.player.inCursedZone.curseIntensity || 1.0;
    state.morale = Math.max(0, state.morale - cursedMoraleLossPerHour * intensity * hoursDelta);
    state.survival.cursedHourAccumulator += hoursDelta;
  } else {
    state.survival.cursedHourAccumulator = Math.max(0, state.survival.cursedHourAccumulator - hoursDelta * 0.5);
  }

  // 4. Günlük Gelir (Şehir Vergisi/Maaş), Asker Ücreti & Piyasa Söylentisi
  if (state.day > state.survival.lastWageDay) {
    state.survival.lastWageDay = state.day;

    const taxIncome = getDailyTaxIncome(state);
    const upkeep = getDailyUpkeep(state);
    const net = taxIncome - upkeep;

    if (taxIncome > 0) {
      state.gold += taxIncome;
    }

    if (upkeep > 0) {
      if (state.gold >= upkeep) {
        state.gold -= upkeep;
        if (taxIncome > 0) {
          onNotify?.(`👑 Gün ${state.day}: +${taxIncome} Vergi, -${upkeep} Maaş (Net ${net >= 0 ? '+' : ''}${net} Altın).`);
        } else {
          onNotify?.(`💰 Gün ${state.day}: Birlik maaşı ödendi (-${upkeep} Altın).`);
        }
      } else {
        state.gold = 0;
        state.morale = Math.max(0, state.morale - 14);
        onNotify?.('⚠ Maaş ödenemedi! Askerlerin morali sert düştü.');
      }
    } else if (taxIncome > 0) {
      onNotify?.(`👑 Gün ${state.day}: Krallık vergisi toplandı (+${taxIncome} Altın).`);
    }

    // Yeni günün piyasa şoku (Kıtlık / Bolluk)
    state.marketShock = rollDailyMarketShock(state.day);
  }

  // 5. Düşük Moralde Firar
  if (state.morale < 25 && state.troops.length > 0) {
    state.survival.desertionProgress += hoursDelta * (state.food <= 0.01 ? 0.35 : 0.18);
    if (state.survival.desertionProgress >= 1.0) {
      state.survival.desertionProgress = 0;
      const deserterName = removeRandomTroop(state);
      if (deserterName) {
        onNotify?.(`⚑ Düşük moral yüzünden 1 ${deserterName} birlikten firar etti!`);
      }
    }
  } else {
    state.survival.desertionProgress = 0;
  }

  // 6. Kaptan İyileşmesi (Şifacı Meryem varsa 2.5 kat hızlı!)
  if (state.food > 0 && !state.player.inCursedZone && state.captainHp < state.maxCaptainHp) {
    const healRate = hasCompanion(state, 'meryem') ? 1.85 : 0.65;
    state.captainHp = Math.min(state.maxCaptainHp, state.captainHp + healRate * hoursDelta);
  }

  // 7. Olay Kartı Tetikleyici (Tehlike bölgesi + Yüklü Kervan Riski + Yol)
  state.survival.eventCooldown = Math.max(0, state.survival.eventCooldown - hoursDelta);
  if (state.player.isMoving && !state.modalOpen && state.survival.eventCooldown <= 0) {
    const inCursed = state.player.inCursedZone;
    const cargoVal = getCargoValue(state);
    const isRichCaravan = cargoVal >= 160;

    let zoneTag = 'road';
    let chancePerHour = 0.028;

    if (inCursed) {
      zoneTag = inCursed.id;
      chancePerHour = 0.28;
    } else if (isRichCaravan) {
      // Değerli kargo taşırken gümrük, tekerlek kırılması veya kaçakçı olayları tetiklenir!
      zoneTag = 'caravan';
      chancePerHour = 0.16;
    }

    if (Math.random() < chancePerHour * hoursDelta) {
      const event = pickEventForLocation(zoneTag);
      if (event) {
        state.survival.eventCooldown = eventCooldownHours;
        onTriggerEvent?.(event);
      }
    }
  }
}

function autoConsumeCargoFood(state) {
  for (const [goodId, item] of Object.entries(state.inventory)) {
    const def = GOODS[goodId];
    if (def?.isFood && item?.qty > 0) {
      removeGoodFromInventory(state, goodId, 1);
      state.food += def.foodValue || 6;
      return def;
    }
  }
  return null;
}

function pickEventForLocation(zoneId) {
  const pool = DARK_EVENTS.filter((ev) => ev.zoneIds.includes(zoneId));
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function applyEventOutcome(state, outcome) {
  const fx = outcome.effects || {};
  const badges = [];

  if (fx.gold) {
    state.gold = Math.max(0, state.gold + fx.gold);
    badges.push(`${fx.gold > 0 ? '+' : ''}${fx.gold} Altın`);
  }
  if (fx.food) {
    state.food = Math.max(0, state.food + fx.food);
    badges.push(`${fx.food > 0 ? '+' : ''}${fx.food} Erzak`);
  }
  if (fx.morale) {
    state.morale = Math.max(0, Math.min(100, state.morale + fx.morale));
    badges.push(`${fx.morale > 0 ? '+' : ''}${fx.morale} Moral`);
  }
  if (fx.hp) {
    state.captainHp = Math.max(10, Math.min(state.maxCaptainHp, state.captainHp + fx.hp));
    badges.push(`${fx.hp > 0 ? '+' : ''}${fx.hp} Kaptan Canı`);
  }
  if (fx.xpAll) {
    grantPartyXp(state, fx.xpAll);
    badges.push(`+${fx.xpAll} Birlik TP`);
  }
  if (fx.good) {
    const added = addGoodToInventory(state, fx.good.id, fx.good.qty, 0);
    const gName = GOODS[fx.good.id]?.name || fx.good.id;
    if (added > 0) badges.push(`+${added} ${gName}`);
  }
  if (fx.recruit) {
    const added = addTroops(state, fx.recruit.id, fx.recruit.qty);
    if (added > 0) badges.push(`+${added} Yeni Asker`);
  }
  if (fx.loseCargoPct) {
    const lost = stealCargoFraction(state, fx.loseCargoPct);
    if (lost > 0) badges.push(`📦 -${lost} Kargo Kaybı`);
  }

  state.stats.eventsResolved += 1;
  return badges;
}
