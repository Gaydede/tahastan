/**
 * TAHASTAN - Hayatta Kalma, Erzak Tüketimi, Günlük Maaş, Moral/Firar ve Karanlık Olaylar
 */

import { WORLD_CONFIG } from '../../data/worldData.js?v=4';
import { GOODS } from '../../data/goodsData.js?v=4';
import { DARK_EVENTS } from '../../data/eventsData.js?v=4';
import {
  getPartyCount,
  getDailyUpkeep,
  removeRandomTroop,
  removeGoodFromInventory,
  addTroops,
  addGoodToInventory,
  grantPartyXp,
} from './state.js';

/**
 * Geçen oyun saati (hoursDelta) boyunca erzak, maaş, moral, firar ve olayları işler.
 */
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

  // Eğer erzak sıfırlandıysa kargodaki yenilebilir mallardan otomatik 1 çuval tüket
  if (state.food <= 0.05) {
    const eaten = autoConsumeCargoFood(state);
    if (eaten) {
      onNotify?.(`🍞 Erzak tükendi; kargodan ${eaten.name} açıldı (+${eaten.foodValue} Erzak).`);
    }
  }

  // 2. Açlık veya Bol Erzak Moral Etkisi
  if (state.food <= 0.01) {
    state.morale = Math.max(0, state.morale - starvationMoraleLossPerHour * hoursDelta);
  } else if (!state.player.inCursedZone && state.morale < 65) {
    // Normal yolda tok birlik zamanla hafif toparlanır
    state.morale = Math.min(65, state.morale + 0.18 * hoursDelta);
  }

  // 3. Lanetli Bölge Moral Düşüşü
  if (state.player.inCursedZone) {
    const intensity = state.player.inCursedZone.curseIntensity || 1.0;
    state.morale = Math.max(0, state.morale - cursedMoraleLossPerHour * intensity * hoursDelta);
    state.survival.cursedHourAccumulator += hoursDelta;
  } else {
    state.survival.cursedHourAccumulator = Math.max(0, state.survival.cursedHourAccumulator - hoursDelta * 0.5);
  }

  // 4. Günlük Asker Maaşı (Yeni güne geçilince)
  if (state.day > state.survival.lastWageDay) {
    state.survival.lastWageDay = state.day;
    const upkeep = getDailyUpkeep(state);
    if (upkeep > 0) {
      if (state.gold >= upkeep) {
        state.gold -= upkeep;
        onNotify?.(`💰 Gün ${state.day}: Birlik maaşı ödendi (-${upkeep} Altın).`);
      } else {
        state.gold = 0;
        state.morale = Math.max(0, state.morale - 14);
        onNotify?.(`⚠ Maaş ödenemedi! Askerlerin morali sert düştü.`);
      }
    }
  }

  // 5. Düşük Moralde Firar (Moral < 25)
  if (state.morale < 25 && getPartyCount(state) > 1) {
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

  // 6. Kaptan çok yavaş iyileşir (tok ve lanetsiz bölgedeyse)
  if (state.food > 0 && !state.player.inCursedZone && state.captainHp < state.maxCaptainHp) {
    state.captainHp = Math.min(state.maxCaptainHp, state.captainHp + 0.65 * hoursDelta);
  }

  // 7. Karanlık Fantezi Olay Kartı Tetikleyici (Sadece yürürken ve modal kapalıyken)
  state.survival.eventCooldown = Math.max(0, state.survival.eventCooldown - hoursDelta);
  if (state.player.isMoving && !state.modalOpen && state.survival.eventCooldown <= 0) {
    const inCursed = state.player.inCursedZone;
    // Lanetli bölgede çok daha yüksek tetiklenme şansı
    const chancePerHour = inCursed ? 0.32 : 0.032;
    if (Math.random() < chancePerHour * hoursDelta) {
      const event = pickEventForLocation(inCursed?.id || 'road');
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

/**
 * Bir olay seçim sonucunu oyun durumuna uygular ve özet etiketlerini döndürür.
 */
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

  state.stats.eventsResolved += 1;
  return badges;
}
