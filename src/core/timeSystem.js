/**
 * TAHASTAN - Mount & Blade Tarzı Zaman Sistemi
 * Oyuncu hareket ettiğinde veya "Bekle / Zamanı İlerlet" aktifken zaman akar;
 * oyuncu durduğunda zaman tamamen durur.
 */

import { WORLD_CONFIG } from '../../data/worldData.js?v=4';

export function updateTimeSystem(state, dt) {
  const { hoursPerMoveSecond, hoursPerWaitSecond } = WORLD_CONFIG.gameplay;

  let hoursDelta = 0;

  if (state.time.isWaitingHold) {
    hoursDelta = hoursPerWaitSecond * 1.45 * dt;
    state.time.isFlowing = true;
    state.time.speedLabel = 'HIZLI BEKLENİYOR';
  } else if (state.time.isWaitingToggle) {
    hoursDelta = hoursPerWaitSecond * dt;
    state.time.isFlowing = true;
    state.time.speedLabel = 'BEKLENİYOR';
  } else if (state.player.isMoving) {
    hoursDelta = hoursPerMoveSecond * dt;
    state.time.isFlowing = true;
    state.time.speedLabel = 'YOLCULUK';
  } else {
    state.time.isFlowing = false;
    state.time.speedLabel = 'DURAKLATILDI';
  }

  if (hoursDelta > 0) {
    state.hour += hoursDelta;
    while (state.hour >= 24) {
      state.hour -= 24;
      state.day += 1;
    }
  }

  return hoursDelta;
}

export function formatClock(hourFloat) {
  const totalMinutes = Math.floor(hourFloat * 60) % (24 * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getDayPhaseLabel(hourFloat) {
  if (hourFloat >= 5 && hourFloat < 8) return 'Şafak';
  if (hourFloat >= 8 && hourFloat < 17) return 'Gündüz';
  if (hourFloat >= 17 && hourFloat < 20) return 'Alacakaranlık';
  return 'Gece';
}

/**
 * 0 = tam gece, 1 = tam gündüz (aydınlatma geçişleri için yumuşak eğri)
 */
export function getDaylightFactor(hourFloat) {
  // 13:00 tepe gündüz, 01:00 en karanlık gece
  const rad = ((hourFloat - 13) / 24) * Math.PI * 2;
  const raw = (Math.cos(rad) + 1) * 0.5;
  return Math.max(0.08, Math.min(1, raw));
}
