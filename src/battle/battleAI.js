/**
 * TAHASTAN - Faz 3: Müttefik/Düşman Yapay Zekâsı, Çarpışma ve Taktik Emirler
 * Emirler: 'follow' (Takip Et), 'charge' (Hücum Et), 'hold' (Pozisyonu Koru)
 */

import { ARENA_HALF_SIZE } from './arena.js';

export function resolveArenaCollisions(unit, allUnits, obstacles) {
  const limit = ARENA_HALF_SIZE - 0.8;
  unit.x = Math.max(-limit, Math.min(limit, unit.x));
  unit.z = Math.max(-limit, Math.min(limit, unit.z));

  // Biyom engellerinden (ağaç/kaya/dikilitaş) yumuşak sıyrılma
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    const dx = unit.x - ob.x;
    const dz = unit.z - ob.z;
    const minDist = ob.r + 0.65;
    const d2 = dx * dx + dz * dz;
    if (d2 < minDist * minDist && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      const push = minDist - d;
      unit.x += (dx / d) * push;
      unit.z += (dz / d) * push;
    }
  }

  // Askerlerin üst üste binmesini önleyen ayrıştırma
  for (let i = 0; i < allUnits.length; i++) {
    const other = allUnits[i];
    if (other === unit || other.dead) continue;
    const dx = unit.x - other.x;
    const dz = unit.z - other.z;
    const minDist = 1.15;
    const d2 = dx * dx + dz * dz;
    if (d2 < minDist * minDist && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      const push = (minDist - d) * 0.45;
      unit.x += (dx / d) * push;
      unit.z += (dz / d) * push;
    }
  }
}

export function updateUnitAI(unit, dt, { player, allUnits, order, obstacles, onStrike }) {
  if (unit.dead || unit.isPlayer) return;

  unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);
  unit.swingTimer = Math.max(0, unit.swingTimer - dt);
  unit.hitFlash = Math.max(0, unit.hitFlash - dt);

  const isAlly = unit.team === 'ally';
  const nearestEnemy = findNearestHostile(unit, allUnits);

  let desiredX = unit.x;
  let desiredZ = unit.z;
  let wantsCombatTarget = null;
  let shouldMove = false;

  if (isAlly) {
    if (order === 'charge') {
      if (nearestEnemy) {
        wantsCombatTarget = nearestEnemy.unit;
      }
    } else if (order === 'follow') {
      if (nearestEnemy && nearestEnemy.dist <= 7.5) {
        wantsCombatTarget = nearestEnemy.unit;
      } else if (!player.dead) {
        // Kaptanın etrafında düzenli formasyon noktası
        desiredX = player.x + unit.formOffsetX;
        desiredZ = player.z + unit.formOffsetZ;
        if (Math.hypot(desiredX - unit.x, desiredZ - unit.z) > 1.35) {
          shouldMove = true;
        }
      }
    } else {
      // 'hold' — Pozisyonu Koru
      if (nearestEnemy && nearestEnemy.dist <= 6.2) {
        wantsCombatTarget = nearestEnemy.unit;
      } else {
        desiredX = unit.holdX;
        desiredZ = unit.holdZ;
        if (Math.hypot(desiredX - unit.x, desiredZ - unit.z) > 1.1) {
          shouldMove = true;
        }
      }
    }
  } else {
    // Düşman yapay zekâsı: en yakın dosta saldır
    if (nearestEnemy) {
      wantsCombatTarget = nearestEnemy.unit;
    }
  }

  let actualMoveSpeed = 0;

  if (wantsCombatTarget) {
    const dx = wantsCombatTarget.x - unit.x;
    const dz = wantsCombatTarget.z - unit.z;
    const dist = Math.hypot(dx, dz);

    // Hedefe dön
    if (dist > 0.01) {
      unit.facingYaw = Math.atan2(dx, dz);
    }

    const attackRange = 2.25;
    if (dist > attackRange) {
      const step = Math.min(dist - 1.5, unit.speed * dt);
      if (step > 0) {
        unit.x += (dx / dist) * step;
        unit.z += (dz / dist) * step;
        actualMoveSpeed = unit.speed;
      }
      unit.blocking = false;
    } else {
      // Menzilde: bekleme süresi dolduysa savur, dolmadıysa ara sıra kalkan tut
      if (unit.attackCooldown <= 0) {
        unit.blocking = false;
        unit.swingDuration = 0.34;
        unit.swingTimer = unit.swingDuration;
        unit.attackCooldown = 1.05 + Math.random() * 0.45;
        onStrike?.(unit, wantsCombatTarget);
      } else {
        unit.blocking = unit.attackCooldown > 0.45 && unit.tier >= 2;
      }
    }
  } else if (shouldMove) {
    const dx = desiredX - unit.x;
    const dz = desiredZ - unit.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.2) {
      const moveSpd = dist > 6 ? unit.speed * 1.15 : unit.speed;
      const step = Math.min(dist, moveSpd * dt);
      unit.x += (dx / dist) * step;
      unit.z += (dz / dist) * step;
      unit.facingYaw = Math.atan2(dx, dz);
      actualMoveSpeed = moveSpd;
    }
    unit.blocking = false;
  } else {
    // Beklerken varsa en yakın düşmana doğru yüzünü dön
    if (nearestEnemy) {
      unit.facingYaw = Math.atan2(nearestEnemy.unit.x - unit.x, nearestEnemy.unit.z - unit.z);
    }
    unit.blocking = order === 'hold' && isAlly;
  }

  // Geri tepme (knockback) sönümlemesi
  if (Math.hypot(unit.kbX, unit.kbZ) > 0.05) {
    unit.x += unit.kbX * dt;
    unit.z += unit.kbZ * dt;
    unit.kbX *= Math.exp(-9 * dt);
    unit.kbZ *= Math.exp(-9 * dt);
  }

  resolveArenaCollisions(unit, allUnits, obstacles);
  unit.currentSpeed = actualMoveSpeed;
}

function findNearestHostile(unit, allUnits) {
  let best = null;
  let bestDist = Infinity;

  for (let i = 0; i < allUnits.length; i++) {
    const other = allUnits[i];
    if (other.dead || other.team === unit.team) continue;
    const d = Math.hypot(other.x - unit.x, other.z - unit.z);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }

  return best ? { unit: best, dist: bestDist } : null;
}
