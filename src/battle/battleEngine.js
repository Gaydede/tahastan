/**
 * TAHASTAN - Faz 5: 3D Savaş Arenası Motoru (Meydan, Kale Kuşatması, Turnuva & Yoldaşlar)
 */

import * as THREE from 'three';
import { TROOPS } from '../../data/troopsData.js?v=5';
import { GOODS } from '../../data/goodsData.js?v=5';
import { COMPANIONS } from '../../data/companionsData.js?v=5';
import {
  addGoodToInventory,
  grantPartyXp,
  hasCompanion,
  stealCargoFraction,
} from '../core/state.js';
import {
  conquerSettlementForPlayer,
  changeRelation,
  getSettlementOwner,
} from '../core/diplomacy.js';
import { createBattleArena, getBiomeLabel } from './arena.js';
import { createSoldierMesh, createFirstPersonViewModel } from './unitMesh.js';
import { createBattleControls } from './touchControls.js';
import { resolveArenaCollisions, updateUnitAI } from './battleAI.js';
import { sound } from '../core/audio.js';

export function startBattleSession({
  renderer,
  container,
  state,
  enemyBand,
  ui,
  onComplete,
}) {
  const battleMode = enemyBand.battleMode || 'field'; // 'field' | 'siege' | 'tournament'
  const biomeId =
    battleMode === 'siege'
      ? 'siege'
      : battleMode === 'tournament'
        ? 'tournament'
        : enemyBand.template.biome || 'forest';

  const scene = new THREE.Scene();
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const camera = new THREE.PerspectiveCamera(62, width / height, 0.12, 175);
  scene.add(camera);

  const arena = createBattleArena(scene, biomeId);
  const fpViewModel = createFirstPersonViewModel();
  camera.add(fpViewModel.group);

  const sparks = createSparkPool(scene);
  const units = [];
  const allyReserveQueue = [];
  const enemyReserveCount = { remaining: 0 };

  const boranDamageMult = battleMode !== 'tournament' && hasCompanion(state, 'boran') ? 1.15 : 1.0;

  // 1. Oyuncu Kaptanı
  const captainMesh = createSoldierMesh({ team: 'ally', isPlayer: true, tier: 3 });
  scene.add(captainMesh.root);

  const player = {
    id: 'captain',
    team: 'ally',
    isPlayer: true,
    troopId: null,
    isCompanion: false,
    name: 'Kaptan',
    x: 0,
    z: battleMode === 'tournament' ? 11 : 14,
    hp: battleMode === 'tournament' ? state.maxCaptainHp : Math.max(25, Math.round(state.captainHp)),
    maxHp: state.maxCaptainHp,
    damage: Math.round(28 * boranDamageMult),
    armor: 10,
    tier: 3,
    speed: 6.6,
    sprintSpeed: 9.8,
    facingYaw: Math.PI,
    attackCooldown: 0,
    attackCooldownMax: 0.48,
    swingTimer: 0,
    swingDuration: 0.28,
    blocking: false,
    hitFlash: 0,
    kbX: 0,
    kbZ: 0,
    currentSpeed: 0,
    dead: false,
    deathProgress: 0,
    mesh: captainMesh,
  };
  units.push(player);

  // 2. Müttefik Askerler & Yoldaşlar
  let initialAllyCount = 0;
  let alliesSpawned = 0;

  if (battleMode === 'tournament') {
    // Turnuvada senin yanında 1 arena partneri savaşır (2v3 heyecanlı gladyatör maçı!)
    const partnerMesh = createSoldierMesh({ team: 'ally', isPlayer: false, tier: 2 });
    scene.add(partnerMesh.root);
    units.push({
      id: 'tourney_partner',
      team: 'ally',
      isPlayer: false,
      troopId: null,
      isCompanion: true,
      name: 'Arena Ortağın',
      x: -3.2,
      z: 12.5,
      holdX: -3.2,
      holdZ: 8,
      formOffsetX: -2.4,
      formOffsetZ: 2.2,
      hp: 70,
      maxHp: 70,
      damage: 14,
      armor: 6,
      tier: 2,
      speed: 5.8,
      facingYaw: Math.PI,
      attackCooldown: 0.35,
      swingTimer: 0,
      swingDuration: 0.34,
      blocking: false,
      hitFlash: 0,
      kbX: 0,
      kbZ: 0,
      currentSpeed: 0,
      dead: false,
      deathProgress: 0,
      mesh: partnerMesh,
    });
  } else {
    // Önce kiralanmış Han Yoldaşlarını (ölmez kahramanlar!) sahaya al
    (state.companions || []).forEach((cId, idx) => {
      const comp = COMPANIONS.find((c) => c.id === cId);
      if (!comp) return;
      const mesh = createSoldierMesh({
        team: 'ally',
        isPlayer: false,
        bannerHex: comp.bannerColor,
        tier: 3,
      });
      scene.add(mesh.root);
      const offsetX = (idx - 1) * 2.8;
      units.push({
        id: `comp_${comp.id}`,
        team: 'ally',
        isPlayer: false,
        troopId: null,
        isCompanion: true,
        name: comp.name,
        x: offsetX,
        z: 15.8,
        holdX: offsetX,
        holdZ: 12,
        formOffsetX: offsetX,
        formOffsetZ: 2.4,
        hp: comp.hp,
        maxHp: comp.hp,
        damage: Math.round(comp.damage * boranDamageMult),
        armor: comp.armor,
        tier: 3,
        speed: 6.2,
        facingYaw: Math.PI,
        attackCooldown: 0.25,
        swingTimer: 0,
        swingDuration: 0.32,
        blocking: false,
        hitFlash: 0,
        kbX: 0,
        kbZ: 0,
        currentSpeed: 0,
        dead: false,
        deathProgress: 0,
        mesh,
      });
    });

    // Normal birlik askerleri
    const MAX_ACTIVE_ALLIES = 10;
    const allAllySpecs = [];
    for (const stack of state.troops) {
      const def = TROOPS[stack.id];
      if (!def) continue;
      for (let i = 0; i < stack.count; i++) {
        allAllySpecs.push({ troopId: stack.id, def });
      }
    }
    initialAllyCount = allAllySpecs.length;

    allAllySpecs.forEach((spec, idx) => {
      if (idx < MAX_ACTIVE_ALLIES) {
        spawnAllyUnit(spec, idx);
      } else {
        allyReserveQueue.push(spec);
      }
    });
  }

  function spawnAllyUnit(spec, slotIndex) {
    const def = spec.def;
    const mesh = createSoldierMesh({ team: 'ally', isPlayer: false, tier: def.tier });
    scene.add(mesh.root);

    const row = Math.floor(slotIndex / 5);
    const col = (slotIndex % 5) - 2;
    const x = col * 2.8 + (Math.random() - 0.5) * 0.4;
    const z = 18.2 + row * 2.6;

    units.push({
      id: `ally_${alliesSpawned++}`,
      team: 'ally',
      isPlayer: false,
      troopId: spec.troopId,
      isCompanion: false,
      name: def.name,
      x,
      z,
      holdX: x,
      holdZ: z - 4,
      formOffsetX: col * 2.2,
      formOffsetZ: 3.0 + row * 2.1,
      hp: def.hp,
      maxHp: def.hp,
      damage: Math.round(def.damage * boranDamageMult),
      armor: def.armor,
      tier: def.tier,
      speed: 5.5 + def.tier * 0.3,
      facingYaw: Math.PI,
      attackCooldown: 0.3 + Math.random() * 0.4,
      swingTimer: 0,
      swingDuration: 0.34,
      blocking: false,
      hitFlash: 0,
      kbX: 0,
      kbZ: 0,
      currentSpeed: 0,
      dead: false,
      deathProgress: 0,
      mesh,
    });
  }

  // 3. Düşman Askerleri
  const MAX_ACTIVE_ENEMIES = 12;
  const totalEnemyCount = Math.max(2, enemyBand.count);
  const activeEnemyStart = Math.min(MAX_ACTIVE_ENEMIES, totalEnemyCount);
  enemyReserveCount.remaining = Math.max(0, totalEnemyCount - activeEnemyStart);
  let enemiesSpawned = 0;

  for (let i = 0; i < activeEnemyStart; i++) {
    spawnEnemyUnit(i);
  }

  function spawnEnemyUnit(slotIndex) {
    const t = enemyBand.template;
    const tier = t.powerPerUnit >= 13 ? 3 : t.powerPerUnit >= 10.5 ? 2 : 1;
    const mesh = createSoldierMesh({
      team: 'enemy',
      isPlayer: false,
      bannerHex: t.bannerColor,
      tier,
    });
    scene.add(mesh.root);

    const row = Math.floor(slotIndex / 6);
    const col = (slotIndex % 6) - 2.5;
    const x = col * 3.0 + (Math.random() - 0.5) * 0.6;
    const z = battleMode === 'siege' ? -12 - row * 3.0 : battleMode === 'tournament' ? -11 - row * 2.4 : -16 - row * 2.8;

    units.push({
      id: `enemy_${enemiesSpawned++}`,
      team: 'enemy',
      isPlayer: false,
      troopId: null,
      isCompanion: false,
      name: t.name,
      x,
      z,
      hp: Math.round(18 + t.powerPerUnit * 2.4),
      maxHp: Math.round(18 + t.powerPerUnit * 2.4),
      damage: Math.round(2 + t.powerPerUnit * 0.62),
      armor: Math.max(1, Math.round((t.powerPerUnit - 6) * 0.5)),
      tier,
      speed: 4.8 + Math.min(1.6, (t.speed || 9) * 0.12),
      facingYaw: 0,
      attackCooldown: 0.4 + Math.random() * 0.6,
      swingTimer: 0,
      swingDuration: 0.34,
      blocking: false,
      hitFlash: 0,
      kbX: 0,
      kbZ: 0,
      currentSpeed: 0,
      dead: false,
      deathProgress: 0,
      mesh,
    });
  }

  let camYaw = 0;
  let camPitch = 0.24;
  let cameraMode = 'tps';
  let currentOrder = 'charge';
  let screenShake = 0;
  let elapsed = 0;
  let battleFinished = false;
  let endTimer = 0;
  let playerKills = 0;
  const fallenAllyTroopIds = [];

  function setOrder(order, playSound = true) {
    currentOrder = order;
    if (order === 'hold') {
      for (const u of units) {
        if (u.team === 'ally' && !u.isPlayer && !u.dead) {
          u.holdX = u.x;
          u.holdZ = u.z;
        }
      }
    }
    ui.setActiveOrder(order);
    if (playSound) sound.playHorn();
    const labels = {
      follow: '⚑ Emir: Beni Takip Et!',
      charge: '⚔ Emir: Hücum Et!',
      hold: '🛡 Emir: Pozisyonu Koru!',
    };
    ui.showFeed(labels[order] || '');
  }

  function toggleCameraMode() {
    cameraMode = cameraMode === 'tps' ? 'fps' : 'tps';
    player.mesh.setVisibleBody(cameraMode === 'tps');
    fpViewModel.group.visible = cameraMode === 'fps';
    ui.setCameraMode(cameraMode);
  }

  function triggerPlayerAttack() {
    if (battleFinished || player.dead || player.attackCooldown > 0) return;

    player.attackCooldown = player.attackCooldownMax;
    player.swingTimer = player.swingDuration;
    sound.playSwordSwing();

    const fwdX = -Math.sin(camYaw);
    const fwdZ = -Math.cos(camYaw);
    let hits = 0;

    for (const target of units) {
      if (target.dead || target.team !== 'enemy') continue;
      const dx = target.x - player.x;
      const dz = target.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 3.85) continue;

      const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.001, dist);
      if (dot < 0.22 && dist > 1.35) continue;

      applyMeleeHit(player, target, 1.0);
      hits += 1;
      if (hits >= 2) break;
    }

    if (hits > 0) {
      screenShake = Math.max(screenShake, 0.24);
    }
  }

  function applyMeleeHit(attacker, defender, mult = 1.0) {
    if (defender.dead) return;

    let rawDmg = attacker.damage * mult * (0.88 + Math.random() * 0.26);
    rawDmg = Math.max(4, rawDmg - defender.armor * 0.45);

    const blocked = defender.blocking;
    if (blocked) {
      rawDmg = Math.max(2, rawDmg * 0.28);
    }

    const dmg = Math.round(rawDmg);
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.hitFlash = 0.16;

    const dx = defender.x - attacker.x;
    const dz = defender.z - attacker.z;
    const d = Math.max(0.01, Math.hypot(dx, dz));
    const push = blocked ? 2.8 : 5.2;
    defender.kbX += (dx / d) * push;
    defender.kbZ += (dz / d) * push;

    sparks.burst(defender.x, 1.35, defender.z, blocked ? 0xffe08a : 0xd9483b);

    if (defender.isPlayer) {
      screenShake = Math.max(screenShake, blocked ? 0.14 : 0.34);
      if (blocked) {
        sound.playBlock();
        ui.showFeed(`🛡 BLOK! (-${dmg})`);
      } else {
        sound.playHit();
      }
    } else if (attacker.isPlayer) {
      if (blocked) sound.playBlock();
      else sound.playHit();
      ui.showFeed(blocked ? `🛡 Düşman blokladı (-${dmg})` : `⚔ -${dmg} Hasar!`);
    }

    if (defender.hp <= 0) {
      defender.dead = true;
      defender.deathProgress = 0;
      if (defender.team === 'enemy') {
        if (attacker.isPlayer) {
          playerKills += 1;
          ui.showFeed('☠ Düşman devrildi!');
        }
        if (enemyReserveCount.remaining > 0) {
          enemyReserveCount.remaining -= 1;
          spawnEnemyUnit(enemiesSpawned % 6);
        }
      } else if (defender.team === 'ally' && !defender.isPlayer) {
        if (defender.isCompanion) {
          ui.showFeed(`💫 ${defender.name} bayıldı (ölmez)!`);
        } else if (defender.troopId) {
          fallenAllyTroopIds.push(defender.troopId);
          if (allyReserveQueue.length > 0) {
            const nextSpec = allyReserveQueue.shift();
            spawnAllyUnit(nextSpec, alliesSpawned % 5);
          }
        }
      }
    }
  }

  const controls = createBattleControls({
    joystickEl: ui.joystickEl,
    knobEl: ui.knobEl,
    lookZoneEl: ui.lookZoneEl,
    attackBtn: ui.attackBtn,
    blockBtn: ui.blockBtn,
    onAttack: triggerPlayerAttack,
    onToggleCamera: toggleCameraMode,
    onOrder: setOrder,
  });

  const onCamClick = () => toggleCameraMode();
  const onOrderClick = (e) => {
    const btn = e.target.closest('[data-order]');
    if (!btn) return;
    setOrder(btn.dataset.order);
  };
  const onRetreatClick = () => {
    if (battleFinished) return;
    finishBattle('retreat');
  };

  ui.cameraBtn.addEventListener('click', onCamClick);
  ui.ordersBar.addEventListener('click', onOrderClick);
  ui.retreatBtn.addEventListener('click', onRetreatClick);

  ui.setBiomeTitle(getBiomeLabel(biomeId), enemyBand.template.name);
  ui.setCameraMode(cameraMode);
  setOrder('charge', false);
  sound.playHorn();

  function getAliveCounts() {
    let alliesAlive = allyReserveQueue.length;
    let enemiesAlive = enemyReserveCount.remaining;
    for (const u of units) {
      if (u.dead) continue;
      if (u.team === 'ally') alliesAlive += 1;
      else enemiesAlive += 1;
    }
    return { alliesAlive, enemiesAlive };
  }

  function finishBattle(type) {
    if (battleFinished) return;
    battleFinished = true;

    // Turnuva dışında gerçek kayıpları uygula (Şifacı Meryem %45'ini kurtarır!)
    let savedByMedic = 0;
    let actualLost = 0;
    if (battleMode !== 'tournament') {
      const hasMedic = hasCompanion(state, 'meryem');
      for (const lostId of fallenAllyTroopIds) {
        if (hasMedic && Math.random() < 0.45) {
          savedByMedic += 1;
          continue;
        }
        const entry = state.troops.find((t) => t.id === lostId);
        if (entry) {
          entry.count -= 1;
          actualLost += 1;
          if (entry.count <= 0) {
            state.troops.splice(state.troops.indexOf(entry), 1);
          }
        }
      }
    }

    const t = enemyBand.template;
    const summary = {
      type,
      battleMode,
      enemyName: t.name,
      targetCityName: enemyBand.targetSettlement?.name || null,
      playerKills,
      alliesLost: actualLost,
      savedByMedic,
      alliesSurvived: Math.max(0, initialAllyCount - actualLost),
      goldGain: 0,
      foodGain: 0,
      lootName: null,
      xpGain: 0,
      moraleDelta: 0,
      cargoStolen: 0,
      conqueredCity: false,
    };

    if (type === 'victory') {
      sound.playVictory();
      if (battleMode !== 'tournament') {
        state.captainHp = Math.max(15, Math.round(player.hp));
      }

      if (battleMode === 'tournament') {
        summary.goldGain = 160;
        summary.xpGain = 35;
        summary.moraleDelta = 12;
        state.gold += summary.goldGain;
        state.morale = Math.min(100, state.morale + summary.moraleDelta);
        state.stats.tournamentsWon = (state.stats.tournamentsWon || 0) + 1;
        grantPartyXp(state, summary.xpGain);
        if (enemyBand.targetSettlement) {
          const ownerId = getSettlementOwner(state, enemyBand.targetSettlement.id);
          changeRelation(state, ownerId, 10);
        }
      } else if (battleMode === 'siege' && enemyBand.targetSettlement) {
        conquerSettlementForPlayer(state, enemyBand.targetSettlement.id);
        summary.conqueredCity = true;
        summary.goldGain = 240 + playerKills * 10;
        summary.foodGain = 10;
        summary.xpGain = 65;
        summary.moraleDelta = 18;
        state.gold += summary.goldGain;
        state.food += summary.foodGain;
        state.morale = Math.min(100, state.morale + summary.moraleDelta);
        state.stats.battlesWon += 1;
        grantPartyXp(state, summary.xpGain);
      } else {
        summary.goldGain = randInt(t.goldReward[0], t.goldReward[1]) + playerKills * 6;
        summary.foodGain = randInt(t.foodReward[0], t.foodReward[1]);
        summary.xpGain = t.xpReward + playerKills * 4;
        summary.moraleDelta = 10;

        const lootId = t.lootGoods?.[Math.floor(Math.random() * t.lootGoods.length)];
        if (lootId && addGoodToInventory(state, lootId, 1, 0) > 0) {
          summary.lootName = GOODS[lootId]?.name || lootId;
        }

        state.gold += summary.goldGain;
        state.food += summary.foodGain;
        state.morale = Math.min(100, state.morale + summary.moraleDelta);
        state.stats.battlesWon += 1;
        grantPartyXp(state, summary.xpGain);
      }
    } else if (type === 'defeat') {
      if (battleMode !== 'tournament') {
        state.captainHp = 15;
        summary.moraleDelta = -14;
        state.morale = Math.max(5, state.morale + summary.moraleDelta);
        // Riskli Ticaret: Meydan yenilgisinde haydutlar kargonun %35'ini yağmalar!
        if (battleMode === 'field') {
          summary.cargoStolen = stealCargoFraction(state, 0.35);
        }
      } else {
        summary.moraleDelta = -3;
        state.morale = Math.max(5, state.morale - 3);
      }
    } else {
      if (battleMode !== 'tournament') {
        state.captainHp = Math.max(15, Math.round(player.hp));
        summary.moraleDelta = -7;
        state.morale = Math.max(5, state.morale + summary.moraleDelta);
      }
    }

    onComplete?.(summary);
  }

  function update(dt) {
    elapsed += dt;
    arena.update(elapsed);
    sparks.update(dt);

    const inp = controls.sampleInput();

    const lookSensitivity = 0.0062;
    camYaw -= inp.lookDeltaX * lookSensitivity;
    camPitch = Math.max(-0.35, Math.min(0.68, camPitch + inp.lookDeltaY * lookSensitivity * 0.75));

    if (!player.dead && !battleFinished) {
      player.attackCooldown = Math.max(0, player.attackCooldown - dt);
      player.swingTimer = Math.max(0, player.swingTimer - dt);
      player.hitFlash = Math.max(0, player.hitFlash - dt);
      player.blocking = inp.blocking && player.swingTimer <= 0;

      const fwdX = -Math.sin(camYaw);
      const fwdZ = -Math.cos(camYaw);
      const rightX = Math.cos(camYaw);
      const rightZ = -Math.sin(camYaw);

      const moveDirX = rightX * inp.moveX + fwdX * inp.moveY;
      const moveDirZ = rightZ * inp.moveX + fwdZ * inp.moveY;
      const moveMag = Math.min(1, Math.hypot(moveDirX, moveDirZ));

      const baseSpd = player.blocking
        ? player.speed * 0.55
        : inp.sprinting
          ? player.sprintSpeed
          : player.speed;

      if (moveMag > 0.04) {
        const nx = moveDirX / moveMag;
        const nz = moveDirZ / moveMag;
        player.x += nx * baseSpd * moveMag * dt;
        player.z += nz * baseSpd * moveMag * dt;
        player.currentSpeed = baseSpd * moveMag;
      } else {
        player.currentSpeed = 0;
      }

      player.facingYaw = Math.atan2(fwdX, fwdZ);

      if (Math.hypot(player.kbX, player.kbZ) > 0.05) {
        player.x += player.kbX * dt;
        player.z += player.kbZ * dt;
        player.kbX *= Math.exp(-9 * dt);
        player.kbZ *= Math.exp(-9 * dt);
      }

      resolveArenaCollisions(player, units, arena.obstacles);
    }

    if (!battleFinished) {
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.isPlayer) {
          updateUnitAI(u, dt, {
            player,
            allUnits: units,
            order: currentOrder,
            obstacles: arena.obstacles,
            onStrike: (atk, def) => applyMeleeHit(atk, def, 0.9),
          });
        }
      }
    }

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.dead) {
        u.deathProgress = Math.min(1, u.deathProgress + dt * 2.8);
      }
      u.mesh.root.position.set(u.x, 0, u.z);
      u.mesh.root.rotation.y = u.facingYaw;
      u.mesh.flashHit(u.hitFlash > 0);
      u.mesh.setHpRatio(u.hp / u.maxHp, camera);
      u.mesh.updateAnim({
        moveSpeed: u.currentSpeed,
        elapsed: elapsed + i * 0.37,
        swingTimer: u.swingTimer,
        swingDuration: u.swingDuration,
        blocking: u.blocking,
        dead: u.dead,
        deathProgress: u.deathProgress,
      });
    }

    screenShake = Math.max(0, screenShake - dt * 1.6);
    const shakeX = (Math.random() - 0.5) * screenShake * 0.45;
    const shakeY = (Math.random() - 0.5) * screenShake * 0.35;

    if (cameraMode === 'fps') {
      camera.position.set(player.x + shakeX, 1.72 + shakeY, player.z);
      const lookX = player.x - Math.sin(camYaw) * Math.cos(camPitch) * 10;
      const lookY = 1.72 - Math.sin(camPitch) * 10;
      const lookZ = player.z - Math.cos(camYaw) * Math.cos(camPitch) * 10;
      camera.lookAt(lookX, lookY, lookZ);

      fpViewModel.update({
        moveSpeed: player.currentSpeed,
        elapsed,
        swingTimer: player.swingTimer,
        swingDuration: player.swingDuration,
        blocking: player.blocking,
      });
    } else {
      const dist = 5.9;
      const camX = player.x + Math.sin(camYaw) * Math.cos(camPitch) * dist + Math.cos(camYaw) * 0.55;
      const camY = Math.max(1.4, 2.25 + Math.sin(camPitch) * dist);
      const camZ = player.z + Math.cos(camYaw) * Math.cos(camPitch) * dist - Math.sin(camYaw) * 0.55;
      camera.position.set(camX + shakeX, camY + shakeY, camZ);
      camera.lookAt(player.x, 1.45, player.z);
    }

    const counts = getAliveCounts();
    ui.updateHud({
      playerHp: player.hp,
      playerMaxHp: player.maxHp,
      alliesAlive: counts.alliesAlive,
      enemiesAlive: counts.enemiesAlive,
      attackCooldownRatio: player.attackCooldown / player.attackCooldownMax,
      sprinting: inp.sprinting && player.currentSpeed > 0.5,
    });

    if (!battleFinished) {
      if (counts.enemiesAlive <= 0) {
        endTimer += dt;
        if (endTimer >= 0.95) finishBattle('victory');
      } else if (player.dead) {
        endTimer += dt;
        if (endTimer >= 1.1) finishBattle('defeat');
      }
    }

    renderer.render(scene, camera);
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function dispose() {
    controls.dispose();
    arena.dispose();
    ui.cameraBtn.removeEventListener('click', onCamClick);
    ui.ordersBar.removeEventListener('click', onOrderClick);
    ui.retreatBtn.removeEventListener('click', onRetreatClick);
  }

  return {
    update,
    resize,
    dispose,
  };
}

function createSparkPool(scene) {
  const count = 24;
  const particles = [];
  const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);

  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    particles.push({ mesh, mat, vx: 0, vy: 0, vz: 0, life: 0 });
  }

  let cursor = 0;

  return {
    burst(x, y, z, colorHex) {
      for (let i = 0; i < 6; i++) {
        const p = particles[cursor];
        cursor = (cursor + 1) % count;
        p.mesh.position.set(x, y, z);
        p.mesh.visible = true;
        p.mat.color.setHex(colorHex);
        p.vx = (Math.random() - 0.5) * 6.5;
        p.vy = 1.8 + Math.random() * 3.8;
        p.vz = (Math.random() - 0.5) * 6.5;
        p.life = 0.28 + Math.random() * 0.18;
      }
    },
    update(dt) {
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          continue;
        }
        p.vy -= 11 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
      }
    },
  };
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}
