/**
 * TAHASTAN - 3D Sahne, Karanlık Fantezi Işıklandırma ve Mobil Performans
 */

import * as THREE from 'three';
import { WORLD_CONFIG } from '../../data/worldData.js';
import { getDaylightFactor } from '../core/timeSystem.js';

export function createOverworldScene(container) {
  const { atmosphere } = WORLD_CONFIG;

  const scene = new THREE.Scene();
  const skyDay = new THREE.Color(atmosphere.skyDayColor);
  const skyNight = new THREE.Color(atmosphere.skyNightColor);
  const fogBase = new THREE.Color(atmosphere.fogColor);

  scene.background = fogBase.clone();
  scene.fog = new THREE.FogExp2(atmosphere.fogColor, atmosphere.fogDensity);

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 420);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  // Mobil GPU koruması: devicePixelRatio üst sınırı 1.5
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  container.appendChild(renderer.domElement);

  // Temel atmosferik ışıklar (hafif ve yüksek performanslı)
  const hemiLight = new THREE.HemisphereLight(atmosphere.ambientColor, 0x2a2520, 1.35);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(atmosphere.sunlightColor, 1.75);
  dirLight.position.set(45, 78, 35);
  scene.add(dirLight);

  // Havada yavaşça süzülen karanlık fantezi kül/kor parçacıkları (çok hafif)
  const ashParticles = createAtmosphericAsh(scene);

  const dayColor = new THREE.Color(atmosphere.sunlightColor);
  const nightColor = new THREE.Color(atmosphere.moonlightColor);
  const tempSky = new THREE.Color();

  function updateAtmosphere(hourFloat, elapsed) {
    const daylight = getDaylightFactor(hourFloat);

    // Gökyüzü ve sis tonunu günün saatine göre yumuşakça harmanla
    tempSky.copy(skyNight).lerp(skyDay, daylight * 0.78);
    scene.background.copy(tempSky);
    scene.fog.color.copy(tempSky);

    // Gece sis hafifçe yoğunlaşır
    scene.fog.density = atmosphere.fogDensity * (1.16 - daylight * 0.22);

    // Işık yoğunluğu ve rengi (Gündüz soluk kehribar, Gece soğuk ay ışığı)
    hemiLight.intensity = 0.82 + daylight * 0.92;
    dirLight.intensity = 0.92 + daylight * 1.35;
    dirLight.color.copy(nightColor).lerp(dayColor, daylight);

    // Güneş / Ay açısını hafifçe kaydır
    const angle = ((hourFloat - 6) / 24) * Math.PI * 2;
    dirLight.position.set(
      Math.cos(angle) * 65,
      48 + Math.sin(angle) * 24,
      Math.sin(angle) * 45 + 20
    );

    // Kül parçacıklarını yavaşça sürükle
    ashParticles.update(elapsed);
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
  }

  return {
    scene,
    camera,
    renderer,
    updateAtmosphere,
    resize,
  };
}

function createAtmosphericAsh(scene) {
  const count = 72;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);

  const halfW = WORLD_CONFIG.width * 0.55;
  const halfH = WORLD_CONFIG.height * 0.55;

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * halfW * 2;
    positions[i * 3 + 1] = 2 + Math.random() * 24;
    positions[i * 3 + 2] = (Math.random() - 0.5) * halfH * 2;
    speeds[i] = 0.25 + Math.random() * 0.55;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    color: 0xd9a86c,
    size: 0.55,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  return {
    update(elapsed) {
      const posAttr = geometry.attributes.position;
      for (let i = 0; i < count; i++) {
        let y = posAttr.getY(i) + speeds[i] * 0.015;
        let x = posAttr.getX(i) + Math.sin(elapsed * 0.4 + i) * 0.012;
        if (y > 26) y = 1.5;
        posAttr.setXY(i, x, y);
      }
      posAttr.needsUpdate = true;
    },
  };
}
