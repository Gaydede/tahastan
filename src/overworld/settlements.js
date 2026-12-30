/**
 * TAHASTAN - 3D Yerleşimler (Şehirler, Köyler) ve Lanetli Bölgeler
 * Tüm veriyi data/worldData.js ve data/culturesData.js dosyalarından dinamik okur.
 */

import * as THREE from 'three';
import { SETTLEMENTS, CURSED_ZONES } from '../../data/worldData.js?v=5';
import { CULTURES } from '../../data/culturesData.js?v=5';
import { FACTIONS } from '../../data/factionsData.js?v=5';
import { getSettlementOwner } from '../core/diplomacy.js';

export function createWorldEntities(scene, labelsContainer, { onSelectSettlement }) {
  const settlementObjects = [];
  const cursedZoneObjects = [];
  const torchLights = [];

  // Paylaşılan düşük poligonlu aydınlık orta çağ materyalleri
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8e8b84, roughness: 0.85, flatShading: true });
  const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x6b3a30, roughness: 0.82, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x876242, roughness: 0.9, flatShading: true });
  const thatchMat = new THREE.MeshStandardMaterial({ color: 0xc2a163, roughness: 0.92, flatShading: true });
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xffa842 });
  const shadowDiscMat = new THREE.MeshBasicMaterial({
    color: 0x162018,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  // 1. Şehirler ve Köyler
  for (const data of SETTLEMENTS) {
    const group = new THREE.Group();
    group.position.set(data.x, 0, data.z);
    group.userData = { settlementId: data.id, settlement: data };

    const culture = CULTURES[data.cultureId];
    const bannerColor = new THREE.Color(data.bannerColor || culture?.color || '#8c2d2d');
    const bannerMat = new THREE.MeshStandardMaterial({
      color: bannerColor,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });

    if (data.type === 'city') {
      buildCityMesh(group, stoneMat, darkRoofMat, bannerMat, emberMat, shadowDiscMat, torchLights);
    } else {
      buildVillageMesh(group, woodMat, thatchMat, bannerMat, emberMat, shadowDiscMat);
    }

    scene.add(group);

    const labelEl = document.createElement('button');
    labelEl.type = 'button';
    labelEl.className = `map-label map-label--${data.type}`;
    labelEl.style.setProperty('--banner-color', data.bannerColor || '#c89d54');
    labelEl.innerHTML = `
      <span class="map-label__crest"></span>
      <span class="map-label__name">${data.name}</span>
    `;
    labelEl.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelectSettlement?.(data);
    });
    labelsContainer.appendChild(labelEl);

    settlementObjects.push({
      data,
      group,
      bannerMat,
      labelEl,
      nameEl: labelEl.querySelector('.map-label__name'),
      labelOffsetY: data.type === 'city' ? 6.4 : 3.9,
    });
  }

  // 2. Tehlike Bölgeleri
  for (const zone of CURSED_ZONES) {
    const group = new THREE.Group();
    group.position.set(zone.x, 0, zone.z);

    const ringGeo = new THREE.RingGeometry(zone.radius * 0.86, zone.radius, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: zone.color,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    group.add(ring);

    const obeliskMat = new THREE.MeshStandardMaterial({
      color: 0x353b42,
      roughness: 0.85,
      flatShading: true,
    });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const r = zone.radius * 0.35;
      const obelisk = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.6 + i * 0.6, 4), obeliskMat);
      obelisk.position.set(Math.cos(a) * r, 1.8, Math.sin(a) * r);
      obelisk.rotation.z = (i - 1) * 0.09;
      group.add(obelisk);
    }

    scene.add(group);

    const labelEl = document.createElement('div');
    labelEl.className = 'map-label map-label--cursed';
    labelEl.textContent = `☠ ${zone.name}`;
    labelsContainer.appendChild(labelEl);

    cursedZoneObjects.push({ data: zone, group, ring, labelEl });
  }

  function syncOwnerBanners(state) {
    for (const item of settlementObjects) {
      const ownerId = getSettlementOwner(state, item.data.id);
      const faction = FACTIONS[ownerId];
      const hex = faction?.color || item.data.bannerColor || '#c89d54';
      item.bannerMat.color.set(hex);
      item.labelEl.style.setProperty('--banner-color', hex);
      item.labelEl.classList.toggle('is-player-owned', ownerId === 'player');
      item.nameEl.textContent = ownerId === 'player' ? `👑 ${item.data.name}` : item.data.name;
    }
  }

  const projVec = new THREE.Vector3();

  function update(elapsed, camera, viewportW, viewportH) {
    for (let i = 0; i < torchLights.length; i++) {
      const t = torchLights[i];
      t.light.intensity = 10.5 + Math.sin(elapsed * 6.5 + i * 2.1) * 2.2;
    }

    for (let i = 0; i < cursedZoneObjects.length; i++) {
      const cz = cursedZoneObjects[i];
      cz.ring.rotation.z = elapsed * 0.08 * (i % 2 === 0 ? 1 : -1);
      cz.ring.material.opacity = 0.2 + Math.sin(elapsed * 1.4 + i) * 0.07;

      projVec.set(cz.data.x, 3.5, cz.data.z);
      positionLabel(cz.labelEl, projVec, camera, viewportW, viewportH);
    }

    for (const item of settlementObjects) {
      projVec.set(item.data.x, item.labelOffsetY, item.data.z);
      positionLabel(item.labelEl, projVec, camera, viewportW, viewportH);
    }
  }

  function findSettlementAt(x, z, padding = 1.6) {
    for (const s of SETTLEMENTS) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d <= s.radius + padding) return s;
    }
    return null;
  }

  function getCursedZoneAt(x, z) {
    for (const zData of CURSED_ZONES) {
      if (Math.hypot(x - zData.x, z - zData.z) <= zData.radius) {
        return zData;
      }
    }
    return null;
  }

  return {
    update,
    syncOwnerBanners,
    findSettlementAt,
    getCursedZoneAt,
  };
}

function positionLabel(el, worldPos, camera, width, height) {
  worldPos.project(camera);
  if (worldPos.z > 1) {
    el.style.display = 'none';
    return;
  }
  const sx = (worldPos.x * 0.5 + 0.5) * width;
  const sy = (-worldPos.y * 0.5 + 0.5) * height;
  if (sx < -80 || sx > width + 80 || sy < -40 || sy > height + 40) {
    el.style.display = 'none';
    return;
  }
  el.style.display = 'flex';
  el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
}

function buildCityMesh(group, stoneMat, roofMat, bannerMat, emberMat, shadowMat, torchLights) {
  // Zemin gölge diski
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(4.8, 16), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // Kale taş tabanı
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.0, 1.3, 8), stoneMat);
  base.position.y = 0.65;
  group.add(base);

  // Merkez iç kale kulesi
  const keep = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.3, 2.4), stoneMat);
  keep.position.y = 2.4;
  group.add(keep);

  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.9, 4), roofMat);
  keepRoof.position.y = 4.95;
  keepRoof.rotation.y = Math.PI / 4;
  group.add(keepRoof);

  // 4 köşe burcu
  const offsets = [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ];
  for (const [ox, oz] of offsets) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 2.8, 6), stoneMat);
    tower.position.set(ox, 1.4, oz);
    group.add(tower);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.1, 6), roofMat);
    cap.position.set(ox, 3.3, oz);
    group.add(cap);
  }

  // Sancak direği ve bayrak
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 5), stoneMat);
  pole.position.set(0, 6.4, 0);
  group.add(pole);

  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.85), bannerMat);
  flag.position.set(0.75, 7.1, 0);
  group.add(flag);

  // Kale kapısı önünde sıcak meşale/mangal ışığı
  const brazier = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), emberMat);
  brazier.position.set(0, 1.25, 3.4);
  group.add(brazier);

  const light = new THREE.PointLight(0xff8c38, 11, 18, 1.8);
  light.position.set(0, 2.4, 3.5);
  group.add(light);
  torchLights.push({ light });
}

function buildVillageMesh(group, woodMat, thatchMat, bannerMat, emberMat, shadowMat) {
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(3.2, 14), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // 3 küçük kulübe
  const huts = [
    [-1.4, -0.9, 0.3],
    [1.3, -0.6, -0.5],
    [0.1, 1.35, 0.8],
  ];
  for (const [hx, hz, rot] of huts) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 1.05), woodMat);
    body.position.set(hx, 0.48, hz);
    body.rotation.y = rot;
    group.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.85, 4), thatchMat);
    roof.position.set(hx, 1.35, hz);
    roof.rotation.y = rot + Math.PI / 4;
    group.add(roof);
  }

  // Köy meydanı kamp ateşi
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 5), emberMat);
  fire.position.set(0, 0.28, 0);
  group.add(fire);

  // Küçük sancak
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 5), woodMat);
  pole.position.set(-0.2, 1.1, -1.6);
  group.add(pole);

  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.55), bannerMat);
  flag.position.set(0.28, 1.85, -1.6);
  group.add(flag);
}
