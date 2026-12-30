/**
 * TAHASTAN - Faz 3: Minecraft Sadeliğinde Bloksu 3D Asker & 1. Şahıs Silah Görünümü
 */

import * as THREE from 'three';

const SHARED_GEO = {
  shadow: new THREE.CircleGeometry(0.62, 12),
  ring: new THREE.RingGeometry(0.56, 0.72, 18),
  leg: new THREE.BoxGeometry(0.28, 0.72, 0.28),
  torso: new THREE.BoxGeometry(0.68, 0.82, 0.42),
  head: new THREE.BoxGeometry(0.46, 0.46, 0.46),
  helmet: new THREE.BoxGeometry(0.52, 0.22, 0.52),
  arm: new THREE.BoxGeometry(0.24, 0.68, 0.24),
  swordBlade: new THREE.BoxGeometry(0.09, 1.05, 0.16),
  swordGuard: new THREE.BoxGeometry(0.32, 0.09, 0.14),
  shield: new THREE.BoxGeometry(0.14, 0.74, 0.54),
  cape: new THREE.BoxGeometry(0.62, 0.74, 0.08),
  hpBg: new THREE.PlaneGeometry(0.95, 0.12),
  hpFill: new THREE.PlaneGeometry(0.91, 0.08),
};

const SHARED_MAT = {
  shadow: new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0.48, depthWrite: false }),
  skin: new THREE.MeshStandardMaterial({ color: 0xc9a88a, roughness: 0.85 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x8f97a3, roughness: 0.4, metalness: 0.55 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x3b3f47, roughness: 0.65, metalness: 0.35 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd4a44d, roughness: 0.35, metalness: 0.65 }),
  hpBg: new THREE.MeshBasicMaterial({ color: 0x111216, side: THREE.DoubleSide }),
  slash: new THREE.MeshBasicMaterial({ color: 0xffe4b3, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }),
};

/**
 * Bloksu 3D savaşçı oluşturur (Kaptan, Müttefik veya Düşman)
 */
export function createSoldierMesh({ team, isPlayer = false, bannerHex = null, tier = 1 }) {
  const root = new THREE.Group();

  // Zemin gölgesi
  const shadow = new THREE.Mesh(SHARED_GEO.shadow, SHARED_MAT.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Net Dost / Düşman zemin halkası
  const ringColor = isPlayer ? 0xe6be68 : team === 'ally' ? 0x4ea3c8 : 0xc94141;
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: isPlayer ? 0.82 : 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(SHARED_GEO.ring, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);

  // Gövde pivotu (ölüm düşüşü & zıplama için)
  const rig = new THREE.Group();
  root.add(rig);

  const primaryColor = isPlayer
    ? 0x9c2f2f
    : team === 'ally'
      ? 0x2d5e80
      : new THREE.Color(bannerHex || '#8f2929').getHex();

  const armorMat = new THREE.MeshStandardMaterial({
    color: isPlayer ? 0x7a828f : team === 'ally' ? 0x5c6675 : 0x2d2a2f,
    roughness: 0.55,
    metalness: 0.35,
  });
  const tunicMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: 0.82,
  });
  const shieldMat = new THREE.MeshStandardMaterial({
    color: isPlayer ? 0x7a2424 : team === 'ally' ? 0x244963 : primaryColor,
    roughness: 0.72,
  });

  // Bacaklar
  const leftLeg = new THREE.Mesh(SHARED_GEO.leg, SHARED_MAT.darkSteel);
  leftLeg.position.set(-0.18, 0.36, 0);
  rig.add(leftLeg);

  const rightLeg = new THREE.Mesh(SHARED_GEO.leg, SHARED_MAT.darkSteel);
  rightLeg.position.set(0.18, 0.36, 0);
  rig.add(rightLeg);

  // Gövde & Pelerin
  const torso = new THREE.Mesh(SHARED_GEO.torso, tier >= 2 || isPlayer ? armorMat : tunicMat);
  torso.position.set(0, 1.12, 0);
  rig.add(torso);

  const cape = new THREE.Mesh(SHARED_GEO.cape, tunicMat);
  cape.position.set(0, 1.06, -0.25);
  cape.rotation.x = 0.12;
  rig.add(cape);

  // Kafa & Miğfer
  const head = new THREE.Mesh(SHARED_GEO.head, SHARED_MAT.skin);
  head.position.set(0, 1.76, 0);
  rig.add(head);

  const helmet = new THREE.Mesh(SHARED_GEO.helmet, isPlayer ? SHARED_MAT.gold : armorMat);
  helmet.position.set(0, 1.98, 0);
  rig.add(helmet);

  // Sağ Kol + Kılıç (pivot omuzda)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.46, 1.44, 0);
  rig.add(rightArmPivot);

  const rightArm = new THREE.Mesh(SHARED_GEO.arm, armorMat);
  rightArm.position.set(0, -0.28, 0);
  rightArmPivot.add(rightArm);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -0.58, 0.25);
  swordGroup.rotation.x = Math.PI * 0.42;
  const guard = new THREE.Mesh(SHARED_GEO.swordGuard, SHARED_MAT.gold);
  const blade = new THREE.Mesh(SHARED_GEO.swordBlade, SHARED_MAT.steel);
  blade.position.y = 0.56;
  swordGroup.add(guard, blade);
  rightArmPivot.add(swordGroup);

  // Sol Kol + Kalkan (pivot omuzda)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.46, 1.44, 0);
  rig.add(leftArmPivot);

  const leftArm = new THREE.Mesh(SHARED_GEO.arm, armorMat);
  leftArm.position.set(0, -0.28, 0);
  leftArmPivot.add(leftArm);

  const shield = new THREE.Mesh(SHARED_GEO.shield, shieldMat);
  shield.position.set(-0.1, -0.34, 0.26);
  leftArmPivot.add(shield);

  // Kısa savurma yayı (saldırı görseli)
  const slashMat = SHARED_MAT.slash.clone();
  const slashArc = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.65, 10, 1, -Math.PI * 0.35, Math.PI * 0.7), slashMat);
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.set(0, 1.18, 0.5);
  rig.add(slashArc);

  // Baş üstü mini can çubuğu (oyuncu hariç, hasar alınca görünür)
  let hpBarGroup = null;
  let hpFillMesh = null;
  if (!isPlayer) {
    hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 2.42, 0);
    hpBarGroup.visible = false;

    const bg = new THREE.Mesh(SHARED_GEO.hpBg, SHARED_MAT.hpBg);
    const fillMat = new THREE.MeshBasicMaterial({
      color: team === 'ally' ? 0x5dc48b : 0xd94e4e,
      side: THREE.DoubleSide,
    });
    hpFillMesh = new THREE.Mesh(SHARED_GEO.hpFill, fillMat);
    hpFillMesh.position.z = 0.01;
    hpBarGroup.add(bg, hpFillMesh);
    root.add(hpBarGroup);
  }

  return {
    root,
    rig,
    ring,
    leftLeg,
    rightLeg,
    leftArmPivot,
    rightArmPivot,
    slashArc,
    slashMat,
    hpBarGroup,
    hpFillMesh,
    hitMaterials: [armorMat, tunicMat, shieldMat],
    setVisibleBody(visible) {
      rig.visible = visible;
    },
    setHpRatio(ratio, camera) {
      if (!hpBarGroup || !hpFillMesh) return;
      const clamped = Math.max(0, Math.min(1, ratio));
      hpBarGroup.visible = clamped > 0 && clamped < 0.999;
      hpFillMesh.scale.x = Math.max(0.01, clamped);
      hpFillMesh.position.x = -(1 - clamped) * 0.455;
      if (hpBarGroup.visible && camera) {
        hpBarGroup.quaternion.copy(camera.quaternion);
      }
    },
    flashHit(active) {
      for (const m of [armorMat, tunicMat, shieldMat]) {
        m.emissive.setHex(active ? 0x7a1c1c : 0x000000);
      }
    },
    updateAnim({ moveSpeed, elapsed, swingTimer, swingDuration, blocking, dead, deathProgress }) {
      if (dead) {
        rig.rotation.x = -Math.min(1, deathProgress) * (Math.PI * 0.48);
        rig.position.y = -Math.min(1, deathProgress) * 0.42;
        ring.visible = false;
        slashMat.opacity = 0;
        return;
      }

      // Yürüyüş / koşma bacak salınımı
      const stride = Math.min(1, moveSpeed / 6.0);
      const walkCycle = Math.sin(elapsed * (7.5 + stride * 4.5));
      leftLeg.rotation.x = walkCycle * 0.58 * stride;
      rightLeg.rotation.x = -walkCycle * 0.58 * stride;
      rig.position.y = Math.abs(walkCycle) * 0.08 * stride;

      // Saldırı animasyonu (kılıç savurma + yay efekti)
      if (swingTimer > 0) {
        const t = 1 - swingTimer / swingDuration; // 0 -> 1
        const swingAngle = Math.sin(t * Math.PI);
        rightArmPivot.rotation.x = -0.35 - swingAngle * 1.45;
        rightArmPivot.rotation.y = (t - 0.5) * 1.5;
        slashMat.opacity = swingAngle * 0.58;
        slashArc.rotation.z = (t - 0.5) * 1.1;
      } else {
        rightArmPivot.rotation.x = -walkCycle * 0.32 * stride;
        rightArmPivot.rotation.y = 0;
        slashMat.opacity = 0;
      }

      // Blok / Kalkan pozu
      if (blocking) {
        leftArmPivot.rotation.x = -1.05;
        leftArmPivot.rotation.y = 0.65;
      } else {
        leftArmPivot.rotation.x = walkCycle * 0.25 * stride;
        leftArmPivot.rotation.y = 0;
      }
    },
  };
}

/**
 * 1. Şahıs (FPS) kamerasına takılan bloksu kılıç ve kalkan görünümü
 */
export function createFirstPersonViewModel() {
  const group = new THREE.Group();
  group.visible = false;

  // Sağ el kılıç
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.46, -0.38, -0.68);
  swordPivot.rotation.set(0.25, -0.22, 0.14);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.12), SHARED_MAT.steel);
  blade.position.y = 0.36;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.1), SHARED_MAT.gold);
  const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.07), SHARED_MAT.darkSteel);
  hilt.position.y = -0.11;
  swordPivot.add(blade, guard, hilt);
  group.add(swordPivot);

  // Sol el kalkan
  const shieldPivot = new THREE.Group();
  shieldPivot.position.set(-0.46, -0.44, -0.62);
  shieldPivot.rotation.set(0.08, 0.35, -0.08);

  const shieldBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.52, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x7a2424, roughness: 0.72 })
  );
  const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.04), SHARED_MAT.gold);
  shieldRim.position.z = -0.02;
  shieldPivot.add(shieldBody, shieldRim);
  group.add(shieldPivot);

  return {
    group,
    update({ moveSpeed, elapsed, swingTimer, swingDuration, blocking }) {
      const bob = Math.sin(elapsed * 9) * 0.018 * Math.min(1, moveSpeed / 5);

      // Kılıç savurma
      if (swingTimer > 0) {
        const t = 1 - swingTimer / swingDuration;
        const arc = Math.sin(t * Math.PI);
        swordPivot.position.set(0.46 - arc * 0.36, -0.34 + arc * 0.12, -0.68 - arc * 0.16);
        swordPivot.rotation.set(0.25 - arc * 1.15, -0.22 + arc * 0.9, 0.14 + arc * 0.65);
      } else {
        swordPivot.position.set(0.46, -0.38 + bob, -0.68);
        swordPivot.rotation.set(0.25, -0.22, 0.14);
      }

      // Kalkan kaldırma (Blok)
      const targetX = blocking ? -0.2 : -0.46;
      const targetY = blocking ? -0.2 : -0.44 + bob * 0.6;
      const targetZ = blocking ? -0.48 : -0.62;
      shieldPivot.position.x += (targetX - shieldPivot.position.x) * 0.28;
      shieldPivot.position.y += (targetY - shieldPivot.position.y) * 0.28;
      shieldPivot.position.z += (targetZ - shieldPivot.position.z) * 0.28;
      shieldPivot.rotation.y = blocking ? 0.12 : 0.35;
    },
  };
}
