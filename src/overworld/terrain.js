/**
 * TAHASTAN - Faz 4: Genişletilmiş Aydınlık Harita Zemini (320×220) + 3D Dekor
 * assets/map.png varsa otomatik yükler, yoksa güneşli yeşil vadi/bozkır/deniz haritası üretir.
 */

import * as THREE from 'three';
import { WORLD_CONFIG, SETTLEMENTS, CURSED_ZONES } from '../../data/worldData.js?v=5';

export function createTerrain(scene) {
  const { width, height, mapImagePath } = WORLD_CONFIG;

  const proceduralTexture = createBrightFantasyMapTexture(width, height);

  const groundMaterial = new THREE.MeshStandardMaterial({
    map: proceduralTexture,
    roughness: 0.9,
    metalness: 0.02,
  });

  const groundGeo = new THREE.PlaneGeometry(width, height, 1, 1);
  const groundMesh = new THREE.Mesh(groundGeo, groundMaterial);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = 0;
  groundMesh.name = 'overworld_ground';
  scene.add(groundMesh);

  // Haritanın çevresindeki mavi açık deniz düzlemi
  const outerGeo = new THREE.PlaneGeometry(width * 3.2, height * 3.2);
  const outerMat = new THREE.MeshBasicMaterial({ color: 0x265b7d });
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  outerMesh.rotation.x = -Math.PI / 2;
  outerMesh.position.y = -0.18;
  scene.add(outerMesh);

  // Harita kenarı antik altın çerçeve
  const borderEdges = new THREE.EdgesGeometry(new THREE.PlaneGeometry(width, height));
  const borderMat = new THREE.LineBasicMaterial({
    color: 0xd9b36c,
    transparent: true,
    opacity: 0.55,
  });
  const borderLine = new THREE.LineSegments(borderEdges, borderMat);
  borderLine.rotation.x = -Math.PI / 2;
  borderLine.position.y = 0.07;
  scene.add(borderLine);

  const gridHelper = createCoordinateGrid(width, height);
  gridHelper.visible = false;
  scene.add(gridHelper);

  const decorGroup = createOverworldDecor();
  scene.add(decorGroup);

  let activeObjectUrl = null;
  let customTexture = null;
  let defaultMapTexture = proceduralTexture;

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
        // Dosya yoksa prosedürel haritayı koru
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

  const peakMat = new THREE.MeshStandardMaterial({ color: 0x67707d, roughness: 0.9, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xeaf1f7, roughness: 0.8, flatShading: true });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x3b6e42, roughness: 0.9, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4e35, roughness: 0.94, flatShading: true });
  const ruinMat = new THREE.MeshStandardMaterial({ color: 0x9c9282, roughness: 0.88, flatShading: true });

  // 1. Kuzey & Batı Sıradağları (Ayazkale & Karakale çevresi)
  const mountains = [
    [-118, -74, 9.5, 15], [-98, -78, 8.2, 13], [-76, -84, 8.8, 14],
    [-20, -86, 7.6, 12], [6, -84, 7.0, 11], [58, -82, 8.0, 13],
    [-124, -38, 8.5, 13], [-116, -12, 7.2, 11], [-112, 12, 6.4, 9.5],
    [-64, -54, 6.5, 10], [-28, -68, 6.0, 9.2],
  ];
  for (const [mx, mz, r, h] of mountains) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), peakMat);
    peak.position.set(mx, h * 0.45, mz);
    peak.rotation.y = mx * 0.25;
    group.add(peak);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.36, 5), snowMat);
    cap.position.set(mx, h * 0.78, mz);
    cap.rotation.y = mx * 0.25;
    group.add(cap);
  }

  // 2. Geniş Yeşil Çam Ormanı Öbekleri
  const forestCenters = [
    [-52, -4], [-86, 10], [-18, 36], [28, 22], [18, -22],
    [-12, -32], [58, 18], [-58, 56], [42, 62], [-28, -56], [16, 74],
  ];
  const treeOffsets = [
    [0, 0, 1.05], [2.8, 1.4, 0.9], [-2.6, 1.8, 0.95],
    [1.3, -2.6, 0.85], [-2.9, -1.9, 1.12], [4.1, -1.1, 0.82],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.1, 5);
  const foliageGeo = new THREE.ConeGeometry(1.22, 2.9, 5);

  for (const [fx, fz] of forestCenters) {
    for (const [ox, oz, s] of treeOffsets) {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(fx + ox, 0.55 * s, fz + oz);
      trunk.scale.setScalar(s);
      group.add(trunk);

      const foliage = new THREE.Mesh(foliageGeo, pineMat);
      foliage.position.set(fx + ox, 2.15 * s, fz + oz);
      foliage.scale.setScalar(s);
      group.add(foliage);
    }
  }

  // 3. İki Taş Köprü (Merkez Nehir & Güney Vadisi)
  const bridges = [
    [4, 2, -0.52],
    [22, 48, -0.78],
  ];
  for (const [bx, bz, rot] of bridges) {
    const bridge = new THREE.Group();
    bridge.position.set(bx, 0, bz);
    bridge.rotation.y = rot;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.55, 2.8), ruinMat);
    deck.position.y = 0.35;
    bridge.add(deck);
    for (const side of [-1.25, 1.25]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.48, 0.26), ruinMat);
      rail.position.set(0, 0.78, side);
      bridge.add(rail);
    }
    group.add(bridge);
  }

  // 4. Yol Kavşağı Gözetleme Kuleleri
  const towers = [
    [-22, -26],
    [52, -34],
    [-4, 78],
  ];
  for (const [tx, tz] of towers) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 4.5, 6), ruinMat);
    tower.position.set(tx, 2.25, tz);
    group.add(tower);
  }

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
    points.push(new THREE.Vector3(x, 0.14, -halfH), new THREE.Vector3(x, 0.14, halfH));
  }
  for (let z = -Math.floor(halfH / step) * step; z <= halfH; z += step) {
    points.push(new THREE.Vector3(-halfW, 0.14, z), new THREE.Vector3(halfW, 0.14, z));
  }

  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.25,
  });
  group.add(new THREE.LineSegments(geo, mat));

  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-halfW, 0.18, 0),
    new THREE.Vector3(halfW, 0.18, 0),
    new THREE.Vector3(0, 0.18, -halfH),
    new THREE.Vector3(0, 0.18, halfH),
  ]);
  const axisMat = new THREE.LineBasicMaterial({
    color: 0xffe08a,
    transparent: true,
    opacity: 0.72,
  });
  group.add(new THREE.LineSegments(axisGeo, axisMat));

  return group;
}

/**
 * Genişletilmiş Aydınlık & Canlı Orta Çağ Haritası (1440×990)
 */
function createBrightFantasyMapTexture(worldW, worldH) {
  const cw = 1440;
  const ch = Math.round(cw * (worldH / worldW));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');

  const toCanvas = (x, z) => ({
    cx: ((x + worldW / 2) / worldW) * cw,
    cy: ((z + worldH / 2) / worldH) * ch,
  });

  // 1. Güneşli yeşil ova tabanı
  const baseGrad = ctx.createRadialGradient(cw * 0.44, ch * 0.56, 60, cw * 0.5, ch * 0.5, cw * 0.65);
  baseGrad.addColorStop(0, '#7c965c');
  baseGrad.addColorStop(0.55, '#68824e');
  baseGrad.addColorStop(1, '#556947');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, cw, ch);

  // 2. Bölgesel biyom renk geçişleri
  // Kuzey karlı/serin yayla (Ayazkale)
  const northGrad = ctx.createRadialGradient(cw * 0.34, ch * 0.14, 20, cw * 0.36, ch * 0.16, cw * 0.28);
  northGrad.addColorStop(0, 'rgba(205, 220, 224, 0.72)');
  northGrad.addColorStop(0.65, 'rgba(138, 158, 152, 0.35)');
  northGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = northGrad;
  ctx.fillRect(0, 0, cw, ch);

  // Kuzeydoğu Altın Bozkır (Kızılhisar & Kül Ovası)
  const steppeGrad = ctx.createRadialGradient(cw * 0.64, ch * 0.28, 30, cw * 0.65, ch * 0.3, cw * 0.28);
  steppeGrad.addColorStop(0, 'rgba(196, 165, 102, 0.72)');
  steppeGrad.addColorStop(0.7, 'rgba(176, 146, 88, 0.32)');
  steppeGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = steppeGrad;
  ctx.fillRect(0, 0, cw, ch);

  // Güney Altın Vadi (Güneşlikent & Başak Köyü)
  const valleyGrad = ctx.createRadialGradient(cw * 0.48, ch * 0.76, 30, cw * 0.48, ch * 0.76, cw * 0.25);
  valleyGrad.addColorStop(0, 'rgba(168, 184, 102, 0.65)');
  valleyGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = valleyGrad;
  ctx.fillRect(0, 0, cw, ch);

  // 3. Doğu & Güneydoğu Turkuaz Denizi (Sisliman, Tuz Burnu, Zümrüt Liman)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cw, ch * 0.22);
  ctx.bezierCurveTo(cw * 0.84, ch * 0.36, cw * 0.81, ch * 0.62, cw * 0.68, ch);
  ctx.lineTo(cw, ch);
  ctx.closePath();
  const seaGrad = ctx.createLinearGradient(cw * 0.72, ch * 0.35, cw, ch);
  seaGrad.addColorStop(0, '#3a82a8');
  seaGrad.addColorStop(1, '#23597a');
  ctx.fillStyle = seaGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(235, 224, 184, 0.7)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();

  // 4. Doğal arazi dokusu lekeleri
  let seed = 4217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 520; i++) {
    const px = rand() * cw;
    const py = rand() * ch;
    const r = 12 + rand() * 48;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(54, 78, 42, 0.14)' : 'rgba(220, 206, 152, 0.12)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Gizemli / Tehlikeli Bölge izleri
  for (const zone of CURSED_ZONES) {
    const { cx, cy } = toCanvas(zone.x, zone.z);
    const rad = (zone.radius / worldW) * cw * 1.15;
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    grad.addColorStop(0, `${zone.color}99`);
    grad.addColorStop(0.68, `${zone.color}38`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Berrak Mavi Nehir
  ctx.save();
  ctx.beginPath();
  const r0 = toCanvas(-18, -110);
  const r1 = toCanvas(-8, -22);
  const r2 = toCanvas(14, 24);
  const r3 = toCanvas(78, 86);
  ctx.moveTo(r0.cx, r0.cy);
  ctx.bezierCurveTo(r1.cx, r1.cy, r2.cx, r2.cy, r3.cx, r3.cy);
  ctx.strokeStyle = 'rgba(52, 122, 162, 0.9)';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(154, 212, 238, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();

  // 7. 11 Yerleşimi Bağlayan Ticaret Yolları Ağı
  const roadPairs = [
    ['ayazkale', 'karakale'],
    ['ayazkale', 'camlik_yurdu'],
    ['camlik_yurdu', 'kizilhisar'],
    ['karakale', 'yitik_koy'],
    ['yitik_koy', 'gunesli_kent'],
    ['yitik_koy', 'camlik_yurdu'],
    ['yitik_koy', 'kul_ovasi'],
    ['kizilhisar', 'kul_ovasi'],
    ['kul_ovasi', 'sisliman'],
    ['sisliman', 'tuz_burnu'],
    ['tuz_burnu', 'zumrut_liman'],
    ['gunesli_kent', 'basak_koyu'],
    ['basak_koyu', 'zumrut_liman'],
    ['basak_koyu', 'kul_ovasi'],
  ];

  const byId = Object.fromEntries(SETTLEMENTS.map((s) => [s.id, s]));
  ctx.save();
  ctx.setLineDash([9, 7]);
  ctx.strokeStyle = 'rgba(235, 214, 162, 0.72)';
  ctx.lineWidth = 3.2;
  for (const [aId, bId] of roadPairs) {
    const a = byId[aId];
    const b = byId[bId];
    if (!a || !b) continue;
    const p1 = toCanvas(a.x, a.z);
    const p2 = toCanvas(b.x, b.z);
    const midX = (p1.cx + p2.cx) * 0.5 + (rand() - 0.5) * 34;
    const midY = (p1.cy + p2.cy) * 0.5 + (rand() - 0.5) * 34;
    ctx.beginPath();
    ctx.moveTo(p1.cx, p1.cy);
    ctx.quadraticCurveTo(midX, midY, p2.cx, p2.cy);
    ctx.stroke();
  }
  ctx.restore();

  drawCompassRose(ctx, 112, ch - 104, 42);

  const texture = new THREE.CanvasTexture(canvas);
  configureTexture(texture);
  return texture;
}

function drawCompassRose(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(248, 232, 188, 0.65)';
  ctx.fillStyle = 'rgba(248, 232, 188, 0.62)';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(6, -7);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('K', 0, -r - 8);
  ctx.restore();
}
