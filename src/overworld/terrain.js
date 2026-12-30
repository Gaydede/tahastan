/**
 * TAHASTAN - Harita Zemini (assets/map.png + Prosedürel Karanlık Fantezi Haritası)
 * Dev Modu'ndaki "Harita Test Et" ile galeriden seçilen görseli anında uygular.
 */

import * as THREE from 'three';
import { WORLD_CONFIG, SETTLEMENTS, CURSED_ZONES } from '../../data/worldData.js';

export function createTerrain(scene) {
  const { width, height, mapImagePath } = WORLD_CONFIG;

  // Prosedürel yedek harita dokusu (assets/map.png yoksa bunu kullanır)
  const proceduralTexture = createProceduralDarkMapTexture(width, height);

  const groundMaterial = new THREE.MeshStandardMaterial({
    map: proceduralTexture,
    roughness: 0.92,
    metalness: 0.05,
  });

  const groundGeo = new THREE.PlaneGeometry(width, height, 1, 1);
  const groundMesh = new THREE.Mesh(groundGeo, groundMaterial);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = 0;
  groundMesh.name = 'overworld_ground';
  scene.add(groundMesh);

  // Haritanın dışında kalan karanlık deniz/boşluk çerçevesi
  const outerGeo = new THREE.PlaneGeometry(width * 3.2, height * 3.2);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x090d12,
  });
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  outerMesh.rotation.x = -Math.PI / 2;
  outerMesh.position.y = -0.15;
  scene.add(outerMesh);

  // Harita kenarı ince antik pirinç çerçeve
  const borderEdges = new THREE.EdgesGeometry(new THREE.PlaneGeometry(width, height));
  const borderMat = new THREE.LineBasicMaterial({
    color: 0x8f7245,
    transparent: true,
    opacity: 0.45,
  });
  const borderLine = new THREE.LineSegments(borderEdges, borderMat);
  borderLine.rotation.x = -Math.PI / 2;
  borderLine.position.y = 0.06;
  scene.add(borderLine);

  // Dev Modu için açılıp kapanabilen koordinat ızgarası
  const gridHelper = createCoordinateGrid(width, height);
  gridHelper.visible = false;
  scene.add(gridHelper);

  // 3D Low-Poly Harita Dekoru (Kara ormanlar, dağ zirveleri, taş köprü ve yıkık gözetleme kulesi)
  const decorGroup = createOverworldDecor();
  scene.add(decorGroup);

  let activeObjectUrl = null;
  let customTexture = null;
  let defaultMapTexture = proceduralTexture;

  // Eğer assets/map.png projede mevcutsa otomatik yükle
  const loader = new THREE.TextureLoader();
  if (mapImagePath) {
    loader.load(
      mapImagePath,
      (tex) => {
        configureTexture(tex);
        defaultMapTexture = tex;
        if (!customTexture) {
          groundMaterial.map = tex;
          groundMaterial.needsUpdate = true;
        }
      },
      undefined,
      () => {
        // Dosya henüz eklenmediyse sessizce prosedürel haritayı koru
      }
    );
  }

  function applyCustomMapFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('Dosya seçilmedi.'));
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      loader.load(
        objectUrl,
        (tex) => {
          configureTexture(tex);
          if (customTexture) customTexture.dispose();
          if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);

          customTexture = tex;
          activeObjectUrl = objectUrl;

          groundMaterial.map = tex;
          groundMaterial.needsUpdate = true;
          resolve({
            name: file.name,
            width: tex.image?.width || 0,
            height: tex.image?.height || 0,
          });
        },
        undefined,
        (err) => {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      );
    });
  }

  function resetToDefaultMap() {
    if (customTexture) {
      customTexture.dispose();
      customTexture = null;
    }
    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = null;
    }
    groundMaterial.map = defaultMapTexture;
    groundMaterial.needsUpdate = true;
  }

  function setGridVisible(visible) {
    gridHelper.visible = Boolean(visible);
  }

  function setDecorVisible(visible) {
    decorGroup.visible = Boolean(visible);
  }

  return {
    groundMesh,
    applyCustomMapFile,
    resetToDefaultMap,
    setGridVisible,
    setDecorVisible,
  };
}

function createOverworldDecor() {
  const group = new THREE.Group();

  const peakMat = new THREE.MeshStandardMaterial({ color: 0x3e4450, roughness: 0.92, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.85, flatShading: true });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2d4835, roughness: 0.92, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x523b2a, roughness: 0.94, flatShading: true });
  const ruinMat = new THREE.MeshStandardMaterial({ color: 0x6b645a, roughness: 0.9, flatShading: true });

  // 1. Kuzey & Batı Kül Dağları (low-poly sivri zirveler)
  const mountains = [
    [-78, -46, 7.8, 12], [-64, -44, 6.2, 9.5], [-52, -50, 7.0, 11],
    [-34, -52, 5.8, 8.8], [-18, -50, 5.0, 7.5], [30, -54, 6.6, 10],
    [46, -50, 5.8, 9.2], [-86, -18, 6.8, 10.5], [-80, -4, 5.5, 8.2],
    [-74, 8, 4.8, 7.0],
  ];
  for (const [mx, mz, r, h] of mountains) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), peakMat);
    peak.position.set(mx, h * 0.45, mz);
    peak.rotation.y = mx * 0.3;
    group.add(peak);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.38, h * 0.34, 5), snowMat);
    cap.position.set(mx, h * 0.78, mz);
    cap.rotation.y = mx * 0.3;
    group.add(cap);
  }

  // 2. Karanlık Çam Ormanı Öbekleri
  const forestCenters = [
    [-30, -4], [-58, 2], [-10, 34], [24, 34], [18, -8], [-2, -26], [52, 2],
  ];
  const treeOffsets = [
    [0, 0, 1.0], [2.4, 1.2, 0.85], [-2.2, 1.6, 0.92],
    [1.1, -2.3, 0.8], [-2.6, -1.7, 1.08], [3.5, -1.0, 0.76],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.1, 5);
  const foliageGeo = new THREE.ConeGeometry(1.15, 2.8, 5);

  for (const [fx, fz] of forestCenters) {
    for (const [ox, oz, s] of treeOffsets) {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(fx + ox, 0.55 * s, fz + oz);
      trunk.scale.setScalar(s);
      group.add(trunk);

      const foliage = new THREE.Mesh(foliageGeo, pineMat);
      foliage.position.set(fx + ox, 2.1 * s, fz + oz);
      foliage.scale.setScalar(s);
      group.add(foliage);
    }
  }

  // 3. Nehir Üzerinde Eski Taş Köprü (Yitik Köy - Kül Ovası arası)
  const bridge = new THREE.Group();
  bridge.position.set(4, 0, 2);
  bridge.rotation.y = -0.55;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 2.6), ruinMat);
  deck.position.y = 0.35;
  bridge.add(deck);
  for (const side of [-1.15, 1.15]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.45, 0.26), ruinMat);
    rail.position.set(0, 0.75, side);
    bridge.add(rail);
  }
  group.add(bridge);

  // 4. Yol Kavşağında Yıkık Gözetleme Kulesi
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.3, 4.2, 6), ruinMat);
  tower.position.set(-14, 2.1, -24);
  group.add(tower);

  return group;
}

function configureTexture(tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
}

function createCoordinateGrid(width, height) {
  const group = new THREE.Group();
  const step = 10;
  const halfW = width / 2;
  const halfH = height / 2;

  const points = [];
  for (let x = -Math.floor(halfW / step) * step; x <= halfW; x += step) {
    points.push(new THREE.Vector3(x, 0.12, -halfH), new THREE.Vector3(x, 0.12, halfH));
  }
  for (let z = -Math.floor(halfH / step) * step; z <= halfH; z += step) {
    points.push(new THREE.Vector3(-halfW, 0.12, z), new THREE.Vector3(halfW, 0.12, z));
  }

  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineBasicMaterial({
    color: 0xc89d54,
    transparent: true,
    opacity: 0.28,
  });
  group.add(new THREE.LineSegments(geo, mat));

  // Merkez eksen çizgileri (x=0 ve z=0 daha belirgin)
  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-halfW, 0.15, 0),
    new THREE.Vector3(halfW, 0.15, 0),
    new THREE.Vector3(0, 0.15, -halfH),
    new THREE.Vector3(0, 0.15, halfH),
  ]);
  const axisMat = new THREE.LineBasicMaterial({
    color: 0xe6be73,
    transparent: true,
    opacity: 0.6,
  });
  group.add(new THREE.LineSegments(axisGeo, axisMat));

  return group;
}

/**
 * Geçici prosedürel dark fantasy harita dokusu (1024x700)
 * Yerleşimleri, yolları, dağları, kıyıyı ve lanetli bölgeleri çizilmiş parşömen hissiyle üretir.
 */
function createProceduralDarkMapTexture(worldW, worldH) {
  const cw = 1024;
  const ch = Math.round(cw * (worldH / worldW));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');

  const toCanvas = (x, z) => ({
    cx: ((x + worldW / 2) / worldW) * cw,
    cy: ((z + worldH / 2) / worldH) * ch,
  });

  // 1. Taban kara parşömen / soğuk toprak gradyanı
  const baseGrad = ctx.createRadialGradient(cw * 0.45, ch * 0.48, 40, cw * 0.5, ch * 0.5, cw * 0.65);
  baseGrad.addColorStop(0, '#4f483d');
  baseGrad.addColorStop(0.55, '#3b3932');
  baseGrad.addColorStop(1, '#25292e');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, cw, ch);

  // 2. Doğu / Güneydoğu soğuk sisli deniz kıyısı (Sisliman tarafı)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cw, ch * 0.35);
  ctx.bezierCurveTo(cw * 0.85, ch * 0.48, cw * 0.78, ch * 0.72, cw * 0.62, ch);
  ctx.lineTo(cw, ch);
  ctx.closePath();
  const seaGrad = ctx.createLinearGradient(cw * 0.65, ch * 0.45, cw, ch);
  seaGrad.addColorStop(0, '#253c4d');
  seaGrad.addColorStop(1, '#152532');
  ctx.fillStyle = seaGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 195, 215, 0.38)';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();

  // 3. Organik toprak dokusu & karanlık orman lekeleri (deterministik)
  let seed = 4217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const px = rand() * cw;
    const py = rand() * ch;
    const r = 10 + rand() * 42;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(18, 24, 18, 0.16)' : 'rgba(68, 56, 44, 0.08)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Lanetli bölge lekeleri
  for (const zone of CURSED_ZONES) {
    const { cx, cy } = toCanvas(zone.x, zone.z);
    const rad = (zone.radius / worldW) * cw * 1.15;
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    grad.addColorStop(0, `${zone.color}88`);
    grad.addColorStop(0.65, `${zone.color}33`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Kuzey ve Batı sıra dağları (el çizimi harita stili)
  const mountainRanges = [
    [-78, -46], [-66, -42], [-56, -48], [-38, -50], [-22, -48],
    [-85, -18], [-78, -6], [-72, 6], [28, -54], [44, -48],
  ];
  ctx.strokeStyle = 'rgba(145, 132, 114, 0.32)';
  ctx.fillStyle = 'rgba(22, 20, 20, 0.58)';
  ctx.lineWidth = 2;
  for (const [mx, mz] of mountainRanges) {
    const { cx, cy } = toCanvas(mx, mz);
    const s = 18 + rand() * 14;
    ctx.beginPath();
    ctx.moveTo(cx - s, cy + s * 0.55);
    ctx.lineTo(cx, cy - s * 0.7);
    ctx.lineTo(cx + s, cy + s * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 6. Nehrin kıvrımlı akışı
  ctx.save();
  ctx.beginPath();
  const r0 = toCanvas(-12, -74);
  const r1 = toCanvas(-6, -15);
  const r2 = toCanvas(12, 18);
  const r3 = toCanvas(52, 58);
  ctx.moveTo(r0.cx, r0.cy);
  ctx.bezierCurveTo(r1.cx, r1.cy, r2.cx, r2.cy, r3.cx, r3.cy);
  ctx.strokeStyle = 'rgba(34, 58, 74, 0.85)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(92, 134, 158, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  // 7. Yerleşimler arası eski ticaret yolları
  const roadPairs = [
    ['karakale', 'yitik_koy'],
    ['yitik_koy', 'sisliman'],
    ['karakale', 'kizilhisar'],
    ['kizilhisar', 'kul_ovasi'],
    ['kul_ovasi', 'sisliman'],
    ['yitik_koy', 'kizilhisar'],
  ];

  const byId = Object.fromEntries(SETTLEMENTS.map((s) => [s.id, s]));
  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = 'rgba(182, 150, 102, 0.42)';
  ctx.lineWidth = 2.5;
  for (const [aId, bId] of roadPairs) {
    const a = byId[aId];
    const b = byId[bId];
    if (!a || !b) continue;
    const p1 = toCanvas(a.x, a.z);
    const p2 = toCanvas(b.x, b.z);
    const midX = (p1.cx + p2.cx) * 0.5 + (rand() - 0.5) * 32;
    const midY = (p1.cy + p2.cy) * 0.5 + (rand() - 0.5) * 32;
    ctx.beginPath();
    ctx.moveTo(p1.cx, p1.cy);
    ctx.quadraticCurveTo(midX, midY, p2.cx, p2.cy);
    ctx.stroke();
  }
  ctx.restore();

  // 8. Sol alt köşeye hafif antik pusula gülü
  drawCompassRose(ctx, 88, ch - 84, 34);

  // 9. Kenar vinyeti (parşömen yaşlandırma)
  const vig = ctx.createRadialGradient(cw / 2, ch / 2, cw * 0.35, cw / 2, ch / 2, cw * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(7, 8, 10, 0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, cw, ch);

  const texture = new THREE.CanvasTexture(canvas);
  configureTexture(texture);
  return texture;
}

function drawCompassRose(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(196, 162, 104, 0.36)';
  ctx.fillStyle = 'rgba(196, 162, 104, 0.32)';
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(5, -6);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('K', 0, -r - 6);
  ctx.restore();
}
