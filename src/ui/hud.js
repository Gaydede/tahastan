/**
 * TAHASTAN - Mobil Arayüz (HUD), Bekle Butonu, Tam Ekran ve Durum Uyarıları
 */

import { TROOPS } from '../../data/troopsData.js?v=5';
import { XP_PER_UPGRADE, getPartyCount, getCargoValue } from '../core/state.js';
import { formatClock, getDayPhaseLabel } from '../core/timeSystem.js';
import { sound } from '../core/audio.js';

export function createHUD(state, { onCenterParty }) {
  const elTimeBox = document.getElementById('hud-time-box');
  const elDay = document.getElementById('hud-day');
  const elClock = document.getElementById('hud-clock');
  const elPhase = document.getElementById('hud-phase');
  const elTimeState = document.getElementById('hud-time-state');

  const elGold = document.getElementById('hud-gold');
  const elParty = document.getElementById('hud-party');
  const elFood = document.getElementById('hud-food');
  const elMorale = document.getElementById('hud-morale');
  const elFoodPill = document.getElementById('stat-food-pill');
  const elMoralePill = document.getElementById('stat-morale-pill');
  const elUpgradeBadge = document.getElementById('party-upgrade-badge');

  const elZoneBanner = document.getElementById('zone-banner');
  const elToast = document.getElementById('toast');

  const btnSound = document.getElementById('btn-sound-toggle');
  const elSoundIcon = document.getElementById('sound-icon');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const elFullscreenIcon = document.getElementById('fullscreen-icon');
  const btnCenter = document.getElementById('btn-center-party');

  const btnWait = document.getElementById('btn-wait-time');
  const elWaitIcon = document.getElementById('wait-icon');
  const elWaitLabel = document.getElementById('wait-label');
  const elWaitSub = document.getElementById('wait-sub');

  const elOrientationHint = document.getElementById('orientation-hint');
  const btnDismissOrientation = document.getElementById('btn-dismiss-orientation');

  let toastTimer = null;

  function syncSoundIcon() {
    if (elSoundIcon) {
      elSoundIcon.textContent = sound.isMuted() ? '🔇' : '🔊';
    }
  }
  syncSoundIcon();

  btnSound?.addEventListener('click', () => {
    const muted = sound.toggleMute();
    syncSoundIcon();
    showToast(muted ? '🔇 Ses efektleri kapatıldı.' : '🔊 Ses efektleri açıldı.', 1500);
  });

  function showToast(message, durationMs = 2600) {
    elToast.textContent = message;
    elToast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      elToast.classList.add('hidden');
    }, durationMs);
  }

  btnDismissOrientation?.addEventListener('click', () => {
    elOrientationHint?.classList.add('dismissed');
  });

  btnCenter?.addEventListener('click', () => {
    onCenterParty?.();
  });

  // Tam Ekran
  btnFullscreen?.addEventListener('click', async () => {
    try {
      const docEl = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen();
        } else if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
        } else {
          showToast('Bu tarayıcıda tam ekran için "Ana Ekrana Ekle" seçeneğini kullanabilirsiniz.', 3200);
          return;
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen();
        }
      }
    } catch {
      showToast('Tam ekran açılamadı. Tarayıcı menüsünden "Ana Ekrana Ekle" deneyebilirsiniz.', 3000);
    }
  });

  document.addEventListener('fullscreenchange', () => {
    elFullscreenIcon.textContent = document.fullscreenElement ? '🗗' : '⛶';
  });

  // Akıllı "Bekle / Zamanı İlerlet" butonu
  let waitHoldTimer = null;
  let waitWasHeld = false;

  function onWaitPressStart(e) {
    e.preventDefault();
    if (state.modalOpen) return;
    waitWasHeld = false;
    clearTimeout(waitHoldTimer);
    waitHoldTimer = setTimeout(() => {
      waitWasHeld = true;
      state.time.isWaitingHold = true;
      state.time.isWaitingToggle = false;
    }, 240);
  }

  function onWaitPressEnd(e) {
    e.preventDefault();
    clearTimeout(waitHoldTimer);
    if (state.modalOpen) {
      state.time.isWaitingHold = false;
      waitWasHeld = false;
      return;
    }
    if (waitWasHeld) {
      state.time.isWaitingHold = false;
    } else {
      state.time.isWaitingToggle = !state.time.isWaitingToggle;
    }
    waitWasHeld = false;
  }

  function onWaitPressCancel() {
    clearTimeout(waitHoldTimer);
    state.time.isWaitingHold = false;
    waitWasHeld = false;
  }

  btnWait.addEventListener('pointerdown', onWaitPressStart);
  btnWait.addEventListener('pointerup', onWaitPressEnd);
  btnWait.addEventListener('pointercancel', onWaitPressCancel);
  btnWait.addEventListener('pointerleave', () => {
    if (state.time.isWaitingHold) onWaitPressCancel();
  });

  function hasReadyUpgrade() {
    return state.troops.some((entry) => {
      const def = TROOPS[entry.id];
      return def?.upgradeTo?.length > 0 && (entry.xp || 0) >= XP_PER_UPGRADE;
    });
  }

  function update() {
    elDay.textContent = `Gün ${state.day}`;
    elClock.textContent = formatClock(state.hour);
    elPhase.textContent = getDayPhaseLabel(state.hour);
    elTimeState.textContent = state.time.speedLabel;
    elTimeBox.classList.toggle('is-flowing', state.time.isFlowing);

    const partyCount = getPartyCount(state);
    elGold.textContent = String(Math.floor(state.gold));
    elParty.textContent = `${partyCount}/${state.maxPartySize}`;
    elFood.textContent = String(Math.floor(state.food));
    elMorale.textContent = `${Math.round(state.morale)}%`;

    elFoodPill?.classList.toggle('is-warning', state.food <= 3);
    elMoralePill?.classList.toggle('is-warning', state.morale < 35);
    elUpgradeBadge?.classList.toggle('hidden', !hasReadyUpgrade());

    const waitActive = state.time.isWaitingHold || state.time.isWaitingToggle;
    btnWait.classList.toggle('is-active', waitActive);
    btnWait.setAttribute('aria-pressed', String(waitActive));

    if (state.time.isWaitingHold) {
      elWaitIcon.textContent = '⏩';
      elWaitLabel.textContent = 'Hızlı Akış';
      elWaitSub.textContent = 'Bırakınca durur';
    } else if (state.time.isWaitingToggle) {
      elWaitIcon.textContent = '⏸';
      elWaitLabel.textContent = 'Bekleniyor';
      elWaitSub.textContent = 'Durdurmak için dokun';
    } else {
      elWaitIcon.textContent = '⏳';
      elWaitLabel.textContent = 'Bekle';
      elWaitSub.textContent = 'Dokun / Basılı tut';
    }

    // Lanetli bölge, açlık veya değerli kervan riski uyarısı
    const cargoVal = getCargoValue(state);
    if (state.food <= 0.05) {
      elZoneBanner.textContent = '⚠ ERZAK TÜKENDİ — Moral düşüyor, köyden erzak al!';
      elZoneBanner.classList.remove('hidden');
    } else if (state.player.inCursedZone) {
      elZoneBanner.textContent = `☠ Tehlike Bölgesi: ${state.player.inCursedZone.name} (Moral azalıyor)`;
      elZoneBanner.classList.remove('hidden');
    } else if (cargoVal >= 150) {
      elZoneBanner.textContent = `⚖ Yüklü Kervan (${cargoVal}◆) — Yavaşladın, haydutların hedefindesin!`;
      elZoneBanner.classList.remove('hidden');
    } else {
      elZoneBanner.classList.add('hidden');
    }
  }

  return {
    update,
    showToast,
  };
}
