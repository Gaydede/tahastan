/**
 * TAHASTAN - Faz 3: Çoklu Dokunma (Multi-Touch) Mobil Savaş Kontrolleri
 * - Sol Alt: Yarı saydam Sanal Joystick (kenara >= %80 itilince otomatik koşma)
 * - Sağ Ekran Boşluğu: Sürüklemeli Kamera Bakışı (Touch-Look)
 * - Sağ Alt: Büyük Saldırı (Kılıç) & Basılı Tutulan Blok (Kalkan)
 * - Masaüstü test desteği: WASD + Fare Sürükle + Space (Saldır) + Shift (Koş) + K (Blok)
 */

export function createBattleControls({
  joystickEl,
  knobEl,
  lookZoneEl,
  attackBtn,
  blockBtn,
  onAttack,
  onToggleCamera,
  onOrder,
}) {
  const input = {
    moveX: 0,      // -1 (sol) .. +1 (sağ)
    moveY: 0,      // -1 (geri) .. +1 (ileri)
    sprinting: false,
    blocking: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
  };

  let joyTouchId = null;
  let joyMouseDown = false;
  let joyCenterX = 0;
  let joyCenterY = 0;
  let joyMaxRadius = 46;

  let lookTouchId = null;
  let lookMouseDown = false;
  let lastLookX = 0;
  let lastLookY = 0;

  let blockTouchId = null;
  let blockMouseDown = false;

  const keys = new Set();

  function updateJoystickFromPoint(clientX, clientY) {
    const dx = clientX - joyCenterX;
    const dy = clientY - joyCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(joyMaxRadius, dist);
    const nx = dist > 0.001 ? (dx / dist) * (clamped / joyMaxRadius) : 0;
    const ny = dist > 0.001 ? (dy / dist) * (clamped / joyMaxRadius) : 0;

    // Ekran Y aşağı pozitif, ileri yürüyüş +moveY olsun
    input.moveX = nx;
    input.moveY = -ny;
    input.sprinting = Math.hypot(nx, ny) >= 0.82;

    knobEl.style.transform = `translate3d(${(nx * joyMaxRadius).toFixed(1)}px, ${(ny * joyMaxRadius).toFixed(1)}px, 0)`;
    joystickEl.classList.toggle('is-active', true);
    joystickEl.classList.toggle('is-sprinting', input.sprinting);
  }

  function resetJoystick() {
    joyTouchId = null;
    joyMouseDown = false;
    input.moveX = 0;
    input.moveY = 0;
    input.sprinting = false;
    knobEl.style.transform = 'translate3d(0px, 0px, 0)';
    joystickEl.classList.remove('is-active', 'is-sprinting');
  }

  let lastTouchTs = 0;

  // --- SOL JOYSTICK (TOUCH + MOUSE) ---
  function onJoyTouchStart(e) {
    lastTouchTs = performance.now();
    e.preventDefault();
    if (joyTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const rect = joystickEl.getBoundingClientRect();
    joyCenterX = rect.left + rect.width * 0.5;
    joyCenterY = rect.top + rect.height * 0.5;
    joyMaxRadius = Math.max(34, rect.width * 0.38);
    joyTouchId = t.identifier;
    updateJoystickFromPoint(t.clientX, t.clientY);
  }

  function onJoyMouseDown(e) {
    if (performance.now() - lastTouchTs < 600 || e.button !== 0) return;
    e.preventDefault();
    const rect = joystickEl.getBoundingClientRect();
    joyCenterX = rect.left + rect.width * 0.5;
    joyCenterY = rect.top + rect.height * 0.5;
    joyMaxRadius = Math.max(34, rect.width * 0.38);
    joyMouseDown = true;
    updateJoystickFromPoint(e.clientX, e.clientY);
  }

  // --- SAĞ EKRAN KAMERA SÜRÜKLEME (TOUCH-LOOK + MOUSE) ---
  function onLookTouchStart(e) {
    lastTouchTs = performance.now();
    e.preventDefault();
    if (lookTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId = t.identifier;
    lastLookX = t.clientX;
    lastLookY = t.clientY;
  }

  function onLookMouseDown(e) {
    if (performance.now() - lastTouchTs < 600 || e.button !== 0) return;
    lookMouseDown = true;
    lastLookX = e.clientX;
    lastLookY = e.clientY;
  }

  // --- GLOBAL MULTI-TOUCH MOVE & END ---
  function onWindowTouchMove(e) {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId) {
        e.preventDefault();
        updateJoystickFromPoint(t.clientX, t.clientY);
      } else if (t.identifier === lookTouchId) {
        e.preventDefault();
        input.lookDeltaX += t.clientX - lastLookX;
        input.lookDeltaY += t.clientY - lastLookY;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
      }
    }
  }

  function onWindowTouchEnd(e) {
    lastTouchTs = performance.now();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId) {
        resetJoystick();
      } else if (t.identifier === lookTouchId) {
        lookTouchId = null;
      } else if (t.identifier === blockTouchId) {
        blockTouchId = null;
        input.blocking = false;
        blockBtn.classList.remove('is-active');
      }
    }
  }

  function onWindowMouseMove(e) {
    if (joyMouseDown) {
      updateJoystickFromPoint(e.clientX, e.clientY);
    }
    if (lookMouseDown) {
      input.lookDeltaX += e.clientX - lastLookX;
      input.lookDeltaY += e.clientY - lastLookY;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
    }
  }

  function onWindowMouseUp() {
    if (joyMouseDown) resetJoystick();
    lookMouseDown = false;
    if (blockMouseDown) {
      blockMouseDown = false;
      input.blocking = false;
      blockBtn.classList.remove('is-active');
    }
  }

  // --- SALDIRI & BLOK BUTONLARI ---
  function onAttackTouch(e) {
    lastTouchTs = performance.now();
    e.preventDefault();
    e.stopPropagation();
    onAttack?.();
  }

  function onAttackMouse(e) {
    if (performance.now() - lastTouchTs < 600 || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    onAttack?.();
  }

  function onBlockTouchStart(e) {
    lastTouchTs = performance.now();
    e.preventDefault();
    e.stopPropagation();
    const t = e.changedTouches[0];
    if (t) blockTouchId = t.identifier;
    input.blocking = true;
    blockBtn.classList.add('is-active');
  }

  function onBlockMouseDown(e) {
    if (performance.now() - lastTouchTs < 600 || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    blockMouseDown = true;
    input.blocking = true;
    blockBtn.classList.add('is-active');
  }

  // --- KLAVYE (MASAÜSTÜ TEST KOLAYLIĞI) ---
  function onKeyDown(e) {
    const code = e.code;
    keys.add(code);
    if (code === 'Space' || code === 'KeyJ') {
      e.preventDefault();
      onAttack?.();
    } else if (code === 'KeyK') {
      input.blocking = true;
      blockBtn.classList.add('is-active');
    } else if (code === 'KeyV') {
      onToggleCamera?.();
    } else if (code === 'Digit1') {
      onOrder?.('follow');
    } else if (code === 'Digit2') {
      onOrder?.('charge');
    } else if (code === 'Digit3') {
      onOrder?.('hold');
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
    if (e.code === 'KeyK') {
      input.blocking = false;
      blockBtn.classList.remove('is-active');
    }
  }

  joystickEl.addEventListener('touchstart', onJoyTouchStart, { passive: false });
  joystickEl.addEventListener('mousedown', onJoyMouseDown);

  lookZoneEl.addEventListener('touchstart', onLookTouchStart, { passive: false });
  lookZoneEl.addEventListener('mousedown', onLookMouseDown);

  attackBtn.addEventListener('touchstart', onAttackTouch, { passive: false });
  attackBtn.addEventListener('mousedown', onAttackMouse);

  blockBtn.addEventListener('touchstart', onBlockTouchStart, { passive: false });
  blockBtn.addEventListener('mousedown', onBlockMouseDown);

  window.addEventListener('touchmove', onWindowTouchMove, { passive: false });
  window.addEventListener('touchend', onWindowTouchEnd, { passive: false });
  window.addEventListener('touchcancel', onWindowTouchEnd, { passive: false });
  window.addEventListener('mousemove', onWindowMouseMove);
  window.addEventListener('mouseup', onWindowMouseUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function sampleInput() {
    // Dokunmatik aktif değilse klavyeyi oku
    let mx = input.moveX;
    let my = input.moveY;
    let sprint = input.sprinting;

    if (joyTouchId === null && !joyMouseDown && keys.size > 0) {
      mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      my = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    }

    const lookX = input.lookDeltaX;
    const lookY = input.lookDeltaY;
    input.lookDeltaX = 0;
    input.lookDeltaY = 0;

    return {
      moveX: mx,
      moveY: my,
      sprinting: sprint,
      blocking: input.blocking,
      lookDeltaX: lookX,
      lookDeltaY: lookY,
    };
  }

  function dispose() {
    resetJoystick();
    input.blocking = false;
    blockBtn.classList.remove('is-active');

    joystickEl.removeEventListener('touchstart', onJoyTouchStart);
    joystickEl.removeEventListener('mousedown', onJoyMouseDown);
    lookZoneEl.removeEventListener('touchstart', onLookTouchStart);
    lookZoneEl.removeEventListener('mousedown', onLookMouseDown);
    attackBtn.removeEventListener('touchstart', onAttackTouch);
    attackBtn.removeEventListener('mousedown', onAttackMouse);
    blockBtn.removeEventListener('touchstart', onBlockTouchStart);
    blockBtn.removeEventListener('mousedown', onBlockMouseDown);

    window.removeEventListener('touchmove', onWindowTouchMove);
    window.removeEventListener('touchend', onWindowTouchEnd);
    window.removeEventListener('touchcancel', onWindowTouchEnd);
    window.removeEventListener('mousemove', onWindowMouseMove);
    window.removeEventListener('mouseup', onWindowMouseUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  }

  return {
    sampleInput,
    dispose,
  };
}
