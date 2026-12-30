/**
 * TAHASTAN - Faz 3: Biyomlara Uygun Kapalı 3D Savaş Arenası
 * Biyomlar: 'forest' (Karanlık Orman), 'steppe' (Sisli Bozkır), 'cursed' (Lanetli Toprak)
 */

import * as THREE from 'three';

export const ARENA_HALF_SIZE = 34;

const BIOME_PRESETS = {
  forest: {
    label: 'Zümrüt Orman',
    fogColor: 0x8fb8d4,
    fogDensity: 0.0065,
    skyColor: 0x7cb0d8,
    ambientSky: 0xd6eeff,
    ambientGround: 0x526b42,
    sunColor: 0xfff3d4,
    groundA: '#547d43',
    groundB: '#476b38',
    propType: 'forest',
  },
  steppe: {
    label: 'Altın Bozkır',
    fogColor: 0xb7c9d6,
    fogDensity: 0.0058,
    skyColor: 0x8ab8dc,
    ambientSky: 0xe2f0fc,
    ambientGround: 0x756442,
    sunColor: 0xfff0cc,
    groundA: '#948350',
    groundB: '#807043',
    propType: 'steppe',
  },
  cursed: {
    label: 'Sisli Geçit',
    fogColor: 0x62807c,
    fogDensity: 0.0095,
    skyColor: 0x527370,
    ambientSky: 0xb8ddd6,
    ambientGround: 0x424f47,
    sunColor: 0xd9f2e6,
    groundA: '#4d6155',
    groundB: '#3f5247',
    propType: 'cursed',
  },
  siege: {
    label: 'Kale Kuşatması',
    fogColor: 0xaab9c7,
    fogDensity: 0.0052,
    skyColor: 0x7ba7ce,
    ambientSky: 0xdceeff,
    ambientGround: 0x5f5c55,
    sunColor: 0xfff0cf,
    groundA: '#6c6a64',
    groundB: '#5c5a54',
    propType: 'siege',
  },
  tournament: {
    label: 'Arena Turnuvası',
    fogColor: 0xc2d5e3,
    fogDensity: 0.0042,
    skyColor: 0x82b6df,
    ambientSky: 0xeaf6ff,
    ambientGround: 0x917c52,
    sunColor: 0xfff6db,
    groundA: '#c4a970',
    groundB: '#b59960',
    propType: 'tournament',
  },
};

export function getBiomeLabel(biomeId) {
  return (BIOME_PRESETS[biomeId] || BIOME_PRESETS.forest).label;
}

export function createBattleArena(scene, biomeId = 'forest') {
  const preset = BIOME_PRESETS[biomeId] || BIOME_PRESETS.forest;
  const obstacles = []; // { x, z, r } basit çarpışma engelleri

  scene.background = new THREE.Color(preset.skyColor);
  scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);

  // Aydınlık, net ve ferah gündüz savaş ışıklandırması
  const hemi = new THREE.HemisphereLight(preset.ambientSky, preset.ambientGround, 1.55);
  scene.add(hemi);

  const dir = new THREE.DirectionalLight(preset.sunColor, 2.05);
  dir.position.set(28, 48, 22);
  scene.add(dir);

  // Prosedürel bloksu/dokulu arena zemini
  const groundTex = createArenaGroundTexture(preset.groundA, preset.groundB);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.94,
    metalness: 0.04,
  });
  const groundSize = ARENA_HALF_SIZE * 2 + 24;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundSize, groundSize), groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Kapalı arena sınır çitleri / kayalık duvarlar
  buildArenaPerimeter(scene, preset.propType);

  // Biyom dekorları ve taktik örtü (savaş merkezini kapatmadan kenarlara yakın)
  const decorLights = buildBiomeProps(scene, preset.propType, obstacles);

  return {
    preset,
    obstacles,
    update(elapsed) {
      for (let i = 0; i < decorLights.length; i++) {
        decorLights[i].intensity = 10 + Math.sin(elapsed * 7 + i * 1.9) * 2.4;
      }
    },
    dispose() {
      groundTex.dispose();
    },
  };
}

function createArenaGroundTexture(colorA, colorB) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, size, size);

  // Minecraft sadeliğinde hafif bloksu/toprak doku karoları
  const tile = 16;
  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y += tile) {
    for (let x = 0; x < size; x += tile) {
      const n = rand();
      ctx.fillStyle = n > 0.55 ? colorB : n > 0.25 ? colorA : 'rgba(255,245,220,0.04)';
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, tile, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function buildArenaPerimeter(scene, propType) {
  const half = ARENA_HALF_SIZE + 1.4;
  const postMat = new THREE.MeshStandardMaterial({
    color: propType === 'cursed' ? 0x222629 : 0x453528,
    roughness: 0.92,
    flatShading: true,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: propType === 'cursed' ? 0x2e3633 : 0x382a1e,
    roughness: 0.95,
    flatShading: true,
  });

  const postGeo = new THREE.BoxGeometry(1.1, 3.2, 1.1);
  const railGeoH = new THREE.BoxGeometry(half * 2, 0.45, 0.45);
  const railGeoV = new THREE.BoxGeometry(0.45, 0.45, half * 2);

  // Yatay ve dikey korkuluklar
  for (const s of [-1, 1]) {
    const rTopZ = new THREE.Mesh(railGeoH, railMat);
    rTopZ.position.set(0, 1.8, s * half);
    scene.add(rTopZ);

    const rLowZ = new THREE.Mesh(railGeoH, railMat);
    rLowZ.position.set(0, 0.9, s * half);
    scene.add(rLowZ);

    const rTopX = new THREE.Mesh(railGeoV, railMat);
    rTopX.position.set(s * half, 1.8, 0);
    scene.add(rTopX);

    const rLowX = new THREE.Mesh(railGeoV, railMat);
    rLowX.position.set(s * half, 0.9, 0);
    scene.add(rLowX);
  }

  // Kazık / sütun dizilimi
  const step = 6.5;
  for (let p = -half; p <= half; p += step) {
    for (const s of [-1, 1]) {
      const p1 = new THREE.Mesh(postGeo, postMat);
      p1.position.set(p, 1.5, s * half);
      scene.add(p1);

      const p2 = new THREE.Mesh(postGeo, postMat);
      p2.position.set(s * half, 1.5, p);
      scene.add(p2);
    }
  }
}

function buildBiomeProps(scene, propType, obstacles) {
  const lights = [];

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7c818a, roughness: 0.9, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x735238, roughness: 0.94, flatShading: true });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3f, roughness: 0.9, flatShading: true });
  const obeliskMat = new THREE.MeshStandardMaterial({ color: 0x3c474d, roughness: 0.85, flatShading: true });
  const flameMat = new THREE.MeshBasicMaterial({
    color: propType === 'cursed' ? 0x6ef0ad : 0xffaa44,
  });

  // 4 köşede atmosferik meşale/mangal (2 aktif nokta ışık + 4 parlayan kor)
  const braziers = [
    [-16, -16, true],
    [16, 16, true],
    [-16, 16, false],
    [16, -16, false],
  ];
  for (const [bx, bz, hasLight] of braziers) {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 1.1), rockMat);
    stand.position.set(bx, 0.75, bz);
    scene.add(stand);

    const fire = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.7, 0.65), flameMat);
    fire.position.set(bx, 1.85, bz);
    scene.add(fire);

    if (hasLight) {
      const l = new THREE.PointLight(propType === 'cursed' ? 0x56d994 : 0xff9438, 11, 24, 1.6);
      l.position.set(bx, 2.8, bz);
      scene.add(l);
      lights.push(l);
    }
    obstacles.push({ x: bx, z: bz, r: 1.0 });
  }

  if (propType === 'siege') {
    // 3D Kale Kuşatması: Taş sur duvarı + yarılmış kapı geçidi + 2 burç kulesi!
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x85827a, roughness: 0.88, flatShading: true });
    const battlementMat = new THREE.MeshStandardMaterial({ color: 0x6b6861, roughness: 0.9, flatShading: true });

    // Sol ve sağ sur duvarları (ortada 9 birimlik gedik/kapı açıklığı)
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(24, 5.5, 2.4), wallMat);
      wall.position.set(side * 16.5, 2.75, -5);
      scene.add(wall);

      // Siper dişleri
      for (let bx = -10; bx <= 10; bx += 4) {
        const crenel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 2.6), battlementMat);
        crenel.position.set(side * 16.5 + bx, 6.0, -5);
        scene.add(crenel);
      }

      // Kapı yanı köşe burcu
      const tower = new THREE.Mesh(new THREE.BoxGeometry(4.2, 8.2, 4.2), wallMat);
      tower.position.set(side * 6.4, 4.1, -5);
      scene.add(tower);

      obstacles.push({ x: side * 6.4, z: -5, r: 2.3 });
      obstacles.push({ x: side * 13, z: -5, r: 2.4 });
      obstacles.push({ x: side * 20, z: -5, r: 2.4 });
    }

    // Yıkılmış kapı üst kemeri
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.6, 2.8), battlementMat);
    lintel.position.set(0, 6.2, -5);
    scene.add(lintel);

    return lights;
  }

  if (propType === 'tournament') {
    // 3D Arena Turnuvası: 6 köşeli renkli sancak sütunları (açık gladyatör alanı)
    const bannerColors = [0xc9972e, 0x9e2e2e, 0x2d6a8f, 0x3e7a78, 0xc4782b, 0x2c7d63];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const px = Math.cos(a) * 20;
      const pz = Math.sin(a) * 20;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 5.2, 1.3), rockMat);
      pillar.position.set(px, 2.6, pz);
      scene.add(pillar);

      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 2.8, 1.4),
        new THREE.MeshStandardMaterial({ color: bannerColors[i], roughness: 0.7 })
      );
      banner.position.set(px, 3.8, pz);
      banner.rotation.y = -a;
      scene.add(banner);
      obstacles.push({ x: px, z: pz, r: 1.0 });
    }
    return lights;
  }

  // Arenanın yan bölgelerinde bloksu ağaçlar / kayalar / dikilitaşlar
  const spots = [
    [-22, -6], [-24, 9], [23, -8], [21, 11],
    [-11, -24], [12, -23], [-12, 24], [10, 23],
    [-8, 5], [9, -6],
  ];

  for (let i = 0; i < spots.length; i++) {
    const [x, z] = spots[i];
    if (propType === 'forest') {
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.6, 0.9), trunkMat);
      trunk.position.set(x, 1.8, z);
      scene.add(trunk);

      const crown1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 3.2), leafMat);
      crown1.position.set(x, 4.3, z);
      scene.add(crown1);

      const crown2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 2.0), leafMat);
      crown2.position.set(x, 6.1, z);
      scene.add(crown2);

      obstacles.push({ x, z, r: 0.95 });
    } else if (propType === 'cursed') {
      const h = 4.5 + (i % 3) * 1.4;
      const mono = new THREE.Mesh(new THREE.BoxGeometry(1.5, h, 1.5), obeliskMat);
      mono.position.set(x, h / 2, z);
      mono.rotation.y = i * 0.4;
      scene.add(mono);

      const rune = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 1.6), flameMat);
      rune.position.set(x, h * 0.72, z);
      rune.rotation.y = i * 0.4;
      scene.add(rune);

      obstacles.push({ x, z, r: 1.15 });
    } else {
      const w = 2.0 + (i % 2) * 0.9;
      const h = 1.6 + (i % 3) * 0.75;
      const rock = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.85), rockMat);
      rock.position.set(x, h / 2, z);
      rock.rotation.y = i * 0.55;
      scene.add(rock);

      obstacles.push({ x, z, r: w * 0.55 });
    }
  }

  return lights;
}
