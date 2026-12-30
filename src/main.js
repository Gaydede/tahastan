/**
 * TAHASTAN — Ana Uygulama Başlatıcı (Faz 1 + Faz 2 + Faz 3: 3D Savaş Arenası)
 */

import * as THREE from 'three';
import { SETTLEMENTS, WORLD_CONFIG } from '../data/worldData.js';
import { createInitialState, resetStateToDefault, tickAutoSave } from './core/state.js';
import { saveGameState } from './core/storage.js';
import { updateTimeSystem } from './core/timeSystem.js';
import { updateSurvival } from './core/survival.js';
import { createOverworldScene } from './overworld/scene.js';
import { createTerrain } from './overworld/terrain.js';
import { createCameraRig } from './overworld/cameraRig.js';
import { createWorldEntities } from './overworld/settlements.js';
import { createPlayerPawn } from './overworld/playerPawn.js';
import { createRoamingEnemies } from './overworld/enemies.js';
import { createHUD } from './ui/hud.js';
import { createDevMode } from './ui/devMode.js';
import { createSettlementModal } from './ui/settlementModal.js';
import { createPartyModal } from './ui/partyModal.js';
import { createEventModal } from './ui/eventModal.js';
import { createEncounterModal } from './ui/encounterModal.js';
import { createBattleUI } from './ui/battleUI.js';
import { startBattleSession } from './battle/battleEngine.js';

function bootstrap() {
  const container = document.getElementById('canvas-container');
  const labelsContainer = document.getElementById('world-labels');
  const topHudEl = document.getElementById('top-hud');
  const bottomLeftEl = document.querySelector('.bottom-left-controls');
  const bottomRightEl = document.querySelector('.bottom-right-controls');
  const devPanelEl = document.getElementById('dev-panel');
  const zoneBannerEl = document.getElementById('zone-banner');

  // 1. Merkezi Oyun Durumu (localStorage v2)
  const state = createInitialState();

  // 2. 3D Sahne & Harita Zemini
  const { scene, camera, renderer, updateAtmosphere, resize } = createOverworldScene(container);
  const terrain = createTerrain(scene);

  // 3. Oyuncu Piyonu & Aktif Savaş Oturumu
  const pawn = createPlayerPawn(scene, state);
  let chasingBand = null;
  let activeBattle = null;

  // 4. Raycaster
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  function raycastGround(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(terrain.groundMesh, false);
    return hits.length > 0 ? hits[0].point : null;
  }

  // 5. Arayüz (HUD) ve Modallar
  let cameraRig = null;
  const hud = createHUD(state, {
    onCenterParty: () => {
      cameraRig?.focusOn(state.player.x, state.player.z, false);
    },
  });

  function setOverworldUiVisible(visible) {
    topHudEl.classList.toggle('hidden', !visible);
    bottomLeftEl.classList.toggle('hidden', !visible);
    bottomRightEl.classList.toggle('hidden', !visible);
    labelsContainer.classList.toggle('hidden', !visible);
    if (!visible) {
      devPanelEl.classList.add('hidden');
      zoneBannerEl.classList.add('hidden');
    } else if (state.dev.enabled) {
      devPanelEl.classList.remove('hidden');
    }
  }

  function advanceTimeByHours(hours) {
    state.hour += hours;
    while (state.hour >= 24) {
      state.hour -= 24;
      state.day += 1;
    }
    updateSurvival(state, hours, {
      onNotify: (msg) => hud.showToast(msg, 2800),
      onTriggerEvent: null,
    });
  }

  const settlementModal = createSettlementModal(state, {
    showToast: hud.showToast,
    onTimeJump: advanceTimeByHours,
    onStateChange: () => hud.update(),
  });

  const partyModal = createPartyModal(state, {
    showToast: hud.showToast,
    onStateChange: () => hud.update(),
  });

  const eventModal = createEventModal(state, {
    onStateChange: () => hud.update(),
  });

  const battleUI = createBattleUI();
  let enemies = null;

  function enterBattleArena3D(band) {
    if (activeBattle || !band?.alive) return;

    chasingBand = null;
    pawn.stopMovement();
    state.mode = 'battle';
    state.modalOpen = false;
    state.time.isWaitingToggle = false;
    state.time.isWaitingHold = false;

    setOverworldUiVisible(false);
    battleUI.show();

    activeBattle = startBattleSession({
      renderer,
      container,
      state,
      enemyBand: band,
      ui: battleUI,
      onComplete: (summary) => {
        if (summary.type === 'victory') {
          enemies?.defeatBand(band);
        } else {
          enemies?.disengageBand(band, state.player.x, state.player.z);
        }
        saveGameState(state);

        // Savaş oturumunu kapat, sonuç/ganimet penceresini aç
        battleUI.hide();
        battleUI.showResultModal(summary, state, {
          onReturnToMap: () => {
            activeBattle?.dispose();
            activeBattle = null;
            state.mode = 'overworld';
            setOverworldUiVisible(true);
            hud.update();
          },
          onOpenParty: () => {
            partyModal.open('troops');
          },
        });
      },
    });
  }

  const encounterModal = createEncounterModal(state, {
    onEnterArena3D: (band) => enterBattleArena3D(band),
    onVictory: (band) => {
      chasingBand = null;
      enemies?.defeatBand(band);
    },
    onDisengage: (band) => {
      chasingBand = null;
      enemies?.disengageBand(band, state.player.x, state.player.z);
    },
    onStateChange: () => hud.update(),
  });

  function startEncounter(band) {
    if (state.mode !== 'overworld' || state.modalOpen || !band.alive) return;
    chasingBand = null;
    pawn.stopMovement();
    encounterModal.open(band);
  }

  // 6. Yerleşimler & Lanetli Bölgeler
  const worldEntities = createWorldEntities(scene, labelsContainer, {
    onSelectSettlement: (settlement) => {
      if (state.mode !== 'overworld' || state.modalOpen) return;
      if (state.dev.enabled) {
        devMode.pickCoordinate(settlement.x, settlement.z);
        return;
      }
      handleSettlementCommand(settlement);
    },
  });

  // 7. Haritada Gezen Düşman Grupları
  enemies = createRoamingEnemies(scene, labelsContainer, {
    onSelectEnemy: (band) => {
      if (state.mode !== 'overworld' || state.modalOpen || !band.alive) return;
      if (state.dev.enabled) {
        devMode.pickCoordinate(band.x, band.z);
        return;
      }
      chasingBand = band;
      pawn.setDestination(band.x, band.z, null);
      hud.showToast(`⚔ ${band.template.name} takip ediliyor...`, 1700);
    },
    onCollideEnemy: (band) => {
      startEncounter(band);
    },
  });

  // 8. Mobil Geliştirici Modu
  const devMode = createDevMode(state, {
    terrain,
    pawn,
    showToast: hud.showToast,
    onResetSave: () => {
      chasingBand = null;
      resetStateToDefault(state);
      pawn.syncPositionFromState();
      enemies.resetAllBands();
      cameraRig?.focusOn(state.player.x, state.player.z, false);
    },
  });

  function handleSettlementCommand(settlement) {
    chasingBand = null;
    const dist = Math.hypot(settlement.x - state.player.x, settlement.z - state.player.z);
    if (dist <= WORLD_CONFIG.gameplay.settlementInteractRadius) {
      pawn.stopMovement();
      settlementModal.open(settlement, 'recruit');
    } else {
      pawn.setDestination(settlement.x, settlement.z, settlement.id);
      hud.showToast(`${settlement.name} yönüne ilerleniyor...`, 1500);
    }
  }

  // 9. Dokunmatik Kamera (Sadece Overworld'de aktif)
  cameraRig = createCameraRig(camera, renderer.domElement, {
    onTap: (clientX, clientY) => {
      if (state.mode !== 'overworld' || state.modalOpen) return;
      const point = raycastGround(clientX, clientY);
      if (!point) return;

      if (state.dev.enabled) {
        devMode.pickCoordinate(point.x, point.z);
        return;
      }

      const hitEnemy = enemies.findEnemyAt(point.x, point.z);
      if (hitEnemy) {
        chasingBand = hitEnemy;
        pawn.setDestination(hitEnemy.x, hitEnemy.z, null);
        hud.showToast(`⚔ ${hitEnemy.template.name} takip ediliyor...`, 1600);
        return;
      }

      const hitSettlement = worldEntities.findSettlementAt(point.x, point.z);
      if (hitSettlement) {
        handleSettlementCommand(hitSettlement);
        return;
      }

      chasingBand = null;
      pawn.setDestination(point.x, point.z, null);
    },
  });

  cameraRig.focusOn(state.player.x, state.player.z, true);

  if (state.loadedFromSave) {
    hud.showToast(`Kayıt yüklendi — Gün ${state.day}`, 2000);
  } else {
    hud.showToast('Tahastan’a hoş geldin! Bir haydut grubuna dokunup 3D Savaşa girebilirsin.', 3400);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveGameState(state);
  });
  window.addEventListener('pagehide', () => saveGameState(state));
  window.addEventListener('resize', () => {
    resize();
    activeBattle?.resize();
  });

  // 10. Ana Oyun Döngüsü (Overworld <-> 3D Savaş Arenası)
  let lastTimestamp = performance.now();
  let elapsed = 0;

  function animate(now) {
    requestAnimationFrame(animate);

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    elapsed += dt;

    // 3D Savaş Arenası modu
    if (state.mode === 'battle' && activeBattle) {
      activeBattle.update(dt);
      return;
    }

    // Strateji Haritası (Overworld) modu
    let hoursDelta = 0;
    if (!state.modalOpen) {
      if (chasingBand && chasingBand.alive) {
        pawn.setDestination(chasingBand.x, chasingBand.z, null);
      } else if (chasingBand && !chasingBand.alive) {
        chasingBand = null;
      }

      pawn.update(dt, elapsed, {
        onArriveSettlement: (settlementId) => {
          const s = SETTLEMENTS.find((item) => item.id === settlementId);
          if (s) {
            saveGameState(state);
            settlementModal.open(s, 'recruit');
          }
        },
      });

      state.player.inCursedZone = worldEntities.getCursedZoneAt(state.player.x, state.player.z);

      hoursDelta = updateTimeSystem(state, dt);

      updateSurvival(state, hoursDelta, {
        onNotify: (msg) => hud.showToast(msg, 2800),
        onTriggerEvent: (eventData) => {
          chasingBand = null;
          pawn.stopMovement();
          eventModal.open(eventData);
        },
      });
    } else {
      state.time.isFlowing = false;
      state.time.speedLabel = 'DURAKLATILDI';
    }

    updateAtmosphere(state.hour, elapsed);
    cameraRig.update(dt);

    const viewW = container.clientWidth || window.innerWidth;
    const viewH = container.clientHeight || window.innerHeight;
    worldEntities.update(elapsed, camera, viewW, viewH);
    enemies.update(dt, elapsed, hoursDelta, state, camera, viewW, viewH);

    hud.update();
    tickAutoSave(state, dt);

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}

bootstrap();
