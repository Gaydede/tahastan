/**
 * TAHASTAN - Haritada Gezen Düşman Grupları (Devriye, Takip, Kaçış & Çarpışma)
 * Mount & Blade kuralı: Sadece zaman akarken hareket ederler!
 */

import * as THREE from 'three';
import { WORLD_CONFIG } from '../../data/worldData.js?v=5';
import { ENEMY_TEMPLATES, ENEMY_SPAWNS } from '../../data/enemiesData.js?v=5';
import { getPartyCombatPower, getCargoValue } from '../core/state.js';

export function createRoamingEnemies(scene, labelsContainer, { onSelectEnemy, onCollideEnemy }) {
  const halfW = WORLD_CONFIG.width * 0.46;
  const halfH = WORLD_CONFIG.height * 0.46;
  const templatesById = Object.fromEntries(ENEMY_TEMPLATES.map((t) => [t.id, t]));

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1f1b1d, roughness: 0.9, flatShading: true });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x5d6169, roughness: 0.5, metalness: 0.45, flatShading: true });
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050608,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const bands = [];

  ENEMY_SPAWNS.forEach((spawn, index) => {
    const template = templatesById[spawn.templateId];
    if (!template) return;

    const band = createBandInstance(index, template, spawn, scene, labelsContainer, {
      bodyMat,
      steelMat,
      shadowMat,
      onSelectEnemy,
    });
    bands.push(band);
  });

  const projVec = new THREE.Vector3();

  function update(dt, elapsed, hoursDelta, state, camera, viewportW, viewportH) {
    const playerPower = getPartyCombatPower(state);
    const cargoValue = getCargoValue(state);
    // Zengin kervan mıknatısı: değerli kargo taşırken haydutlar çok daha uzaktan ve cesurca saldırır!
    const caravanAggroMult = cargoValue >= 320 ? 1.55 : cargoValue >= 150 ? 1.32 : 1.0;
    const caravanBravery = cargoValue >= 150 ? 0.58 : 0.78;
    const timeFlowing = state.time.isFlowing && !state.modalOpen;

    for (const band of bands) {
      if (!band.alive) {
        if (hoursDelta > 0) {
          band.respawnHours -= hoursDelta;
          if (band.respawnHours <= 0) {
            respawnBand(band);
          }
        }
        band.labelEl.style.display = 'none';
        continue;
      }

      if (band.engageCooldown > 0 && hoursDelta > 0) {
        band.engageCooldown = Math.max(0, band.engageCooldown - hoursDelta);
      }

      if (timeFlowing) {
        const dxToPlayer = state.player.x - band.x;
        const dzToPlayer = state.player.z - band.z;
        const distToPlayer = Math.hypot(dxToPlayer, dzToPlayer);
        const bandPower = band.count * band.template.powerPerUnit;

        if (distToPlayer <= 4.3 && band.engageCooldown <= 0) {
          onCollideEnemy?.(band);
          return;
        }

        let moveX = 0;
        let moveZ = 0;
        const speedMult = state.time.isWaitingHold ? 1.8 : state.time.isWaitingToggle ? 1.25 : 1.0;
        const effectiveAggro = band.template.aggroRadius * caravanAggroMult;

        if (distToPlayer < effectiveAggro && band.engageCooldown <= 0) {
          if (bandPower >= playerPower * caravanBravery) {
            band.aiState = 'chase';
            moveX = dxToPlayer / Math.max(0.01, distToPlayer);
            moveZ = dzToPlayer / Math.max(0.01, distToPlayer);
          } else {
            band.aiState = 'flee';
            moveX = -dxToPlayer / Math.max(0.01, distToPlayer);
            moveZ = -dzToPlayer / Math.max(0.01, distToPlayer);
          }
        } else {
          // Bölgesinde devriye gez
          band.aiState = 'patrol';
          const dwp = Math.hypot(band.wpX - band.x, band.wpZ - band.z);
          if (dwp < 2.2) {
            pickNewPatrolPoint(band, halfW, halfH);
          } else {
            moveX = (band.wpX - band.x) / dwp;
            moveZ = (band.wpZ - band.z) / dwp;
          }
        }

        const step = band.template.speed * speedMult * dt;
        band.x = Math.max(-halfW, Math.min(halfW, band.x + moveX * step));
        band.z = Math.max(-halfH, Math.min(halfH, band.z + moveZ * step));
        band.group.position.set(band.x, 0, band.z);

        if (Math.hypot(moveX, moveZ) > 0.01) {
          const targetRot = Math.atan2(moveX, moveZ);
          band.group.rotation.y = targetRot;
          band.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 10 + band.id)) * 0.16;
        }
      } else {
        band.bodyGroup.position.y = 0;
      }

      // Tehdit rengi & 3D ekran etiketi
      const bandPower = band.count * band.template.powerPerUnit;
      const threat =
        bandPower > playerPower * 1.18
          ? 'danger'
          : bandPower < playerPower * 0.78
            ? 'weak'
            : 'even';

      band.labelEl.dataset.threat = threat;
      band.labelCountEl.textContent = String(band.count);
      band.labelTagEl.textContent =
        band.aiState === 'chase' ? '!' : band.aiState === 'flee' ? '»' : '';

      projVec.set(band.x, 3.8, band.z);
      projVec.project(camera);
      if (projVec.z > 1) {
        band.labelEl.style.display = 'none';
      } else {
        const sx = (projVec.x * 0.5 + 0.5) * viewportW;
        const sy = (-projVec.y * 0.5 + 0.5) * viewportH;
        if (sx < -80 || sx > viewportW + 80 || sy < -40 || sy > viewportH + 40) {
          band.labelEl.style.display = 'none';
        } else {
          band.labelEl.style.display = 'flex';
          band.labelEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
    }
  }

  function findEnemyAt(x, z, radius = 4.6) {
    for (const band of bands) {
      if (!band.alive) continue;
      if (Math.hypot(x - band.x, z - band.z) <= radius) {
        return band;
      }
    }
    return null;
  }

  function defeatBand(band) {
    band.alive = false;
    band.group.visible = false;
    band.labelEl.style.display = 'none';
    band.respawnHours = 28 + Math.random() * 18;
  }

  function disengageBand(band, playerX, playerZ) {
    // Geri çekilme sonrası düşmanı hafifçe uzağa itip kısa bekleme süresi ver
    band.engageCooldown = 4.5;
    const dx = band.x - playerX;
    const dz = band.z - playerZ;
    const dist = Math.max(0.1, Math.hypot(dx, dz));
    band.x = Math.max(-halfW, Math.min(halfW, band.x + (dx / dist) * 7));
    band.z = Math.max(-halfH, Math.min(halfH, band.z + (dz / dist) * 7));
    band.group.position.set(band.x, 0, band.z);
  }

  function resetAllBands() {
    for (const band of bands) {
      respawnBand(band);
    }
  }

  return {
    bands,
    update,
    findEnemyAt,
    defeatBand,
    disengageBand,
    resetAllBands,
  };
}

function createBandInstance(id, template, spawn, scene, labelsContainer, { bodyMat, steelMat, shadowMat, onSelectEnemy }) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.3, 12), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  group.add(shadow);

  // 3 küçük haydut silüeti (grup hissi verir)
  const bannerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(template.bannerColor),
    side: THREE.DoubleSide,
    roughness: 0.7,
  });

  const offsets = [
    [0, 0],
    [-0.65, -0.55],
    [0.65, -0.55],
  ];
  offsets.forEach(([ox, oz], i) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.95, 0.42), bodyMat);
    body.position.set(ox, 0.58, oz);
    bodyGroup.add(body);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 5), i === 0 ? steelMat : bodyMat);
    head.position.set(ox, 1.25, oz);
    bodyGroup.add(head);
  });

  // Sivri düşman sancağı
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.7, 5), steelMat);
  pole.position.set(0.35, 1.45, 0);
  bodyGroup.add(pole);

  const flag = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.0, 3), bannerMat);
  flag.position.set(0.35, 2.55, -0.32);
  flag.rotation.x = -Math.PI / 2;
  bodyGroup.add(flag);

  scene.add(group);

  const labelEl = document.createElement('button');
  labelEl.type = 'button';
  labelEl.className = 'map-label map-label--enemy';
  labelEl.innerHTML = `
    <span class="enemy-dot" style="background:${template.bannerColor}"></span>
    <span class="map-label__name">${template.name}</span>
    <span class="enemy-count"></span>
    <span class="enemy-ai-tag"></span>
  `;

  const band = {
    id,
    template,
    homeX: spawn.homeX,
    homeZ: spawn.homeZ,
    x: spawn.homeX,
    z: spawn.homeZ,
    wpX: spawn.homeX,
    wpZ: spawn.homeZ,
    count: randInt(template.minCount, template.maxCount),
    alive: true,
    aiState: 'patrol',
    engageCooldown: 0,
    respawnHours: 0,
    group,
    bodyGroup,
    labelEl,
    labelCountEl: labelEl.querySelector('.enemy-count'),
    labelTagEl: labelEl.querySelector('.enemy-ai-tag'),
  };

  labelEl.addEventListener('click', (e) => {
    e.stopPropagation();
    onSelectEnemy?.(band);
  });
  labelsContainer.appendChild(labelEl);

  respawnBand(band);
  return band;
}

function respawnBand(band) {
  const angle = Math.random() * Math.PI * 2;
  const dist = Math.random() * 8;
  band.x = band.homeX + Math.cos(angle) * dist;
  band.z = band.homeZ + Math.sin(angle) * dist;
  band.count = randInt(band.template.minCount, band.template.maxCount);
  band.alive = true;
  band.aiState = 'patrol';
  band.engageCooldown = 0;
  band.respawnHours = 0;
  band.group.position.set(band.x, 0, band.z);
  band.group.visible = true;
  pickNewPatrolPoint(band, WORLD_CONFIG.width * 0.46, WORLD_CONFIG.height * 0.46);
}

function pickNewPatrolPoint(band, halfW, halfH) {
  const angle = Math.random() * Math.PI * 2;
  const r = 6 + Math.random() * band.template.patrolRadius;
  band.wpX = Math.max(-halfW, Math.min(halfW, band.homeX + Math.cos(angle) * r));
  band.wpZ = Math.max(-halfH, Math.min(halfH, band.homeZ + Math.sin(angle) * r));
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}
