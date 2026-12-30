/**
 * TAHASTAN - Mobil Yerleşim Menüsü (Asker Toplama, Pazar/Ticaret, Dinlenme, Bilgi)
 */

import { CULTURES } from '../../data/culturesData.js?v=4';
import { GOODS } from '../../data/goodsData.js?v=4';
import { TROOPS } from '../../data/troopsData.js?v=4';
import {
  getPartyCount,
  getCargoCount,
  addTroops,
  addGoodToInventory,
  removeGoodFromInventory,
} from '../core/state.js';
import {
  ensureSettlementFresh,
  getGoodPrices,
  getRecruitCost,
  getRestOffer,
} from '../core/economy.js';
import { saveGameState } from '../core/storage.js';
import { sound } from '../core/audio.js';

export function createSettlementModal(state, { showToast, onTimeJump, onStateChange }) {
  const modal = document.getElementById('settlement-modal');
  const btnClose = document.getElementById('btn-close-settlement');
  const elEyebrow = document.getElementById('settlement-type-culture');
  const elTitle = document.getElementById('settlement-title');
  const elMetaStrip = document.getElementById('settlement-quick-meta');
  const tabsBar = document.getElementById('settlement-tabs');
  const contentEl = document.getElementById('settlement-tab-content');

  let currentSettlement = null;
  let activeTab = 'recruit'; // 'recruit' | 'trade' | 'rest' | 'info'

  function open(settlement, initialTab = 'recruit') {
    currentSettlement = settlement;
    activeTab = initialTab;
    state.modalOpen = true;
    state.time.isWaitingToggle = false;
    state.time.isWaitingHold = false;

    ensureSettlementFresh(state, settlement.id);
    modal.classList.remove('hidden');
    render();
  }

  function close() {
    modal.classList.add('hidden');
    currentSettlement = null;
    state.modalOpen = false;
    saveGameState(state);
    onStateChange?.();
  }

  btnClose.addEventListener('click', close);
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
    if (!currentSettlement) return;
    const s = currentSettlement;
    const rt = ensureSettlementFresh(state, s.id);
    const culture = CULTURES[s.cultureId];
    const typeLabel = s.type === 'city' ? 'ŞEHİR' : 'KÖY';

    elEyebrow.textContent = `${typeLabel} · ${(culture?.name || s.cultureId).toLocaleUpperCase('tr-TR')}`;
    elTitle.textContent = s.name;

    elMetaStrip.innerHTML = `
      <span>◆ ${Math.floor(state.gold)} Altın</span>
      <span>⚔ ${getPartyCount(state)}/${state.maxPartySize}</span>
      <span>🎒 ${getCargoCount(state)}/${state.maxCargo}</span>
      <span>🍞 ${Math.floor(state.food)} Erzak</span>
    `;

    tabsBar.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === activeTab);
    });

    if (activeTab === 'recruit') renderRecruitTab(s, rt);
    else if (activeTab === 'trade') renderTradeTab(s, rt);
    else if (activeTab === 'rest') renderRestTab(s);
    else renderInfoTab(s, culture);
  }

  function renderRecruitTab(s, rt) {
    const partyCount = getPartyCount(state);
    const freeSlots = state.maxPartySize - partyCount;
    const subtitle =
      s.type === 'village'
        ? 'Köy meydanında sancağına katılmaya hazır yerel acemiler:'
        : 'Şehir hanında kılıcını altına kiralayan savaşçılar ve paralı askerler:';

    const rows = rt.recruits
      .map((rec) => {
        const def = TROOPS[rec.troopId];
        if (!def) return '';
        const cost = getRecruitCost(s, rec.troopId);
        const canBuyOne = rec.count > 0 && freeSlots > 0 && state.gold >= cost;
        const maxAffordable = Math.min(rec.count, freeSlots, Math.floor(state.gold / cost));

        return `
          <div class="list-row">
            <div class="list-row__info">
              <div class="list-row__title">
                ${def.name}
                <span class="tier-pill">Sv.${def.tier}</span>
              </div>
              <div class="list-row__sub">
                Can ${def.hp} · Hasar ${def.damage} · Zırh ${def.armor} · Maaş ${def.upkeep}/gün
              </div>
              <div class="list-row__meta">
                Mevcut: <strong>${rec.count}</strong> · Ücret: <strong class="text-gold">${cost} Altın</strong>
              </div>
            </div>
            <div class="list-row__actions">
              <button type="button" class="mini-btn mini-btn--gold" data-recruit="${rec.troopId}" data-qty="1" ${canBuyOne ? '' : 'disabled'}>+1 Al</button>
              <button type="button" class="mini-btn" data-recruit="${rec.troopId}" data-qty="${maxAffordable}" ${maxAffordable >= 2 ? '' : 'disabled'}>Tümü (${maxAffordable})</button>
            </div>
          </div>
        `;
      })
      .join('');

    contentEl.innerHTML = `
      <p class="tab-intro">${subtitle}</p>
      <div class="list-stack">${rows || '<div class="empty-note">Şu an toplanacak asker yok. Yarın tekrar uğra.</div>'}</div>
    `;

    contentEl.querySelectorAll('[data-recruit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const troopId = btn.dataset.recruit;
        const qty = Number(btn.dataset.qty || 1);
        handleRecruit(s, rt, troopId, qty);
      });
    });
  }

  function handleRecruit(s, rt, troopId, requestedQty) {
    const rec = rt.recruits.find((r) => r.troopId === troopId);
    const def = TROOPS[troopId];
    if (!rec || !def || requestedQty <= 0) return;

    const cost = getRecruitCost(s, troopId);
    const freeSlots = state.maxPartySize - getPartyCount(state);
    const qty = Math.min(requestedQty, rec.count, freeSlots, Math.floor(state.gold / cost));
    if (qty <= 0) {
      showToast(freeSlots <= 0 ? 'Birlik kapasitesi dolu!' : 'Yeterli altın yok!');
      return;
    }

    state.gold -= qty * cost;
    rec.count -= qty;
    addTroops(state, troopId, qty);
    sound.playCoin();
    saveGameState(state);
    onStateChange?.();
    showToast(`⚔ +${qty} ${def.name} birliğe katıldı!`);
    render();
  }

  function renderTradeTab(s, rt) {
    const rationCost = s.type === 'village' ? 18 : 24;
    const cargoCount = getCargoCount(state);

    // Önce ucuz/üretilen veya elde bulunan malları üstte göster
    const goodList = Object.values(GOODS).sort((a, b) => {
      const ownedA = state.inventory[a.id]?.qty || 0;
      const ownedB = state.inventory[b.id]?.qty || 0;
      const prodA = (s.produces || []).includes(a.id) ? 1 : 0;
      const prodB = (s.produces || []).includes(b.id) ? 1 : 0;
      const demA = (s.demands || []).includes(a.id) ? 1 : 0;
      const demB = (s.demands || []).includes(b.id) ? 1 : 0;
      return (ownedB > 0 ? 3 : 0) + prodB * 2 + demB - ((ownedA > 0 ? 3 : 0) + prodA * 2 + demA);
    });

    const rows = goodList
      .map((good) => {
        const entry = rt.market[good.id] || { stock: 0 };
        const owned = state.inventory[good.id]?.qty || 0;
        const avgBuy = state.inventory[good.id]?.avgPrice || 0;
        const { buyPrice, sellPrice, trend } = getGoodPrices(s, rt, good.id);

        if (entry.stock <= 0 && owned <= 0) return '';

        const trendBadge =
          trend === 'cheap'
            ? '<span class="price-badge price-badge--cheap">Ucuz Üretim</span>'
            : trend === 'expensive'
              ? '<span class="price-badge price-badge--high">Yüksek Kâr</span>'
              : '';

        const profitHint =
          owned > 0 && avgBuy > 0
            ? sellPrice > avgBuy
              ? `<span class="profit-pos">+${sellPrice - avgBuy} kâr/adet</span>`
              : `<span class="profit-neg">${sellPrice - avgBuy}/adet</span>`
            : '';

        const freeCargo = state.maxCargo - cargoCount;
        const maxBuy5 = Math.min(5, entry.stock, freeCargo, Math.floor(state.gold / buyPrice));
        const canBuy1 = entry.stock >= 1 && freeCargo >= 1 && state.gold >= buyPrice;

        return `
          <div class="list-row">
            <div class="list-row__info">
              <div class="list-row__title">
                ${good.name} ${good.isFood ? '🍞' : ''} ${trendBadge}
              </div>
              <div class="list-row__sub">
                Pazar: <strong>${entry.stock}</strong> · Çantanda: <strong>${owned}</strong> ${profitHint}
              </div>
              <div class="list-row__meta">
                Alış: <strong class="text-gold">${buyPrice}</strong> · Satış: <strong>${sellPrice}</strong>
              </div>
            </div>
            <div class="list-row__actions list-row__actions--trade">
              <button type="button" class="mini-btn mini-btn--gold" data-trade="buy" data-good="${good.id}" data-qty="1" ${canBuy1 ? '' : 'disabled'}>Al +1</button>
              <button type="button" class="mini-btn" data-trade="buy" data-good="${good.id}" data-qty="${maxBuy5}" ${maxBuy5 >= 2 ? '' : 'disabled'}>+${maxBuy5}</button>
              <button type="button" class="mini-btn mini-btn--sell" data-trade="sell" data-good="${good.id}" data-qty="1" ${owned >= 1 ? '' : 'disabled'}>Sat -1</button>
              <button type="button" class="mini-btn mini-btn--sell" data-trade="sell" data-good="${good.id}" data-qty="${owned}" ${owned >= 2 ? '' : 'disabled'}>Tümü</button>
            </div>
          </div>
        `;
      })
      .join('');

    contentEl.innerHTML = `
      <div class="ration-banner">
        <div>
          <strong>🍞 Hızlı Erzak İkmali</strong>
          <span>Birlik kumanyası (+10 Erzak) · ${rationCost} Altın</span>
        </div>
        <button type="button" id="btn-buy-rations" class="mini-btn mini-btn--gold" ${state.gold >= rationCost ? '' : 'disabled'}>+10 Erzak Al</button>
      </div>
      <div class="list-stack">${rows}</div>
    `;

    document.getElementById('btn-buy-rations')?.addEventListener('click', () => {
      if (state.gold < rationCost) return;
      state.gold -= rationCost;
      state.food += 10;
      sound.playCoin();
      saveGameState(state);
      onStateChange?.();
      showToast('🍞 +10 Erzak kumanyaya eklendi.');
      render();
    });

    contentEl.querySelectorAll('[data-trade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.trade;
        const goodId = btn.dataset.good;
        const qty = Number(btn.dataset.qty || 1);
        handleTrade(s, rt, action, goodId, qty);
      });
    });
  }

  function handleTrade(s, rt, action, goodId, qty) {
    const good = GOODS[goodId];
    const entry = rt.market[goodId] || { stock: 0, priceShift: 0 };
    if (!good || qty <= 0) return;

    const { buyPrice, sellPrice } = getGoodPrices(s, rt, goodId);

    if (action === 'buy') {
      const freeCargo = state.maxCargo - getCargoCount(state);
      const actual = Math.min(qty, entry.stock, freeCargo, Math.floor(state.gold / buyPrice));
      if (actual <= 0) {
        showToast(freeCargo <= 0 ? 'Kargo kapasitesi dolu!' : 'Yeterli altın yok!');
        return;
      }
      state.gold -= actual * buyPrice;
      entry.stock -= actual;
      addGoodToInventory(state, goodId, actual, buyPrice);
      state.stats.tradesDone += 1;
      sound.playCoin();
      showToast(`⚖ ${actual}× ${good.name} alındı (-${actual * buyPrice} Altın).`);
    } else {
      const owned = state.inventory[goodId]?.qty || 0;
      const actual = Math.min(qty, owned);
      if (actual <= 0) return;
      removeGoodFromInventory(state, goodId, actual);
      entry.stock += actual;
      state.gold += actual * sellPrice;
      state.stats.tradesDone += 1;
      sound.playCoin();
      showToast(`💰 ${actual}× ${good.name} satıldı (+${actual * sellPrice} Altın).`);
    }

    rt.market[goodId] = entry;
    saveGameState(state);
    onStateChange?.();
    render();
  }

  function renderRestTab(s) {
    const offer = getRestOffer(s);
    const canAfford = state.gold >= offer.cost;

    contentEl.innerHTML = `
      <div class="rest-card">
        <div class="rest-card__header">
          <h3>🔥 ${offer.label}</h3>
          <span class="text-gold"><strong>${offer.cost} Altın</strong></span>
        </div>
        <p class="settlement-desc">
          Sıcak yemek, kuru yatak ve sağlam surlar altında dinlenerek Kaptan canını ve birlik moralini yenile.
        </p>
        <div class="rest-stats-grid">
          <div class="meta-box">
            <div class="meta-label">Kaptan Canı</div>
            <strong>${Math.round(state.captainHp)} / ${state.maxCaptainHp}</strong>
            <span class="profit-pos"> (+${offer.hpGain})</span>
          </div>
          <div class="meta-box">
            <div class="meta-label">Birlik Morali</div>
            <strong>${Math.round(state.morale)}%</strong>
            <span class="profit-pos"> (+${offer.moraleGain}%)</span>
          </div>
        </div>
        <button type="button" id="btn-do-rest" class="primary-btn" ${canAfford ? '' : 'disabled'}>
          🔥 Dinlen ve Zamanı İlerlet (-${offer.cost} Altın)
        </button>
      </div>
    `;

    document.getElementById('btn-do-rest')?.addEventListener('click', () => {
      if (state.gold < offer.cost) return;
      state.gold -= offer.cost;
      state.captainHp = Math.min(state.maxCaptainHp, state.captainHp + offer.hpGain);
      state.morale = Math.min(100, state.morale + offer.moraleGain);
      onTimeJump?.(offer.hours);
      ensureSettlementFresh(state, s.id);
      saveGameState(state);
      onStateChange?.();
      showToast(`🔥 ${offer.hours} saat dinlenildi! Can ve moral yenilendi.`);
      render();
    });
  }

  function renderInfoTab(s, culture) {
    const produces = (s.produces || [])
      .map((id) => `<span class="tag">${GOODS[id]?.name || id}</span>`)
      .join('');
    const demands = (s.demands || [])
      .map((id) => `<span class="tag">${GOODS[id]?.name || id}</span>`)
      .join('');

    contentEl.innerHTML = `
      <p class="settlement-desc">${s.description || ''}</p>
      ${culture ? `<p class="settlement-footer-note"><strong>${culture.name}:</strong> ${culture.summary}</p>` : ''}
      <div class="settlement-meta-grid">
        <div class="meta-box">
          <div class="meta-label">Üretim (Ucuz)</div>
          <div class="meta-tags">${produces}</div>
        </div>
        <div class="meta-box">
          <div class="meta-label">Talep (Pahalı)</div>
          <div class="meta-tags">${demands}</div>
        </div>
      </div>
      <div class="settlement-footer-note">
        Garnizon: ~${s.garrisonSize || 0} asker · Koordinat: (${s.x}, ${s.z})
      </div>
    `;
  }

  return {
    open,
    close,
  };
}
