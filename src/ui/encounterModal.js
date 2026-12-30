/**
 * TAHASTAN - Düşman Karşılaşması & Taktik Çatışma (Faz 2)
 * Faz 3'te "Çarpışmaya Gir" butonu doğrudan 3D Savaş Arenası'nı açacaktır.
 */

import { GOODS } from '../../data/goodsData.js?v=5';
import {
  getPartyCount,
  getPartyCombatPower,
  getCargoValue,
  removeRandomTroop,
  grantPartyXp,
  addGoodToInventory,
  stealCargoFraction,
} from '../core/state.js';
import { saveGameState } from '../core/storage.js';

export function createEncounterModal(state, { onEnterArena3D, onVictory, onDisengage, onStateChange }) {
  const modal = document.getElementById('encounter-modal');
  const elEyebrow = document.getElementById('encounter-eyebrow');
  const elTitle = document.getElementById('encounter-title');
  const elDesc = document.getElementById('encounter-desc');
  const elCompare = document.getElementById('encounter-compare');
  const elActions = document.getElementById('encounter-actions');
  const elResult = document.getElementById('encounter-result');

  let activeBand = null;

  function open(band) {
    activeBand = band;
    state.modalOpen = true;
    state.time.isWaitingToggle = false;
    state.time.isWaitingHold = false;

    const playerPower = getPartyCombatPower(state);
    const enemyPower = band.count * band.template.powerPerUnit;
    const ratio = playerPower / Math.max(1, enemyPower);

    const oddsLabel =
      ratio >= 1.25
        ? '<span class="profit-pos">Avantajlısın</span>'
        : ratio >= 0.85
          ? '<span class="text-gold">Dengeli Çarpışma</span>'
          : '<span class="profit-neg">Tehlikeli Düşman</span>';

    const cargoVal = getCargoValue(state);
    const bribeCost = Math.max(25, Math.round(band.count * 12 + cargoVal * 0.12));

    elEyebrow.textContent = `KARŞILAŞMA · ${band.template.name.toLocaleUpperCase('tr-TR')}`;
    elTitle.textContent = `${band.template.name} (${band.count} Savaşçı)`;
    elDesc.textContent =
      cargoVal >= 150
        ? `${band.template.description} Yüklü kervanını fark ettiler — yenilirsen kargonu yağmalayacaklar!`
        : band.template.description;

    elCompare.innerHTML = `
      <div class="meta-box">
        <div class="meta-label">Senin Birliğin</div>
        <strong>${getPartyCount(state)} Asker · Güç ${Math.round(playerPower)}</strong>
      </div>
      <div class="meta-box">
        <div class="meta-label">Düşman Gücü</div>
        <strong>${band.count} Düşman · Güç ${Math.round(enemyPower)}</strong>
        <div>${oddsLabel}</div>
      </div>
    `;

    elResult.classList.add('hidden');
    elResult.innerHTML = '';
    elActions.classList.remove('hidden');

    elActions.innerHTML = `
      <button type="button" id="btn-clash-3d" class="choice-card choice-card--combat">
        <strong>⚔ 3D Savaş Arenasına Gir (Kendin Savaş)</strong>
        <span>Kılıç, kalkan, joystick ve birlik emirleriyle canlı 3D muharebe!</span>
      </button>
      <button type="button" id="btn-clash-fight" class="choice-card">
        <strong>⚡ Hızlı Taktik Çatışma (Oto-Savaş)</strong>
        <span>Askerlerini otomatik çarpıştırıp anında sonucu gör</span>
      </button>
      <button type="button" id="btn-clash-bribe" class="choice-card" ${state.gold >= bribeCost ? '' : 'disabled'}>
        <strong>💰 Haraç Öde ve Geç (-${bribeCost} Altın${cargoVal > 0 ? ' + %20 Kargo' : ''})</strong>
        <span>Savaşmadan geçiş ama kargodan pay alırlar</span>
      </button>
      <button type="button" id="btn-clash-flee" class="choice-card">
        <strong>🏃 Geri Çekil (-6 Moral)</strong>
        <span>Çatışmadan sıyrılıp uzaklaş</span>
      </button>
    `;

    document.getElementById('btn-clash-3d')?.addEventListener('click', () => {
      const targetBand = band;
      modal.classList.add('hidden');
      activeBand = null;
      state.modalOpen = false;
      onEnterArena3D?.(targetBand);
    });
    document.getElementById('btn-clash-fight')?.addEventListener('click', () => resolveBattle(band, playerPower, enemyPower));
    document.getElementById('btn-clash-bribe')?.addEventListener('click', () => {
      state.gold = Math.max(0, state.gold - bribeCost);
      const stolen = cargoVal > 0 ? stealCargoFraction(state, 0.2) : 0;
      onDisengage?.(band);
      const badges = [`-${bribeCost} Altın`];
      if (stolen > 0) badges.push(`📦 -${stolen} Kargo`);
      showResult(
        'Haraç ödendi. Yağmacılar gülerek yolu açtı; kargodan paylarını alıp uzaklaştılar.',
        badges
      );
    });
    document.getElementById('btn-clash-flee')?.addEventListener('click', () => {
      state.morale = Math.max(0, state.morale - 6);
      onDisengage?.(band);
      showResult(
        'Sancağını toplayıp hızla geri çekildin. Birliğin yara almadı ama askerlerin morali biraz düştü.',
        ['-6 Moral']
      );
    });

    modal.classList.remove('hidden');
  }

  function resolveBattle(band, playerPower, enemyPower) {
    const rollPlayer = playerPower * (0.85 + Math.random() * 0.32);
    const rollEnemy = enemyPower * (0.85 + Math.random() * 0.32);
    const won = rollPlayer >= rollEnemy;
    const t = band.template;

    if (won) {
      const margin = Math.max(0.05, Math.min(1, (rollPlayer - rollEnemy) / Math.max(1, rollPlayer)));
      const hpLoss = Math.round((1 - margin) * 24 + Math.random() * 6);
      state.captainHp = Math.max(15, state.captainHp - hpLoss);

      let lostTroopName = null;
      if (margin < 0.28 && getPartyCount(state) > 2 && Math.random() < 0.55) {
        lostTroopName = removeRandomTroop(state);
      }

      const goldGain = randInt(t.goldReward[0], t.goldReward[1]);
      const foodGain = randInt(t.foodReward[0], t.foodReward[1]);
      const lootId = t.lootGoods[Math.floor(Math.random() * t.lootGoods.length)];
      const lootAdded = lootId ? addGoodToInventory(state, lootId, 1, 0) : 0;

      state.gold += goldGain;
      state.food += foodGain;
      state.morale = Math.min(100, state.morale + 8);
      state.stats.battlesWon += 1;
      grantPartyXp(state, t.xpReward);

      onVictory?.(band);

      const badges = [`+${goldGain} Altın`, `+${t.xpReward} Birlik TP`, '+8 Moral'];
      if (foodGain > 0) badges.push(`+${foodGain} Erzak`);
      if (lootAdded > 0) badges.push(`+1 ${GOODS[lootId]?.name || lootId}`);
      if (hpLoss > 0) badges.push(`-${hpLoss} Kaptan Canı`);
      if (lostTroopName) badges.push(`☠ 1 ${lostTroopName} düştü`);

      showResult(
        `Zafer! ${t.name} dağıldı ve savaş meydanındaki ganimetleri topladın. Birliklerin tecrübe kazandı — Birlik menüsünden terfi kontrolü yapabilirsin!`,
        badges
      );
    } else {
      const hpLoss = 26 + randInt(0, 14);
      const goldLost = Math.min(state.gold, randInt(15, 45));
      const stolenCargo = stealCargoFraction(state, 0.35);
      state.captainHp = Math.max(10, state.captainHp - hpLoss);
      state.gold -= goldLost;
      state.morale = Math.max(5, state.morale - 14);

      const lostTroop = getPartyCount(state) > 1 ? removeRandomTroop(state) : null;
      onDisengage?.(band);

      const badges = [`-${hpLoss} Kaptan Canı`, '-14 Moral'];
      if (goldLost > 0) badges.push(`-${goldLost} Altın`);
      if (stolenCargo > 0) badges.push(`📦 -${stolenCargo} Kargo Yağmalandı`);
      if (lostTroop) badges.push(`☠ 1 ${lostTroop} düştü`);

      showResult(
        `Ağır çarpışma! ${t.name} hattını yardı ve kargonun bir kısmını yağmaladı!`,
        badges
      );
    }
  }

  function showResult(text, badges) {
    elActions.classList.add('hidden');
    elResult.classList.remove('hidden');
    elResult.innerHTML = `
      <p class="event-outcome-text">${text}</p>
      <div class="outcome-badges">${badges.map((b) => `<span class="tag">${b}</span>`).join('')}</div>
      <button type="button" id="btn-encounter-done" class="primary-btn">Haritaya Dön</button>
    `;
    saveGameState(state);
    onStateChange?.();
    document.getElementById('btn-encounter-done')?.addEventListener('click', close);
  }

  function close() {
    modal.classList.add('hidden');
    activeBand = null;
    state.modalOpen = false;
    onStateChange?.();
  }

  return {
    open,
    close,
    isActive: () => Boolean(activeBand),
  };
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}
