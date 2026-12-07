// What a player can do with the ball: pass to a teammate, slide a
// through-ball into space, shoot with a rising strike, or lunge in a
// tackle. Human and AI players share these moves.

import { TEAMS, TUNING } from './config.js';
import { giveBall, releaseBall } from './physics.js';
import { attackGoal, teamPlayers } from './world.js';

export function bestPassTarget(world, passer, aimX, aimY, through) {
  const mates = teamPlayers(world, passer.team).filter((p) => p !== passer && p.role !== 'GK');
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy) || 1;
    const aimLen = Math.hypot(aimX, aimY) || 1;
    const alignment = (dx / dist) * (aimX / aimLen) + (dy / dist) * (aimY / aimLen);
    const forward = (dx * TEAMS[passer.team].attackDir) / dist;
    const openness = nearestOpponentDistance(world, mate);
    let score = alignment * 2.2 + forward * 0.7 + Math.min(openness, 160) / 220 - dist / 1400;
    if (through) score += forward * 1.1;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function nearestOpponentDistance(world, player) {
  let best = Infinity;
  for (const other of world.players) {
    if (other.team === player.team) continue;
    const dist = Math.hypot(other.x - player.x, other.y - player.y);
    if (dist < best) best = dist;
  }
  return best;
}

export function passBall(world, passer, aimX, aimY, through, events) {
  const target = bestPassTarget(world, passer, aimX, aimY, through);
  if (!target) return false;
  const lead = through ? 0.55 : 0.22;
  const tx = target.x + target.vx * lead + (through ? TEAMS[passer.team].attackDir * 46 : 0);
  const ty = target.y + target.vy * lead;
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = through ? TUNING.throughSpeed : TUNING.passSpeed;
  releaseBall(world, (dx / dist) * speed, (dy / dist) * speed, 0);
  world.ball.lastTouch = passer;
  world.stats.passes[passer.team] += 1;
  events.push({ type: through ? 'through' : 'pass', from: passer, to: target });
  return true;
}

export function shootBall(world, shooter, charge, aimX, aimY, events) {
  const goal = attackGoal(shooter.team);
  const goalY = (goal.top + goal.bottom) / 2;
  const aimLen = Math.hypot(aimX, aimY);
  let tx;
  let ty;
  if (aimLen > 0.15) {
    // Aim inside the far side of the mouth, shaded by the aim direction.
    const shade = Math.max(-1, Math.min(1, aimY / aimLen));
    tx = goal.x;
    ty = goalY + shade * (goal.bottom - goal.top) * 0.34;
  } else {
    tx = goal.x;
    ty = goalY + (shooter.y < goalY ? 30 : -30);
  }
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = TUNING.shotSpeedMin + (TUNING.shotSpeedMax - TUNING.shotSpeedMin) * charge;
  const rise = 60 + charge * 260;
  releaseBall(world, (dx / dist) * speed, (dy / dist) * speed, rise);
  world.ball.lastTouch = shooter;
  world.stats.shots[shooter.team] += 1;
  events.push({ type: 'shot', from: shooter, charge });
  return true;
}

export function keeperPunt(world, keeper, events) {
  const dir = TEAMS[keeper.team].attackDir;
  const target = bestPassTarget(world, keeper, dir, world.random.range(-0.4, 0.4), false);
  const tx = target ? target.x : keeper.x + dir * 320;
  const ty = target ? target.y : keeper.y;
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  releaseBall(world, (dx / dist) * 330, (dy / dist) * 330, 190);
  world.ball.lastTouch = keeper;
  events.push({ type: 'punt', from: keeper });
}

export function tryTackle(world, tackler, events) {
  if (tackler.tackleTimer > 0) return false;
  tackler.tackleTimer = TUNING.tackleCooldown;
  const ball = world.ball;
  const dist = Math.hypot(tackler.x - ball.x, tackler.y - ball.y);
  if (dist > TUNING.tackleRange + 14) return false;
  if (!ball.owner || ball.owner.team === tackler.team) return false;
  const carrier = ball.owner;
  const facing = carrier.faceX * (tackler.x - carrier.x) + carrier.faceY * (tackler.y - carrier.y);
  const fromBehind = facing < -6;
  const successChance = fromBehind ? 0.34 : 0.72;
  if (world.random.chance(successChance)) {
    giveBall(world, tackler);
    world.stats.tackles[tackler.team] += 1;
    events.push({ type: 'tackle', from: tackler, on: carrier });
    return true;
  }
  if (fromBehind) {
    events.push({ type: 'foul', from: tackler, on: carrier });
    return true;
  }
  events.push({ type: 'tackleMiss', from: tackler });
  return false;
}

export function switchControlled(world) {
  const current = world.controlled;
  const candidates = teamPlayers(world, 0)
    .filter((p) => p.role !== 'GK' && p !== current)
    .sort((a, b) => Math.hypot(a.x - world.ball.x, a.y - world.ball.y) - Math.hypot(b.x - world.ball.x, b.y - world.ball.y));
  if (candidates.length > 0) world.controlled = candidates[0];
  return world.controlled;
}
