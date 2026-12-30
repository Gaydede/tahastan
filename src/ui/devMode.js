/**
 * TAHASTAN - Mobil Geliştirici Modu (Dev Mode)
 * - Haritada dokunulan noktanın (x, z) koordinatını gösterir ve panoya kopyalar
 * - Telefon galerisinden geçici map.png yükleyip anında test etmeyi sağlar
 * - Izgara ve 3D Harita Dekorunu tek dokunuşla açıp kapatır
 */

export function createDevMode(state, { terrain, pawn, showToast, onResetSave, onTestArena }) {
  const btnToggle = document.getElementById('btn-dev-toggle');
  const panel = document.getElementById('dev-panel');
  const coordOutput = document.getElementById('dev-coord-output');
  const btnCopy = document.getElementById('btn-dev-copy');
  const inputMapFile = document.getElementById('input-dev-map');
  const btnMapReset = document.getElementById('btn-dev-map-reset');
  const btnGrid = document.getElementById('btn-dev-grid');
  const btnDecor = document.getElementById('btn-dev-decor');
  const btnTestArena = document.getElementById('btn-dev-test-arena');
  const btnResetSave = document.getElementById('btn-dev-reset-save');
  const mapStatus = document.getElementById('dev-map-status');

  function setEnabled(enabled) {
    state.dev.enabled = enabled;
    btnToggle.setAttribute('aria-pressed', String(enabled));
    panel.classList.toggle('hidden', !enabled);

    if (!enabled) {
      pawn.setDevPin(0, 0, false);
    } else {
      showToast('Dev Modu açıldı: Koordinat almak için haritaya dokunun.');
    }
  }

  btnToggle.addEventListener('click', () => {
    setEnabled(!state.dev.enabled);
  });

  function pickCoordinate(x, z) {
    const rx = Number(x.toFixed(1));
    const rz = Number(z.toFixed(1));
    state.dev.lastPicked = { x: rx, z: rz };

    const formatted = `x: ${rx}, z: ${rz}`;
    coordOutput.textContent = formatted;
    pawn.setDevPin(rx, rz, true);
  }

  btnCopy.addEventListener('click', async () => {
    if (!state.dev.lastPicked) {
      showToast('Önce haritada bir noktaya dokunun.');
      return;
    }
    const text = `x: ${state.dev.lastPicked.x}, z: ${state.dev.lastPicked.z}`;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      showToast(`Kopyalandı: ${text}`);
    } else {
      showToast(`Kopyalama engellendi — manuel kopyalayın: ${text}`, 3200);
    }
  });

  inputMapFile.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const info = await terrain.applyCustomMapFile(file);
      mapStatus.textContent = `Test Haritası: ${info.name} (${info.width}×${info.height})`;
      btnMapReset.classList.remove('hidden');
      showToast(`Harita yüklendi: ${info.name}`);
    } catch {
      showToast('Görsel yüklenemedi. PNG veya JPG seçin.');
    } finally {
      inputMapFile.value = '';
    }
  });

  btnMapReset.addEventListener('click', () => {
    terrain.resetToDefaultMap();
    mapStatus.textContent = 'Aktif Harita: Geniş Aydınlık Harita (320×220)';
    btnMapReset.classList.add('hidden');
    showToast('Varsayılan haritaya dönüldü.');
  });

  btnGrid.addEventListener('click', () => {
    state.dev.showGrid = !state.dev.showGrid;
    terrain.setGridVisible(state.dev.showGrid);
    btnGrid.setAttribute('aria-pressed', String(state.dev.showGrid));
  });

  btnDecor?.addEventListener('click', () => {
    state.dev.showDecor = !state.dev.showDecor;
    terrain.setDecorVisible(state.dev.showDecor);
    btnDecor.setAttribute('aria-pressed', String(state.dev.showDecor));
  });

  btnTestArena?.addEventListener('click', () => {
    setEnabled(false);
    onTestArena?.();
  });

  btnResetSave.addEventListener('click', () => {
    onResetSave?.();
    showToast('Kayıt sıfırlandı ve başlangıç konumuna dönüldü.');
  });

  return {
    pickCoordinate,
    setEnabled,
  };
}

async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Yedek yöntem
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-9999px';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const result = document.execCommand('copy');
    document.body.removeChild(area);
    return result;
  } catch {
    return false;
  }
}
