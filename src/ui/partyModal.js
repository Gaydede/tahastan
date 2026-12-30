/**
 * TAHASTAN - Faz 5: Birlik, Yoldaşlar, Terfi (TP), Kargo Riski ve Hedef Rehberi
 */

import { TROOPS } from '../../data/troopsData.js?v=5';
import { GOODS } from '../../data/goodsData.js?v=5';
import { COMPANIONS } from '../../data/companionsData.js?v=5';
import {
  XP_PER_UPGRADE,
  getPartyCount,
  getDailyUpkeep,
  getPartyCombatPower,
  getCargoCount,
  getMaxCargo,
  getCargoValue,
  getPlayerMoveSpeed,
  upgradeTroop,
  removeGoodFromInventory,
} from '../core/state.js';
import { saveGameState } from '../core/storage.js';
import { sound } from '../core/audio.js';

export function createPartyModal(state, { showToast, onStateChange }) {
  const modal = document.getElementById('party-modal');
  const btnOpen = document.getElementById('btn-open-party');
  const btnClose = document.getElementById('btn-close-party');
  const tabsBar = document.getElementById('party-tabs');
  const contentEl = document.getElementById('party-tab-content');
  const summaryEl = document.getElementById('party-quick-meta');

  let activeTab = 'troops';

  function open(tab = 'troops') {
    activeTab = tab;
    state.modalOpen = true;
    state.time.isWaitingToggle = false;
    state.time.isWaitingHold = false;
    modal.classList.remove('hidden');
    render();
  }

  function close() {
    modal.classList.add('hidden');
    state.modalOpen = false;
    saveGameState(state);
    onStateChange?.();
  }

  btnOpen?.addEventListener('click', () => open('troops'));
  btnClose?.addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  tabsBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    activeTab = btn.dataset.tab;
    render();
  });

  function render() {
    const partyCount = getPartyCount(state);
    const upkeep = getDailyUpkeep(state);
    const power = Math.round(getPartyCombatPower(state));
    const speed = getPlayerMoveSpeed(state).toFixed(1);

    summaryEl.innerHTML = `
      <span>❤ Kaptan: ${Math.round(state.captainHp)}/${state.maxCaptainHp}</span>
      <span>⚔ Güç: ${power}</span>
      <span>💰 Maaş: ${upkeep}/gün</span>
      <span>🏃 Hız: ${speed}</span>
    `;

    tabsBar.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === activeTab);
    });

    if (activeTab === 'troops') renderTroopsTab(partyCount);
    else if (activeTab === 'cargo') renderCargoTab();
    else renderGuideTab(partyCount);
  }

  function renderTroopsTab(partyCount) {
    const compRows = (state.companions || [])
      .map((cId) => {
        const c = COMPANIONS.find((x) => x.id === cId);
        if (!c) return '';
        return `
          <div class="list-row list-row--hero">
            <div class="list-row__info">
              <div class="list-row__title">⭐ ${c.name} <span class="tier-pill">${c.role}</span></div>
              <div class="list-row__sub">${c.bonusText}</div>
            </div>
          </div>
        `;
      })
      .join('');

    const rows = state.troops
      .map((entry) => {
        const def = TROOPS[entry.id];
        if (!def) return '';
        const nextId = def.upgradeTo?.[0];
        const nextDef = nextId ? TROOPS[nextId] : null;
        const xpPct = Math.min(100, Math.round(((entry.xp || 0) / XP_PER_UPGRADE) * 100));
        const upgradeCost = nextDef ? Math.max(12, Math.round((nextDef.recruitCost - def.recruitCost) * 0.7)) : 0;
        const canUpgrade = Boolean(nextDef && (entry.xp || 0) >= XP_PER_UPGRADE && state.gold >= upgradeCost);

        return `
          <div class="list-row">
            <div class="list-row__info">
              <div class="list-row__title">
                ${def.name} <span class="tier-pill">×${entry.count}</span>
              </div>
              <div class="list-row__sub">
                Sv.${def.tier} · Can ${def.hp} · Hasar ${def.damage} · Zırh ${def.armor} · Maaş ${def.upkeep * entry.count}/gün
              </div>
              ${
                nextDef
                  ? `<div class="xp-bar-wrap">
                       <div class="xp-bar"><div class="xp-bar__fill" style="width:${xpPct}%"></div></div>
                       <span>TP ${Math.floor(entry.xp || 0)}/${XP_PER_UPGRADE} → ${nextDef.name}</span>
                     </div>`
                  : '<div class="list-row__meta">En üst seviye kıdemli birlik</div>'
              }
            </div>
            <div class="list-row__actions">
              ${
                nextDef
                  ? `<button type="button" class="mini-btn mini-btn--gold" data-upgrade-from="${entry.id}" data-upgrade-to="${nextId}" ${canUpgrade ? '' : 'disabled'}>⬆ Terfi (${upgradeCost}◆)</button>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');

    contentEl.innerHTML = `
      <p class="tab-intro">Toplam ${partyCount}/${state.maxPartySize} kişi (Yoldaşlar savaşta ölmez, sadece bayılır).</p>
      <div class="list-stack">
        ${compRows}
        ${rows || '<div class="empty-note">Şu an yalnızca Kaptan var! Köylerden ve şehir hanlarından asker topla.</div>'}
      </div>
    `;

    contentEl.querySelectorAll('[data-upgrade-from]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = upgradeTroop(state, btn.dataset.upgradeFrom, btn.dataset.upgradeTo);
        if (res.ok) {
          sound.playCoin();
          saveGameState(state);
          onStateChange?.();
          showToast(`⬆ 1 asker ${res.name} rütbesine terfi etti (-${res.cost} Altın)!`);
          render();
        } else {
          showToast(res.reason);
        }
      });
    });
  }

  function renderCargoTab() {
    const entries = Object.entries(state.inventory).filter(([, item]) => item && item.qty > 0);
    const cargoVal = getCargoValue(state);
    const riskText =
      cargoVal >= 150
        ? `<div class="trade-risk-note">⚠ <strong>Değerli Kervan (${cargoVal}◆):</strong> Yürüyüş hızın düştü (${getPlayerMoveSpeed(state).toFixed(1)}), haydutlar seni uzaktan kovalar ve yolda gümrük/pusu olayları çıkabilir!</div>`
        : `<div class="trade-info-note">🎒 Yük: <strong>${getCargoCount(state)}/${getMaxCargo(state)}</strong> · Kargo Değeri: <strong>${cargoVal}◆</strong></div>`;

    if (entries.length === 0) {
      contentEl.innerHTML = `${riskText}<div class="empty-note">Çantan boş. Şehirlerdeki Kıtlık söylentilerini takip edip yüksek kâr kovalayabilirsin!</div>`;
      return;
    }

    const rows = entries
      .map(([goodId, item]) => {
        const def = GOODS[goodId];
        if (!def) return '';
        return `
          <div class="list-row">
            <div class="list-row__info">
              <div class="list-row__title">${def.name} <span class="tier-pill">×${item.qty}</span></div>
              <div class="list-row__sub">
                Ort. Alış: ${item.avgPrice || def.basePrice} Altın · Taban Değer: ${def.basePrice} Altın
              </div>
            </div>
            <div class="list-row__actions">
              ${
                def.isFood
                  ? `<button type="button" class="mini-btn mini-btn--gold" data-eat="${goodId}">🍞 Kumanyaya Kat (+${def.foodValue})</button>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');

    contentEl.innerHTML = `${riskText}<div class="list-stack">${rows}</div>`;

    contentEl.querySelectorAll('[data-eat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const goodId = btn.dataset.eat;
        const def = GOODS[goodId];
        if (!def) return;
        const removed = removeGoodFromInventory(state, goodId, 1);
        if (removed > 0) {
          state.food += def.foodValue || 6;
          saveGameState(state);
          onStateChange?.();
          showToast(`🍞 1× ${def.name} kumanyaya eklendi (+${def.foodValue} Erzak).`);
          render();
        }
      });
    });
  }

  function renderGuideTab(partyCount) {
    const goals = [
      {
        done: state.stats.tradesDone > 0,
        title: 'Riskli Kervan Ticareti Yap',
        desc: 'Kıtlık söylentisini takip et ama gümrük, fiyat çöküşü ve haydut pusularına dikkat et.',
      },
      {
        done: (state.companions?.length || 0) > 0,
        title: 'Bir Han Yoldaşı Kirala',
        desc: 'Karakale (Boran), Sisliman (Leyla), Güneşlikent (Meryem) veya Kızılhisar (Tarkan) hanına uğra.',
      },
      {
        done: (state.stats.tournamentsWon || 0) > 0,
        title: '3D Arena Turnuvası Kazan',
        desc: 'Herhangi bir şehrin Han sekmesinden 30 Altınla 2v3 turnuvaya girip 160 Altın kap.',
      },
      {
        done: (state.stats.citiesConquered || 0) > 0,
        title: 'Bir Şehir Fethet & Krallığını Kur',
        desc: 'Güçlü bir orduyla (10+ asker) bir şehri kuşat, surları aş ve günlük vergi toplamaya başla!',
      },
      {
        done: partyCount >= 14,
        title: '14 Kişilik Savaş Birliği Kur',
        desc: 'Haydut avla, askerlerini kıdemli şövalye ve muhafızlara terfi ettir.',
      },
    ];

    const list = goals
      .map(
        (g) => `
        <div class="goal-item ${g.done ? 'is-done' : ''}">
          <span class="goal-check">${g.done ? '✓' : '○'}</span>
          <div>
            <strong>${g.title}</strong>
            <p>${g.desc}</p>
          </div>
        </div>
      `
      )
      .join('');

    contentEl.innerHTML = `<div class="goal-list">${list}</div>`;
  }

  return {
    open,
    close,
  };
}
