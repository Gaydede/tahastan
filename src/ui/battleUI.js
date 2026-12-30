/**
 * TAHASTAN - Faz 3: Mobil 3D Savaş Arayüzü (HUD, Emirler, Joystick/Butonlar & Ganimet Ekranı)
 */

import { TROOPS } from '../../data/troopsData.js?v=5';
import { XP_PER_UPGRADE } from '../core/state.js';

export function createBattleUI() {
  const overlay = document.getElementById('battle-overlay');
  const lookZoneEl = document.getElementById('battle-look-zone');
  const joystickEl = document.getElementById('battle-joystick');
  const knobEl = document.getElementById('battle-joystick-knob');
  const attackBtn = document.getElementById('btn-battle-attack');
  const attackCdEl = document.getElementById('battle-attack-cd');
  const blockBtn = document.getElementById('btn-battle-block');
  const cameraBtn = document.getElementById('btn-battle-camera');
  const retreatBtn = document.getElementById('btn-battle-retreat');
  const ordersBar = document.getElementById('battle-orders');

  const elAllies = document.getElementById('battle-allies-count');
  const elEnemies = document.getElementById('battle-enemies-count');
  const elBiome = document.getElementById('battle-biome-label');
  const elHpFill = document.getElementById('battle-hp-fill');
  const elHpText = document.getElementById('battle-hp-text');
  const elFeed = document.getElementById('battle-feed');
  const elCrosshair = document.getElementById('battle-crosshair');

  // Savaş sonu ganimet ekranı
  const resultModal = document.getElementById('battle-result-modal');
  const elResEyebrow = document.getElementById('battle-result-eyebrow');
  const elResTitle = document.getElementById('battle-result-title');
  const elResText = document.getElementById('battle-result-text');
  const elResStats = document.getElementById('battle-result-stats');
  const elResBadges = document.getElementById('battle-result-badges');
  const elResActions = document.getElementById('battle-result-actions');

  let feedTimer = null;

  function show() {
    overlay.classList.remove('hidden');
  }

  function hide() {
    overlay.classList.add('hidden');
    elCrosshair.classList.add('hidden');
    elFeed.classList.add('hidden');
  }

  function setBiomeTitle(biomeLabel, enemyName) {
    elBiome.textContent = `${biomeLabel} · ${enemyName}`;
  }

  function setCameraMode(mode) {
    cameraBtn.textContent = mode === 'fps' ? '👁 1. Şahıs' : '🎥 3. Şahıs';
    elCrosshair.classList.toggle('hidden', mode !== 'fps');
  }

  function setActiveOrder(order) {
    ordersBar.querySelectorAll('[data-order]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.order === order);
    });
  }

  function showFeed(msg) {
    if (!msg) return;
    elFeed.textContent = msg;
    elFeed.classList.remove('hidden');
    clearTimeout(feedTimer);
    feedTimer = setTimeout(() => {
      elFeed.classList.add('hidden');
    }, 1500);
  }

  function updateHud({ playerHp, playerMaxHp, alliesAlive, enemiesAlive, attackCooldownRatio }) {
    elAllies.textContent = String(alliesAlive);
    elEnemies.textContent = String(enemiesAlive);

    const pct = Math.max(0, Math.min(100, (playerHp / Math.max(1, playerMaxHp)) * 100));
    elHpFill.style.width = `${pct.toFixed(1)}%`;
    elHpText.textContent = `${Math.ceil(playerHp)} / ${playerMaxHp}`;

    const cdPct = Math.max(0, Math.min(100, attackCooldownRatio * 100));
    attackCdEl.style.height = `${cdPct.toFixed(0)}%`;
  }

  function showResultModal(summary, state, { onReturnToMap, onOpenParty }) {
    const isVictory = summary.type === 'victory';
    const isDefeat = summary.type === 'defeat';

    if (summary.conqueredCity) {
      elResEyebrow.textContent = '👑 KUŞATMA ZAFERİ · ŞEHİR FETHEDİLDİ!';
      elResTitle.textContent = `${summary.targetCityName} Artık Senin!`;
      elResText.textContent = `Surları aştın ve ${summary.targetCityName} sancağını Tahastan Krallığı adına diktin! Artık her sabah vergi toplayacak, %0 gümrük ve ücretsiz dinlenme kazanacaksın.`;
    } else if (summary.battleMode === 'tournament') {
      elResEyebrow.textContent = isVictory ? '🏆 ARENA ŞAMPİYONU!' : 'ARENA TURNUVASI SONU';
      elResTitle.textContent = isVictory ? `${summary.targetCityName} Turnuvasını Kazandın!` : 'Turnuvadan Elendin';
      elResText.textContent = isVictory
        ? 'Seyirciler adını haykırıyor! Turnuva ödülü, yüksek moral ve şehir itibarı kazandın.'
        : 'Arenada devrildin ama merak etme — askerlerin ve Kaptan canın zarar görmedi.';
    } else {
      elResEyebrow.textContent = isVictory
        ? 'SAVAŞ SONU · ZAFER'
        : isDefeat
          ? 'SAVAŞ SONU · YENİLGİ'
          : 'SAVAŞ SONU · GERİ ÇEKİLME';

      elResTitle.textContent = isVictory
        ? `${summary.enemyName} Bozguna Uğradı!`
        : isDefeat
          ? 'Kaptan Ağır Yaralandı'
          : 'Savaş Alanından Çekildin';

      elResText.textContent = isVictory
        ? 'Düşman hattı kırıldı! Savaş meydanındaki ganimetler toplandı ve hayatta kalan askerlerin tecrübe kazandı.'
        : isDefeat
          ? 'Birliğin seni savaş alanından zorlukla çıkardı. Haydutlar kargonun bir kısmını yağmaladı!'
          : 'Birliğini toplayarak çarpışmadan sıyrıldın. Moral biraz düştü ama sancağın hâlâ ayakta.';
    }

    elResStats.innerHTML = `
      <div class="meta-box">
        <div class="meta-label">Kaptan Leşi</div>
        <strong>☠ ${summary.playerKills} Düşman</strong>
      </div>
      <div class="meta-box">
        <div class="meta-label">Birlik Durumu</div>
        <strong>${summary.battleMode === 'tournament' ? 'Turnuva (Kayıp Yok)' : `${summary.alliesSurvived} Sağ · ${summary.alliesLost} Kayıp`}</strong>
      </div>
    `;

    const badges = [];
    if (summary.conqueredCity) badges.push(`👑 ${summary.targetCityName} (+85◆/gün)`);
    if (summary.goldGain > 0) badges.push(`+${summary.goldGain} Altın`);
    if (summary.foodGain > 0) badges.push(`+${summary.foodGain} Erzak`);
    if (summary.lootName) badges.push(`+1 ${summary.lootName}`);
    if (summary.xpGain > 0) badges.push(`+${summary.xpGain} Birlik TP`);
    if (summary.savedByMedic > 0) badges.push(`🩹 Meryem ${summary.savedByMedic} askeri kurtardı`);
    if (summary.cargoStolen > 0) badges.push(`📦 -${summary.cargoStolen} Kargo Yağmalandı`);
    if (summary.moraleDelta !== 0) {
      badges.push(`${summary.moraleDelta > 0 ? '+' : ''}${summary.moraleDelta} Moral`);
    }
    elResBadges.innerHTML = badges.map((b) => `<span class="tag">${b}</span>`).join('');

    const hasUpgradeReady = state.troops.some((entry) => {
      const def = TROOPS[entry.id];
      return def?.upgradeTo?.length > 0 && (entry.xp || 0) >= XP_PER_UPGRADE;
    });

    elResActions.innerHTML = `
      ${
        hasUpgradeReady
          ? '<button type="button" id="btn-battle-open-party" class="mini-btn mini-btn--gold battle-res-btn">⬆ Terfi Hazır — Birlik Menüsünü Aç</button>'
          : ''
      }
      <button type="button" id="btn-battle-return-map" class="primary-btn">🗺️ Strateji Haritasına Dön</button>
    `;

    resultModal.classList.remove('hidden');

    document.getElementById('btn-battle-return-map')?.addEventListener('click', () => {
      resultModal.classList.add('hidden');
      onReturnToMap?.();
    });

    document.getElementById('btn-battle-open-party')?.addEventListener('click', () => {
      resultModal.classList.add('hidden');
      onReturnToMap?.();
      onOpenParty?.();
    });
  }

  return {
    overlay,
    lookZoneEl,
    joystickEl,
    knobEl,
    attackBtn,
    blockBtn,
    cameraBtn,
    retreatBtn,
    ordersBar,
    show,
    hide,
    setBiomeTitle,
    setCameraMode,
    setActiveOrder,
    showFeed,
    updateHud,
    showResultModal,
  };
}
