/**
 * TAHASTAN - Faz 5: Krallık, Diplomasi, Vergi Gelirleri & Piyasa Söylentileri Paneli
 */

import { FACTIONS } from '../../data/factionsData.js?v=5';
import { GOODS } from '../../data/goodsData.js?v=5';
import {
  getPlayerOwnedSettlements,
  getDailyTaxIncome,
  getRelationWithFaction,
  isAtWarWithFaction,
  getRelationLabel,
  joinFactionAsMercenary,
  leaveCurrentFaction,
  declareWarOnFaction,
  makePeaceWithFaction,
} from '../core/diplomacy.js';
import { saveGameState } from '../core/storage.js';
import { sound } from '../core/audio.js';

export function createKingdomModal(state, { showToast, onStateChange }) {
  const modal = document.getElementById('kingdom-modal');
  const btnOpen = document.getElementById('btn-open-kingdom');
  const btnClose = document.getElementById('btn-close-kingdom');
  const elMeta = document.getElementById('kingdom-quick-meta');
  const elBody = document.getElementById('kingdom-body');

  function open() {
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

  btnOpen?.addEventListener('click', open);
  btnClose?.addEventListener('click', close);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  function render() {
    const owned = getPlayerOwnedSettlements(state);
    const taxIncome = getDailyTaxIncome(state);
    const pfId = state.diplomacy.playerFactionId;
    const allegianceName =
      pfId === 'player'
        ? '👑 Tahastan Krallığı (Hükümdar)'
        : pfId && FACTIONS[pfId]
          ? `⚔ ${FACTIONS[pfId].name} (Paralı Asker)`
          : 'Bağımsız Sancak';

    elMeta.innerHTML = `
      <span>${allegianceName}</span>
      <span>🏰 Mülk: ${owned.length}</span>
      <span class="profit-pos">💰 Vergi/Destek: +${taxIncome}/gün</span>
    `;

    const shock = state.marketShock;
    const shockHtml = shock
      ? `
        <div class="ration-banner">
          <div>
            <strong>📜 Günlük Ticaret Söylentisi (Gün ${shock.day})</strong>
            <span>
              🔥 Kıtlık: <strong>${shock.shortage.cityName}</strong> → ${GOODS[shock.shortage.goodId]?.name || shock.shortage.goodId} (+%48 kâr) ·
              📉 Bolluk: <strong>${shock.glut.cityName}</strong> → ${GOODS[shock.glut.goodId]?.name || shock.glut.goodId}
            </span>
          </div>
        </div>
      `
      : '';

    const ownedHtml =
      owned.length > 0
        ? `<div class="meta-box">
             <div class="meta-label">Fethettiğin Topraklar</div>
             <div class="meta-tags">${owned.map((s) => `<span class="tag">👑 ${s.name}</span>`).join('')}</div>
           </div>`
        : '<p class="tab-intro">Henüz fethettiğin bir şehir yok. Bir şehre gidip <strong>🏰 Kuşat</strong> sekmesinden kale kuşatması başlatabilir veya aşağıdaki bir krallığa katılabilirsin.</p>';

    const factionRows = Object.values(FACTIONS)
      .filter((f) => f.id !== 'player')
      .map((f) => {
        const rel = getRelationWithFaction(state, f.id);
        const atWar = isAtWarWithFaction(state, f.id);
        const badge = getRelationLabel(rel, atWar);
        const isJoined = pfId === f.id;

        return `
          <div class="list-row">
            <div class="list-row__info">
              <div class="list-row__title">
                <span class="enemy-dot" style="background:${f.color}"></span>
                ${f.name}
                <span class="${badge.cls}">(${badge.text}: ${rel})</span>
              </div>
              <div class="list-row__sub">Lider: ${f.leader}</div>
            </div>
            <div class="list-row__actions">
              ${
                atWar
                  ? `<button type="button" class="mini-btn mini-btn--gold" data-peace="${f.id}">🏳 Barış (180◆)</button>`
                  : isJoined
                    ? `<button type="button" class="mini-btn" data-leave="${f.id}">Ayrıl</button>`
                    : pfId !== 'player'
                      ? `<button type="button" class="mini-btn mini-btn--sell" data-join="${f.id}">🤝 Katıl</button>
                         <button type="button" class="mini-btn dev-btn--danger" data-war="${f.id}">⚔ Savaş</button>`
                      : `<button type="button" class="mini-btn dev-btn--danger" data-war="${f.id}">⚔ Savaş</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');

    elBody.innerHTML = `
      ${shockHtml}
      ${ownedHtml}
      <div class="list-stack">${factionRows}</div>
    `;

    elBody.querySelectorAll('[data-join]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = joinFactionAsMercenary(state, btn.dataset.join);
        if (res.ok) {
          sound.playHorn();
          showToast(`🤝 ${res.name} sancağına katıldın (+35 Altın/gün destek)!`);
          saveGameState(state);
          onStateChange?.();
          render();
        } else {
          showToast(res.reason);
        }
      });
    });

    elBody.querySelectorAll('[data-leave]').forEach((btn) => {
      btn.addEventListener('click', () => {
        leaveCurrentFaction(state);
        showToast('Bağımsız sancağına geri döndün.');
        saveGameState(state);
        onStateChange?.();
        render();
      });
    });

    elBody.querySelectorAll('[data-war]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fId = btn.dataset.war;
        declareWarOnFaction(state, fId);
        sound.playHorn();
        showToast(`⚔ ${FACTIONS[fId]?.name} ile savaş ilan edildi!`);
        saveGameState(state);
        onStateChange?.();
        render();
      });
    });

    elBody.querySelectorAll('[data-peace]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fId = btn.dataset.peace;
        const res = makePeaceWithFaction(state, fId, 180);
        if (res.ok) {
          sound.playCoin();
          showToast(`🏳 ${FACTIONS[fId]?.name} ile barış sağlandı (-180 Altın).`);
          saveGameState(state);
          onStateChange?.();
          render();
        } else {
          showToast(res.reason);
        }
      });
    });
  }

  return {
    open,
    close,
  };
}
