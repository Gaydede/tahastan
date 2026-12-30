/**
 * TAHASTAN - Faz 5: Mobil Yerleşim Menüsü
 * - Asker Toplama + Han Yoldaşları
 * - Riskli Pazar (Gümrük Vergisi, Piyasa Doygunluğu, Kıtlık Söylentisi)
 * - Han (Dinlenme + 3D Arena Turnuvası)
 * - Kuşatma (3D Kale Kuşatması & Şehir Fethetme) + Bilgi
 */

import { CULTURES } from '../../data/culturesData.js?v=5';
import { GOODS } from '../../data/goodsData.js?v=5';
import { TROOPS } from '../../data/troopsData.js?v=5';
import { COMPANIONS } from '../../data/companionsData.js?v=5';
import { FACTIONS } from '../../data/factionsData.js?v=5';
import {
  getPartyCount,
  getCargoCount,
  getMaxCargo,
  getCargoValue,
  hasCompanion,
  addTroops,
  addGoodToInventory,
  removeGoodFromInventory,
} from '../core/state.js';
import {
  ensureSettlementFresh,
  getGoodPrices,
  getTariffRate,
  canTradeInSettlement,
  getRecruitCost,
  getRestOffer,
} from '../core/economy.js';
import { getSettlementOwner, isAtWarWithFaction } from '../core/diplomacy.js';
import { saveGameState } from '../core/storage.js';
import { sound } from '../core/audio.js';

export function createSettlementModal(
  state,
  { showToast, onTimeJump, onStateChange, onStartSiege, onStartTournament }
) {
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
    const ownerId = getSettlementOwner(state, s.id);
    const ownerFaction = FACTIONS[ownerId];
    const typeLabel = s.type === 'city' ? 'ŞEHİR' : 'KÖY';

    elEyebrow.textContent =
      ownerId === 'player'
        ? `👑 SENİN ${typeLabel}İN · TAHASTAN KRALLIĞI`
        : `${typeLabel} · ${(ownerFaction?.name || culture?.name || s.cultureId).toLocaleUpperCase('tr-TR')}`;
    elTitle.textContent = s.name;

    elMetaStrip.innerHTML = `
      <span>◆ ${Math.floor(state.gold)} Altın</span>
      <span>⚔ ${getPartyCount(state)}/${state.maxPartySize}</span>
      <span>🎒 ${getCargoCount(state)}/${getMaxCargo(state)}</span>
      <span>🍞 ${Math.floor(state.food)} Erzak</span>
    `;

    tabsBar.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === activeTab);
    });

    if (activeTab === 'recruit') renderRecruitTab(s, rt);
    else if (activeTab === 'trade') renderTradeTab(s, rt);
    else if (activeTab === 'rest') renderRestTab(s);
    else renderInfoTab(s, culture, ownerId);
  }

  function renderRecruitTab(s, rt) {
    const ownerId = getSettlementOwner(state, s.id);
    if (isAtWarWithFaction(state, ownerId)) {
      contentEl.innerHTML = `
        <div class="empty-note">
          ⚔ Bu yerleşimin bağlı olduğu krallıkla <strong>savaştasın!</strong> Buradan asker toplayamazsın.
          Dilersen <strong>🏰 Kuşat / Bilgi</strong> sekmesinden şehre saldırabilirsin.
        </div>
      `;
      return;
    }

    const partyCount = getPartyCount(state);
    const freeSlots = state.maxPartySize - partyCount;

    // Bu şehir hanında bekleyen özel Yoldaş var mı?
    const localCompanions =
      s.type === 'city'
        ? COMPANIONS.filter((c) => c.homeCityId === s.id && !hasCompanion(state, c.id))
        : [];

    const compHtml = localCompanions
      .map((c) => {
        const canHire = freeSlots > 0 && state.gold >= c.hireCost;
        return `
          <div class="list-row list-row--hero">
            <div class="list-row__info">
              <div class="list-row__title">
                ⭐ ${c.name} <span class="tier-pill">${c.role} · ÖLMEZ YOLDAŞ</span>
              </div>
              <div class="list-row__sub">${c.bonusText}</div>
              <div class="list-row__meta">Ücret: <strong class="text-gold">${c.hireCost} Altın</strong> · 6 Altın/gün</div>
            </div>
            <div class="list-row__actions">
              <button type="button" class="mini-btn mini-btn--gold" data-hire-comp="${c.id}" ${canHire ? '' : 'disabled'}>Katıl</button>
            </div>
          </div>
        `;
      })
      .join('');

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
      <div class="list-stack">
        ${compHtml}
        ${rows || '<div class="empty-note">Şu an toplanacak asker yok. Yarın tekrar uğra.</div>'}
      </div>
    `;

    contentEl.querySelectorAll('[data-hire-comp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const comp = COMPANIONS.find((c) => c.id === btn.dataset.hireComp);
        if (!comp) return;
        if (state.gold < comp.hireCost || getPartyCount(state) >= state.maxPartySize) return;
        state.gold -= comp.hireCost;
        state.companions.push(comp.id);
        sound.playVictory();
        saveGameState(state);
        onStateChange?.();
        showToast(`⭐ ${comp.name} (${comp.role}) sancağına katıldı!`);
        render();
      });
    });

    contentEl.querySelectorAll('[data-recruit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        handleRecruit(s, rt, btn.dataset.recruit, Number(btn.dataset.qty || 1));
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
    if (!canTradeInSettlement(state, s)) {
      contentEl.innerHTML = `
        <div class="empty-note">
          ⚔ Savaş halinde olduğun bu şehrin pazarı sana <strong>kapalı!</strong>
          Barış yapabilir veya şehri kuşatıp ele geçirebilirsin.
        </div>
      `;
      return;
    }

    const rationCost = s.type === 'village' ? 18 : 24;
    const cargoCount = getCargoCount(state);
    const maxCargo = getMaxCargo(state);
    const tariffPct = Math.round(getTariffRate(state, s) * 100);
    const cargoValue = getCargoValue(state);
    const shock = state.marketShock;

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
        const { buyPrice, sellPrice, trend, shockTag } = getGoodPrices(s, rt, good.id, state);

        if (entry.stock <= 0 && owned <= 0) return '';

        const trendBadge = shockTag
          ? `<span class="price-badge ${shockTag === 'KITLIK!' ? 'price-badge--high' : 'price-badge--cheap'}">🔥 ${shockTag}</span>`
          : trend === 'cheap'
            ? '<span class="price-badge price-badge--cheap">Ucuz</span>'
            : trend === 'expensive'
              ? '<span class="price-badge price-badge--high">Talep Var</span>'
              : '';

        const profitHint =
          owned > 0 && avgBuy > 0
            ? sellPrice > avgBuy
              ? `<span class="profit-pos">+${sellPrice - avgBuy} net kâr</span>`
              : `<span class="profit-neg">${sellPrice - avgBuy} zarar</span>`
            : '';

        const freeCargo = maxCargo - cargoCount;
        const maxBuy5 = Math.min(5, entry.stock, freeCargo, Math.floor(state.gold / buyPrice));
        const canBuy1 = entry.stock >= 1 && freeCargo >= 1 && state.gold >= buyPrice;

        return `
          <div class="list-row">
            <div class="list-row__info">
              <div class="list-row__title">
                ${good.name} ${good.isFood ? '🍞' : ''} ${trendBadge}
              </div>
              <div class="list-row__sub">
                Stok: <strong>${entry.stock}</strong> · Çantanda: <strong>${owned}</strong> ${profitHint}
              </div>
              <div class="list-row__meta">
                Alış: <strong class="text-gold">${buyPrice}</strong> · Net Satış: <strong>${sellPrice}</strong>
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

    const riskWarning =
      cargoValue >= 150
        ? `<div class="trade-risk-note">⚠ <strong>Kervan Riski Aktif (${cargoValue}◆ yük):</strong> Haritada yavaşlarsın, haydutlar seni uzaktan kovalar ve yenilgide mal yağmalar!</div>`
        : `<div class="trade-info-note">⚖ Şehir Gümrük Vergisi: <strong>%${tariffPct}</strong> · Çok mal satarsan fiyat düşer! ${
            shock ? `· 🔥 Söylenti: <strong>${shock.shortage.cityName}</strong> şehrinde ${GOODS[shock.shortage.goodId]?.name} kıtlığı var!` : ''
          }</div>`;

    contentEl.innerHTML = `
      ${riskWarning}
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
        handleTrade(s, rt, btn.dataset.trade, btn.dataset.good, Number(btn.dataset.qty || 1));
      });
    });
  }

  function handleTrade(s, rt, action, goodId, qty) {
    const good = GOODS[goodId];
    const entry = rt.market[goodId] || { stock: 0, priceShift: 0 };
    if (!good || qty <= 0) return;

    if (action === 'buy') {
      const freeCargo = getMaxCargo(state) - getCargoCount(state);
      let bought = 0;
      let totalSpent = 0;
      // Her adet alışta piyasa fiyatı dinamik artar (stok azaldıkça pahalanır)
      for (let i = 0; i < qty; i++) {
        if (entry.stock <= 0 || bought >= freeCargo) break;
        const { buyPrice } = getGoodPrices(s, rt, goodId, state);
        if (state.gold < buyPrice) break;
        state.gold -= buyPrice;
        entry.stock -= 1;
        addGoodToInventory(state, goodId, 1, buyPrice);
        bought += 1;
        totalSpent += buyPrice;
      }
      if (bought <= 0) {
        showToast(freeCargo <= 0 ? 'Kargo kapasitesi dolu!' : 'Yeterli altın yok!');
        return;
      }
      state.stats.tradesDone += 1;
      sound.playCoin();
      showToast(`⚖ ${bought}× ${good.name} alındı (-${totalSpent} Altın).`);
    } else {
      const owned = state.inventory[goodId]?.qty || 0;
      const limit = Math.min(qty, owned);
      let sold = 0;
      let totalEarned = 0;
      // Her adet satışta piyasa doygunluğu artar ve fiyat düşer!
      for (let i = 0; i < limit; i++) {
        const { sellPrice } = getGoodPrices(s, rt, goodId, state);
        removeGoodFromInventory(state, goodId, 1);
        entry.stock += 1;
        state.gold += sellPrice;
        sold += 1;
        totalEarned += sellPrice;
      }
      if (sold <= 0) return;
      state.stats.tradesDone += 1;
      sound.playCoin();
      showToast(`💰 ${sold}× ${good.name} satıldı (+${totalEarned} Altın, gümrük sonrası).`);
    }

    rt.market[goodId] = entry;
    saveGameState(state);
    onStateChange?.();
    render();
  }

  function renderRestTab(s) {
    const offer = getRestOffer(s, state);
    const canAfford = state.gold >= offer.cost;
    const ownerId = getSettlementOwner(state, s.id);
    const atWar = isAtWarWithFaction(state, ownerId);

    const lastTourneyDay = state.diplomacy.tournamentLastDay?.[s.id] || 0;
    const tourneyReady = s.type === 'city' && !atWar && state.day > lastTourneyDay;
    const canEnterTourney = tourneyReady && state.gold >= 30;

    const tourneyCard =
      s.type === 'city'
        ? `
          <div class="rest-card">
            <div class="rest-card__header">
              <h3>🏆 3D Arena Turnuvası</h3>
              <span class="text-gold"><strong>Giriş: 30 Altın → Ödül: 160 Altın</strong></span>
            </div>
            <p class="settlement-desc">
              Şehir arenasında 2v3 gladyatör dövüşüne katıl! Askerlerin zarar görmez; kazanırsan büyük altın, moral ve şehir itibarı kazanırsın.
            </p>
            <button type="button" id="btn-start-tournament" class="choice-card choice-card--combat" ${canEnterTourney ? '' : 'disabled'}>
              <strong>🏆 ${tourneyReady ? '3D Turnuvaya Katıl (-30 Altın)' : atWar ? 'Savaşta Turnuva Kapalı' : 'Bugünkü Turnuva Tamamlandı (Yarın Gel)'}</strong>
              <span>Ödül: +160 Altın, +12 Moral, +10 Krallık İtibarı, +35 TP</span>
            </button>
          </div>
        `
        : '';

    contentEl.innerHTML = `
      ${tourneyCard}
      <div class="rest-card">
        <div class="rest-card__header">
          <h3>🔥 ${offer.label}</h3>
          <span class="text-gold"><strong>${offer.cost === 0 ? 'ÜCRETSİZ' : `${offer.cost} Altın`}</strong></span>
        </div>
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
        <button type="button" id="btn-do-rest" class="primary-btn" ${canAfford && !atWar ? '' : 'disabled'}>
          🔥 Dinlen ve Zamanı İlerlet ${offer.cost > 0 ? `(-${offer.cost} Altın)` : '(Ücretsiz)'}
        </button>
      </div>
    `;

    document.getElementById('btn-start-tournament')?.addEventListener('click', () => {
      if (!canEnterTourney) return;
      state.gold -= 30;
      state.diplomacy.tournamentLastDay[s.id] = state.day;
      const target = s;
      close();
      onStartTournament?.(target);
    });

    document.getElementById('btn-do-rest')?.addEventListener('click', () => {
      if (!canAfford || atWar) return;
      state.gold -= offer.cost;
      state.captainHp = Math.min(state.maxCaptainHp, state.captainHp + offer.hpGain);
      state.morale = Math.min(100, state.morale + offer.moraleGain);
      sound.playCoin();
      onTimeJump?.(offer.hours);
      ensureSettlementFresh(state, s.id);
      saveGameState(state);
      onStateChange?.();
      showToast(`🔥 ${offer.hours} saat dinlenildi! Can ve moral yenilendi.`);
      render();
    });
  }

  function renderInfoTab(s, culture, ownerId) {
    const produces = (s.produces || [])
      .map((id) => `<span class="tag">${GOODS[id]?.name || id}</span>`)
      .join('');
    const demands = (s.demands || [])
      .map((id) => `<span class="tag">${GOODS[id]?.name || id}</span>`)
      .join('');

    const canSiege = s.type === 'city' && ownerId !== 'player';
    const siegeSection = canSiege
      ? `
        <div class="rest-card">
          <div class="rest-card__header">
            <h3>🏰 ${s.name} Kuşatması</h3>
            <span class="profit-neg"><strong>Zorlu 3D Kuşatma</strong></span>
          </div>
          <p class="settlement-desc">
            Surlardaki gedikten saldırıp şehir garnizonunu yen! Kazanırsan <strong>${s.name}</strong> ve bağlı köyleri kendi krallığına (Tahastan Krallığı) geçer ve her gün <strong>+85 Altın vergi</strong> öder.
          </p>
          <button type="button" id="btn-start-siege" class="choice-card choice-card--combat">
            <strong>🏰 3D Kuşatma Başlat (${FACTIONS[ownerId]?.name || 'Krallık'} ile Savaş Açılır!)</strong>
            <span>Öneri: En az 10+ asker ve yoldaşlarla saldır</span>
          </button>
        </div>
      `
      : ownerId === 'player'
        ? '<div class="ration-banner"><div><strong>👑 Bu Toprak Senin Krallığına Ait!</strong><span>Her sabah vergi toplarsın, gümrük vergisi %0 ve dinlenme ücretsizdir.</span></div></div>'
        : '';

    contentEl.innerHTML = `
      ${siegeSection}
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
        Hükümdar: ${FACTIONS[ownerId]?.name || ownerId} · Garnizon: ~${s.garrisonSize || 0} asker · Koordinat: (${s.x}, ${s.z})
      </div>
    `;

    document.getElementById('btn-start-siege')?.addEventListener('click', () => {
      const target = s;
      close();
      onStartSiege?.(target);
    });
  }

  return {
    open,
    close,
  };
}
