/**
 * TAHASTAN - Oyuncu Birliği Piyonu, Hedef İşareti (Tap-to-Move) ve Dev Koordinat İğnesi
 */

import * as THREE from 'three';
import { WORLD_CONFIG } from '../../data/worldData.js?v=5';
import { getPlayerMoveSpeed } from '../core/state.js';

export function createPlayerPawn(scene, state) {
  const halfW = WORLD_CONFIG.width * 0.48;
  const halfH = WORLD_CONFIG.height * 0.48;

  // 1. Oyuncu Piyonu (Low-Poly Süvari + Sancak + Meşale)
  const pawnGroup = new THREE.Group();
  pawnGroup.position.set(state.player.x, 0, state.player.z);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050608,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.45, 14), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  pawnGroup.add(shadow);

  // Seçili birlik alt halkası (ince pirinç)
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(1.25, 1.55, 24),
    new THREE.MeshBasicMaterial({
      color: 0xc89d54,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.07;
  pawnGroup.add(baseRing);

  // Piyon gövde grubu (yürürken hafif zıplama animasyonu için)
  const bodyGroup = new THREE.Group();
  pawnGroup.add(bodyGroup);

  const horseMat = new THREE.MeshStandardMaterial({ color: 0x2c2520, roughness: 0.85, flatShading: true });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x6f757e, roughness: 0.45, metalness: 0.5, flatShading: true });
  const cloakMat = new THREE.MeshStandardMaterial({ color: 0x992b2b, roughness: 0.78, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a44d, roughness: 0.4, metalness: 0.65 });

  // At gövdesi + boyun
  const horseBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.78, 1.65), horseMat);
  horseBody.position.set(0, 0.88, 0);
  bodyGroup.add(horseBody);

  const horseNeck = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 0.52), horseMat);
  horseNeck.position.set(0, 1.42, 0.68);
  horseNeck.rotation.x = 0.35;
  bodyGroup.add(horseNeck);

  // Binici (zırh + pelerin + miğfer)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.56), armorMat);
  torso.position.set(0, 1.72, -0.05);
  bodyGroup.add(torso);

  const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.95, 0.24), cloakMat);
  cloak.position.set(0, 1.56, -0.4);
  cloak.rotation.x = 0.22;
  bodyGroup.add(cloak);

  const helmet = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.58, 6), armorMat);
  helmet.position.set(0, 2.48, -0.05);
  bodyGroup.add(helmet);

  // Birlik sancağı
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 5), goldMat);
  pole.position.set(0.48, 2.55, -0.1);
  bodyGroup.add(pole);

  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.72),
    new THREE.MeshStandardMaterial({ color: 0xb02e2e, side: THREE.DoubleSide, roughness: 0.7 })
  );
  banner.position.set(0.48, 3.65, -0.66);
  banner.rotation.y = Math.PI / 2;
  bodyGroup.add(banner);

  // Oyuncu birliğinin sıcak kamp/meşale ışığı
  const torchLight = new THREE.PointLight(0xffa04a, 9, 16, 1.7);
  torchLight.position.set(0, 3.1, 0.5);
  pawnGroup.add(torchLight);

  scene.add(pawnGroup);

  // 2. Tap-to-Move Hedef Halkası & Yol Çizgisi
  const targetMarker = new THREE.Group();
  targetMarker.visible = false;

  const targetOuter = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.3, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe3b868,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  targetOuter.rotation.x = -Math.PI / 2;
  targetOuter.position.y = 0.09;
  targetMarker.add(targetOuter);

  const targetDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe2a8, side: THREE.DoubleSide, depthWrite: false })
  );
  targetDot.rotation.x = -Math.PI / 2;
  targetDot.position.y = 0.1;
  targetMarker.add(targetDot);
  scene.add(targetMarker);

  // Kesikli hedef yol çizgisi
  const pathGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.12, 0),
    new THREE.Vector3(0, 0.12, 0),
  ]);
  const pathMat = new THREE.LineDashedMaterial({
    color: 0xd9ae62,
    dashSize: 1.2,
    gapSize: 0.9,
    transparent: true,
    opacity: 0.65,
  });
  const pathLine = new THREE.Line(pathGeo, pathMat);
  pathLine.visible = false;
  scene.add(pathLine);

  // 3. Dev Modu Koordinat İğnesi
  const devPin = new THREE.Group();
  devPin.visible = false;

  const pinRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.25, 20),
    new THREE.MeshBasicMaterial({ color: 0x52d6a0, side: THREE.DoubleSide, depthWrite: false })
  );
  pinRing.rotation.x = -Math.PI / 2;
  pinRing.position.y = 0.14;
  devPin.add(pinRing);

  const pinNeedle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 4.5, 6),
    new THREE.MeshBasicMaterial({ color: 0x52d6a0 })
  );
  pinNeedle.position.y = 2.25;
  devPin.add(pinNeedle);

  const pinOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0x9cf7d1 })
  );
  pinOrb.position.y = 4.6;
  devPin.add(pinOrb);
  scene.add(devPin);

  function setDestination(x, z, settlementId = null) {
    const clampedX = Math.max(-halfW, Math.min(halfW, x));
    const clampedZ = Math.max(-halfH, Math.min(halfH, z));

    state.player.targetX = clampedX;
    state.player.targetZ = clampedZ;
    state.player.targetSettlementId = settlementId;
    state.player.isMoving = true;

    // Hareket başlayınca "Bekle" aç/kapa modunu kapat
    state.time.isWaitingToggle = false;

    targetMarker.position.set(clampedX, 0, clampedZ);
    targetMarker.visible = true;
    pathLine.visible = true;
    updatePathLine();
  }

  function stopMovement() {
    state.player.isMoving = false;
    state.player.targetX = null;
    state.player.targetZ = null;
    state.player.targetSettlementId = null;
    targetMarker.visible = false;
    pathLine.visible = false;
  }

  function syncPositionFromState() {
    pawnGroup.position.set(state.player.x, 0, state.player.z);
    if (!state.player.isMoving) {
      targetMarker.visible = false;
      pathLine.visible = false;
    }
  }

  function setDevPin(x, z, visible = true) {
    devPin.visible = visible;
    if (visible) {
      devPin.position.set(x, 0, z);
    }
  }

  function updatePathLine() {
    if (!pathLine.visible || state.player.targetX === null) return;
    const pos = pathGeo.attributes.position;
    pos.setXYZ(0, state.player.x, 0.14, state.player.z);
    pos.setXYZ(1, state.player.targetX, 0.14, state.player.targetZ);
    pos.needsUpdate = true;
    pathLine.computeLineDistances();
  }

  function update(dt, elapsed, { onArriveSettlement }) {
    // Meşale sıcak titremesi
    torchLight.intensity = 8.2 + Math.sin(elapsed * 8.2) * 1.4;

    if (targetMarker.visible) {
      const pulse = 1 + Math.sin(elapsed * 5.2) * 0.12;
      targetOuter.scale.set(pulse, pulse, 1);
    }

    if (devPin.visible) {
      pinOrb.position.y = 4.6 + Math.sin(elapsed * 4.5) * 0.28;
    }

    if (!state.player.isMoving || state.player.targetX === null) {
      bodyGroup.position.y = Math.sin(elapsed * 2.1) * 0.04;
      return;
    }

    const dx = state.player.targetX - state.player.x;
    const dz = state.player.targetZ - state.player.z;
    const dist = Math.hypot(dx, dz);

    // Yerleşime gidiliyorsa etkileşim yarıçapına girince varış tetikle
    const arrivalThreshold = state.player.targetSettlementId
      ? WORLD_CONFIG.gameplay.settlementInteractRadius * 0.65
      : 0.45;

    if (dist <= arrivalThreshold) {
      const arrivedSettlementId = state.player.targetSettlementId;
      if (!arrivedSettlementId) {
        state.player.x = state.player.targetX;
        state.player.z = state.player.targetZ;
      }
      pawnGroup.position.set(state.player.x, 0, state.player.z);
      stopMovement();
      if (arrivedSettlementId) {
        onArriveSettlement?.(arrivedSettlementId);
      }
      return;
    }

    const step = Math.min(dist, getPlayerMoveSpeed(state) * dt);
    state.player.x += (dx / dist) * step;
    state.player.z += (dz / dist) * step;
    pawnGroup.position.set(state.player.x, 0, state.player.z);

    // Yönelme açısı yumuşak dönüş
    const targetAngle = Math.atan2(dx, dz);
    let diff = targetAngle - pawnGroup.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    pawnGroup.rotation.y += diff * Math.min(1, dt * 11);

    // Yürüyüş/dörtnala zıplama efekti
    bodyGroup.position.y = Math.abs(Math.sin(elapsed * 12)) * 0.22;
    banner.rotation.z = Math.sin(elapsed * 9) * 0.14;

    updatePathLine();
  }

  return {
    pawnGroup,
    setDestination,
    stopMovement,
    syncPositionFromState,
    setDevPin,
    update,
  };
}
