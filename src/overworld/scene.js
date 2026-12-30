/**
 * TAHASTAN - Faz 4: Aydınlık, Ferah 3D Sahne & Gün/Gece Atmosferi
 */

import * as THREE from 'three';
import { WORLD_CONFIG } from '../../data/worldData.js?v=5';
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

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 560);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  container.appendChild(renderer.domElement);

  // Ferah gökyüzü + güneş ışığı (mobil yüksek performanslı)
  const hemiLight = new THREE.HemisphereLight(
    atmosphere.ambientColor,
    atmosphere.ambientGroundColor || 0x5c6e49,
    1.45
  );
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(atmosphere.sunlightColor, 2.05);
  dirLight.position.set(60, 95, 45);
  scene.add(dirLight);

  // Havada süzülen hafif altın güneş tozları
  const sunMotes = createSunlitMotes(scene);

  const dayColor = new THREE.Color(atmosphere.sunlightColor);
  const nightColor = new THREE.Color(atmosphere.moonlightColor);
  const tempSky = new THREE.Color();

  function updateAtmosphere(hourFloat, elapsed) {
    // Aydınlık aura için taban parlaklığı yüksek tut (gece bile net ve okunaklı)
    const rawDay = getDaylightFactor(hourFloat);
    const daylight = 0.35 + rawDay * 0.65;

    tempSky.copy(skyNight).lerp(skyDay, daylight);
    scene.background.copy(tempSky);
    scene.fog.color.copy(tempSky).lerp(fogBase, 0.3);

    scene.fog.density = atmosphere.fogDensity * (1.12 - rawDay * 0.2);

    hemiLight.intensity = 1.05 + rawDay * 0.65;
    dirLight.intensity = 1.25 + rawDay * 1.15;
    dirLight.color.copy(nightColor).lerp(dayColor, daylight);

    const angle = ((hourFloat - 6) / 24) * Math.PI * 2;
    dirLight.position.set(
      Math.cos(angle) * 85,
      62 + Math.sin(angle) * 28,
      Math.sin(angle) * 60 + 25
    );

    sunMotes.update(elapsed);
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

function createSunlitMotes(scene) {
  const count = 64;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);

  const halfW = WORLD_CONFIG.width * 0.5;
  const halfH = WORLD_CONFIG.height * 0.5;

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * halfW * 2;
    positions[i * 3 + 1] = 3 + Math.random() * 24;
    positions[i * 3 + 2] = (Math.random() - 0.5) * halfH * 2;
    speeds[i] = 0.2 + Math.random() * 0.45;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    color: 0xfff0c2,
    size: 0.65,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  return {
    update(elapsed) {
      const posAttr = geometry.attributes.position;
      for (let i = 0; i < count; i++) {
        let y = posAttr.getY(i) + speeds[i] * 0.012;
        let x = posAttr.getX(i) + Math.sin(elapsed * 0.35 + i) * 0.015;
        if (y > 28) y = 2.0;
        posAttr.setXY(i, x, y);
      }
      posAttr.needsUpdate = true;
    },
  };
}
