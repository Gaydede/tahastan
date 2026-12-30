/**
 * TAHASTAN — Faz 5 Ana Başlatıcı
 * Krallıklar, 3D Kale Kuşatması, 3D Arena Turnuvaları, Han Yoldaşları & Riskli Kervan Ticareti
 */

import * as THREE from 'three';
import { SETTLEMENTS, WORLD_CONFIG } from '../data/worldData.js?v=5';
import { ENEMY_TEMPLATES } from '../data/enemiesData.js?v=5';
import { FACTIONS } from '../data/factionsData.js?v=5';
import { createInitialState, resetStateToDefault, tickAutoSave } from './core/state.js?v=5';
import { saveGameState } from './core/storage.js?v=5';
import { updateTimeSystem } from './core/timeSystem.js?v=5';
import { updateSurvival } from './core/survival.js?v=5';
import { getSettlementOwner } from './core/diplomacy.js?v=5';
import { sound } from './core/audio.js';
import { createOverworldScene } from './overworld/scene.js?v=5';
import { createTerrain } from './overworld/terrain.js?v=5';
import { createCameraRig } from './overworld/cameraRig.js?v=5';
import { createWorldEntities } from './overworld/settlements.js?v=5';
import { createPlayerPawn } from './overworld/playerPawn.js?v=5';
import { createRoamingEnemies } from './overworld/enemies.js?v=5';
import { createHUD } from './ui/hud.js?v=5';
import { createDevMode } from './ui/devMode.js?v=5';
import { createSettlementModal } from './ui/settlementModal.js?v=5';
import { createPartyModal } from './ui/partyModal.js?v=5';
import { createKingdomModal } from './ui/kingdomModal.js?v=5';
import { createEventModal } from './ui/eventModal.js?v=5';
import { createEncounterModal } from './ui/encounterModal.js?v=5';
import { createBattleUI } from './ui/battleUI.js?v=5';
import { startBattleSession } from './battle/battleEngine.js?v=5';

function bootstrap() {
  const container = document.getElementById('canvas-container');
  const labelsContainer = document.getElementById('world-labels');
  const topHudEl = document.getElementById('top-hud');
  const bottomLeftEl = document.querySelector('.bottom-left-controls');
  const bottomRightEl = document.querySelector('.bottom-right-controls');
  const devPanelEl = document.getElementById('dev-panel');
  const zoneBannerEl = document.getElementById('zone-banner');

  const state = createInitialState();

  const { scene, camera, renderer, updateAtmosphere, resize } = createOverworldScene(container);
  const terrain = createTerrain(scene);

  const pawn = createPlayerPawn(scene, state);
  let chasingBand = null;
  let activeBattle = null;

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

  let cameraRig = null;
  let worldEntities = null;
  let enemies = null;

  const hud = createHUD(state, {
    onCenterParty: () => {
      sound.playTap();
      cameraRig?.focusOn(state.player.x, state.player.z, false);
    },
  });

  function setOverworldUiVisible(visible) {
    topHudEl?.classList.toggle('hidden', !visible);
    bottomLeftEl?.classList.toggle('hidden', !visible);
    bottomRightEl?.classList.toggle('hidden', !visible);
    labelsContainer?.classList.toggle('hidden', !visible);
    if (!visible) {
      devPanelEl?.classList.add('hidden');
      zoneBannerEl?.classList.add('hidden');
    } else if (state.dev.enabled) {
      devPanelEl?.classList.remove('hidden');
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

  const partyModal = createPartyModal(state, {
    showToast: hud.showToast,
    onStateChange: () => hud.update(),
  });

  createKingdomModal(state, {
    showToast: hud.showToast,
    onStateChange: () => {
      worldEntities?.syncOwnerBanners(state);
      hud.update();
    },
  });

  const eventModal = createEventModal(state, {
    onStateChange: () => hud.update(),
  });

  const battleUI = createBattleUI();

  function enterBattleArena3D(band) {
    if (activeBattle || !band) return;

    if (!battleUI.overlay || !battleUI.joystickEl || !battleUI.attackBtn) {
      hud.showToast('Sayfa önbelleği eski görünüyor — lütfen sayfayı yenileyin.', 3600);
      return;
    }

    try {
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
          if (!band.isPractice && band.battleMode !== 'siege' && band.battleMode !== 'tournament') {
            if (summary.type === 'victory') {
              enemies?.defeatBand(band);
            } else {
              enemies?.disengageBand(band, state.player.x, state.player.z);
            }
          }
          worldEntities?.syncOwnerBanners(state);
          saveGameState(state);

          battleUI.hide();
          battleUI.showResultModal(summary, state, {
            onReturnToMap: () => {
              activeBattle?.dispose();
              activeBattle = null;
              state.mode = 'overworld';
              setOverworldUiVisible(true);
              resize();
              hud.update();
            },
            onOpenParty: () => {
              partyModal.open('troops');
            },
          });
        },
      });
    } catch (err) {
      console.error('3D Arena başlatma hatası:', err);
      activeBattle?.dispose();
      activeBattle = null;
      state.mode = 'overworld';
      battleUI.hide();
      setOverworldUiVisible(true);
      hud.showToast(`3D Arena açılamadı: ${err?.message || 'Bilinmeyen hata'}`, 4000);
    }
  }

  function startSiegeBattle(settlement) {
    const ownerId = getSettlementOwner(state, settlement.id);
    const faction = FACTIONS[ownerId];
    const siegeBand = {
      id: `siege_${settlement.id}`,
      battleMode: 'siege',
      targetSettlement: settlement,
      alive: true,
      count: 10,
      template: {
        name: `${settlement.name} Garnizonu`,
        bannerColor: faction?.color || settlement.bannerColor || '#9e2e2e',
        biome: 'siege',
        speed: 9.2,
        powerPerUnit: 10.6,
        goldReward: [200, 280],
        foodReward: [8, 14],
        lootGoods: ['silah', 'ipek', 'demir'],
        xpReward: 65,
      },
    };
    enterBattleArena3D(siegeBand);
  }

  function startTournamentBattle(settlement) {
    const tourneyBand = {
      id: `tourney_${settlement.id}`,
      battleMode: 'tournament',
      targetSettlement: settlement,
      alive: true,
      count: 3,
      template: {
        name: `${settlement.name} Şampiyonları`,
        bannerColor: '#c9972e',
        biome: 'tournament',
        speed: 9.5,
        powerPerUnit: 9.4,
        goldReward: [160, 160],
        foodReward: [0, 0],
        lootGoods: [],
        xpReward: 35,
      },
    };
    enterBattleArena3D(tourneyBand);
  }

  const settlementModal = createSettlementModal(state, {
    showToast: hud.showToast,
    onTimeJump: advanceTimeByHours,
    onStateChange: () => hud.update(),
    onStartSiege: (settlement) => startSiegeBattle(settlement),
    onStartTournament: (settlement) => startTournamentBattle(settlement),
  });

  const encounterModal = createEncounterModal(state, {
    onEnterArena3D: (band) => enterBattleArena3D(band),
    onVictory: (band) => {
      chasingBand = null;
      sound.playVictory();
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

  worldEntities = createWorldEntities(scene, labelsContainer, {
    onSelectSettlement: (settlement) => {
      if (state.mode !== 'overworld' || state.modalOpen) return;
      if (state.dev.enabled) {
        devMode.pickCoordinate(settlement.x, settlement.z);
        return;
      }
      sound.playTap();
      handleSettlementCommand(settlement);
    },
  });
  worldEntities.syncOwnerBanners(state);

  enemies = createRoamingEnemies(scene, labelsContainer, {
    onSelectEnemy: (band) => {
      if (state.mode !== 'overworld' || state.modalOpen || !band.alive) return;
      if (state.dev.enabled) {
        devMode.pickCoordinate(band.x, band.z);
        return;
      }
      sound.playTap();
      chasingBand = band;
      pawn.setDestination(band.x, band.z, null);
      hud.showToast(`⚔ ${band.template.name} takip ediliyor...`, 1700);
    },
    onCollideEnemy: (band) => {
      startEncounter(band);
    },
  });

  const devMode = createDevMode(state, {
    terrain,
    pawn,
    showToast: hud.showToast,
    onResetSave: () => {
      chasingBand = null;
      resetStateToDefault(state);
      pawn.syncPositionFromState();
      enemies.resetAllBands();
      worldEntities.syncOwnerBanners(state);
      cameraRig?.focusOn(state.player.x, state.player.z, false);
    },
    onTestArena: () => {
      const sampleBand = {
        id: 'dev_practice',
        isPractice: true,
        battleMode: 'field',
        alive: true,
        count: 5,
        template: ENEMY_TEMPLATES[0],
      };
      enterBattleArena3D(sampleBand);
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
        sound.playTap();
        chasingBand = hitEnemy;
        pawn.setDestination(hitEnemy.x, hitEnemy.z, null);
        hud.showToast(`⚔ ${hitEnemy.template.name} takip ediliyor...`, 1600);
        return;
      }

      const hitSettlement = worldEntities.findSettlementAt(point.x, point.z);
      if (hitSettlement) {
        sound.playTap();
        handleSettlementCommand(hitSettlement);
        return;
      }

      sound.playTap();
      chasingBand = null;
      pawn.setDestination(point.x, point.z, null);
    },
  });

  cameraRig.focusOn(state.player.x, state.player.z, true);

  if (state.loadedFromSave) {
    hud.showToast(`Kayıt yüklendi — Gün ${state.day}`, 2000);
  } else {
    hud.showToast('Faz 5: Şehir fethet, turnuvaya gir, yoldaş kirala ve riskli kervan sür!', 3600);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveGameState(state);
  });
  window.addEventListener('pagehide', () => saveGameState(state));
  window.addEventListener('resize', () => {
    resize();
    activeBattle?.resize();
  });

  let lastTimestamp = performance.now();
  let elapsed = 0;

  function animate(now) {
    requestAnimationFrame(animate);

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    elapsed += dt;

    if (state.mode === 'battle' && activeBattle) {
      activeBattle.update(dt);
      return;
    }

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
