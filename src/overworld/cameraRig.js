/**
 * TAHASTAN - Mobil Dokunmatik + Masaüstü 3D Strateji Kamerası
 * - Tek parmak sürükleme: Haritayı kaydırma (Pan)
 * - İki parmak kıstırma: Yakınlaştırma / Uzaklaştırma (Pinch-to-Zoom)
 * - İki parmak çevirme: Kamerayı döndürme (Twist-to-Rotate)
 * - Kısa tek dokunuş: onTap(clientX, clientY) tetikler
 * - Masaüstü: Sol sürükle (Pan), Sağ sürükle (Döndür), Tekerlek (Zoom), Tıklama (Tap)
 */

import * as THREE from 'three';
import { WORLD_CONFIG } from '../../data/worldData.js?v=4';

export function createCameraRig(camera, domElement, { onTap }) {
  const halfW = WORLD_CONFIG.width * 0.48;
  const halfH = WORLD_CONFIG.height * 0.48;

  const target = new THREE.Vector3(WORLD_CONFIG.startPosition.x, 0, WORLD_CONFIG.startPosition.z);
  const desiredTarget = target.clone();

  let distance = 68;
  let desiredDistance = 68;
  const minDistance = 24;
  const maxDistance = 185;

  let azimuth = 0.0;
  let desiredAzimuth = 0.0;

  // Yukarıdan açılı Mount & Blade görüş açısı (radyan)
  const polar = 0.86;

  // Dokunmatik durum
  let touchMode = 'none'; // 'one' | 'two' | 'none'
  let tapCandidate = false;
  let tapStartTime = 0;
  let tapStartX = 0;
  let tapStartY = 0;
  let lastTouchX = 0;
  let lastTouchY = 0;
  let lastPinchDist = 0;
  let lastPinchAngle = 0;
  let lastPinchMidX = 0;
  let lastPinchMidY = 0;

  // Masaüstü fare durumu
  let mouseButton = -1;
  let mouseDownX = 0;
  let mouseDownY = 0;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let mouseMoved = false;

  const forwardVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();

  function clampTarget() {
    desiredTarget.x = Math.max(-halfW, Math.min(halfW, desiredTarget.x));
    desiredTarget.z = Math.max(-halfH, Math.min(halfH, desiredTarget.z));
  }

  function panByPixels(dx, dy) {
    // Ekran pikselini mevcut zoom mesafesine göre dünya birimine ölçekle
    const panScale = (desiredDistance * 0.00185);

    forwardVec.set(-Math.sin(desiredAzimuth), 0, -Math.cos(desiredAzimuth)).normalize();
    rightVec.set(Math.cos(desiredAzimuth), 0, -Math.sin(desiredAzimuth)).normalize();

    desiredTarget.addScaledVector(rightVec, -dx * panScale);
    desiredTarget.addScaledVector(forwardVec, dy * panScale);
    clampTarget();
  }

  // --- DOKUNMATİK OLAYLAR (MOBİL) ---
  function onTouchStart(e) {
    if (e.target !== domElement) return;
    e.preventDefault();

    if (e.touches.length === 1) {
      const t = e.touches[0];
      touchMode = 'one';
      tapCandidate = true;
      tapStartTime = performance.now();
      tapStartX = t.clientX;
      tapStartY = t.clientY;
      lastTouchX = t.clientX;
      lastTouchY = t.clientY;
    } else if (e.touches.length >= 2) {
      touchMode = 'two';
      tapCandidate = false;
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      lastPinchDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      lastPinchAngle = Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX);
      lastPinchMidX = (t0.clientX + t1.clientX) * 0.5;
      lastPinchMidY = (t0.clientY + t1.clientY) * 0.5;
    }
  }

  function onTouchMove(e) {
    if (touchMode === 'none') return;
    e.preventDefault();

    if (touchMode === 'one' && e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - lastTouchX;
      const dy = t.clientY - lastTouchY;
      lastTouchX = t.clientX;
      lastTouchY = t.clientY;

      if (Math.hypot(t.clientX - tapStartX, t.clientY - tapStartY) > 12) {
        tapCandidate = false;
      }

      if (!tapCandidate) {
        panByPixels(dx, dy);
      }
    } else if (e.touches.length >= 2) {
      touchMode = 'two';
      tapCandidate = false;
      const t0 = e.touches[0];
      const t1 = e.touches[1];

      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const angle = Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX);
      const midX = (t0.clientX + t1.clientX) * 0.5;
      const midY = (t0.clientY + t1.clientY) * 0.5;

      // Pinch-to-zoom
      if (lastPinchDist > 5 && dist > 5) {
        const scale = lastPinchDist / dist;
        desiredDistance = Math.max(minDistance, Math.min(maxDistance, desiredDistance * scale));
      }

      // İki parmak çevirme (twist-to-rotate)
      let deltaAngle = angle - lastPinchAngle;
      if (deltaAngle > Math.PI) deltaAngle -= Math.PI * 2;
      if (deltaAngle < -Math.PI) deltaAngle += Math.PI * 2;
      desiredAzimuth -= deltaAngle * 0.9;

      // İki parmak orta nokta kaymasıyla doğal pan
      panByPixels((midX - lastPinchMidX) * 0.75, (midY - lastPinchMidY) * 0.75);

      lastPinchDist = dist;
      lastPinchAngle = angle;
      lastPinchMidX = midX;
      lastPinchMidY = midY;
    }
  }

  function onTouchEnd(e) {
    if (touchMode === 'one' && e.touches.length === 0) {
      const elapsed = performance.now() - tapStartTime;
      if (tapCandidate && elapsed < 360) {
        onTap?.(tapStartX, tapStartY);
      }
      touchMode = 'none';
      tapCandidate = false;
    } else if (e.touches.length === 1) {
      // İki parmaktan tek parmağa düşünce zıplama olmasın
      const t = e.touches[0];
      touchMode = 'one';
      tapCandidate = false;
      lastTouchX = t.clientX;
      lastTouchY = t.clientY;
    } else if (e.touches.length === 0) {
      touchMode = 'none';
      tapCandidate = false;
    }
  }

  // --- FARE OLAYLARI (MASAÜSTÜ TEST KOLAYLIĞI) ---
  function onMouseDown(e) {
    if (e.target !== domElement) return;
    mouseButton = e.button;
    mouseDownX = e.clientX;
    mouseDownY = e.clientY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    mouseMoved = false;
  }

  function onMouseMove(e) {
    if (mouseButton === -1) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;

    if (Math.hypot(e.clientX - mouseDownX, e.clientY - mouseDownY) > 7) {
      mouseMoved = true;
    }

    if (mouseButton === 0 && !e.shiftKey) {
      if (mouseMoved) panByPixels(dx, dy);
    } else if (mouseButton === 2 || (mouseButton === 0 && e.shiftKey)) {
      desiredAzimuth -= dx * 0.007;
    }
  }

  function onMouseUp(e) {
    if (mouseButton === 0 && !mouseMoved && !e.shiftKey) {
      onTap?.(e.clientX, e.clientY);
    }
    mouseButton = -1;
  }

  function onWheel(e) {
    if (e.target !== domElement) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.1 : 0.91;
    desiredDistance = Math.max(minDistance, Math.min(maxDistance, desiredDistance * factor));
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  domElement.addEventListener('touchstart', onTouchStart, { passive: false });
  domElement.addEventListener('touchmove', onTouchMove, { passive: false });
  domElement.addEventListener('touchend', onTouchEnd, { passive: false });
  domElement.addEventListener('touchcancel', onTouchEnd, { passive: false });

  domElement.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  domElement.addEventListener('wheel', onWheel, { passive: false });
  domElement.addEventListener('contextmenu', onContextMenu);

  function focusOn(x, z, instant = false) {
    desiredTarget.set(x, 0, z);
    clampTarget();
    if (instant) {
      target.copy(desiredTarget);
    }
  }

  function update(dt) {
    const smooth = 1 - Math.exp(-10 * dt);
    target.lerp(desiredTarget, smooth);
    distance += (desiredDistance - distance) * smooth;
    azimuth += (desiredAzimuth - azimuth) * smooth;

    const horizDist = Math.sin(polar) * distance;
    const heightY = Math.cos(polar) * distance;

    camera.position.set(
      target.x + Math.sin(azimuth) * horizDist,
      heightY,
      target.z + Math.cos(azimuth) * horizDist
    );
    camera.lookAt(target);
  }

  // İlk karede doğru konumda başla
  update(1);

  return {
    update,
    focusOn,
    getTarget: () => target,
  };
}
