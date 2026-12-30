/**
 * TAHASTAN - Otomatik Kayıt Sistemi (localStorage v2)
 * Birlik, envanter, şehir pazarları, altın, erzak, moral ve konum bilgisini güvenle saklar.
 */

const SAVE_KEY = 'tahastan_save_v2';
const LEGACY_V1_KEY = 'tahastan_save_v1';

export function saveGameState(state) {
  try {
    const payload = {
      version: 2,
      savedAt: Date.now(),
      player: {
        x: Number(state.player.x.toFixed(2)),
        z: Number(state.player.z.toFixed(2)),
      },
      gold: Math.round(state.gold),
      food: Number(state.food.toFixed(2)),
      morale: Number(state.morale.toFixed(2)),
      captainHp: Number(state.captainHp.toFixed(1)),
      maxCaptainHp: state.maxCaptainHp,
      maxPartySize: state.maxPartySize,
      maxCargo: state.maxCargo,
      day: state.day,
      hour: Number(state.hour.toFixed(3)),
      troops: state.troops,
      inventory: state.inventory,
      settlementsRuntime: state.settlementsRuntime,
      stats: state.stats,
      survival: {
        lastWageDay: state.survival.lastWageDay,
        eventCooldown: Number(state.survival.eventCooldown.toFixed(2)),
      },
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadGameState() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 2 && parsed.player) return parsed;
    }

    // Faz 1 kaydı varsa temel konum/kaynakları koruyarak yükselt
    const legacyRaw = window.localStorage.getItem(LEGACY_V1_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && legacy.player) {
        return {
          version: 1,
          player: legacy.player,
          gold: legacy.gold,
          food: legacy.food,
          morale: legacy.morale,
          day: legacy.day,
          hour: legacy.hour,
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function clearGameState() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
    window.localStorage.removeItem(LEGACY_V1_KEY);
  } catch {
    // Yoksay
  }
}
