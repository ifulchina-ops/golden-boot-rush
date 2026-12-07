// The brains: teammates make support runs and press, opponents hunt in
// pairs and build attacks, goalkeepers track the ball and claim crosses.
// Every brain returns a desired move vector plus an optional action.

import { TEAMS, TUNING } from './config.js';
import { clamp, movePlayer } from './physics.js';
import { anchorFor, attackGoal, goalMouth, nearestOutfielder, pitchRect, teamPlayers } from './world.js';

function shiftedAnchor(world, player) {
  const anchor = anchorFor(player);
  const rect = pitchRect();
  const ballPullX = (world.ball.x - rect.x) / rect.w - 0.5;
  const ballPullY = (world.ball.y - rect.y) / rect.h - 0.5;
  const hasBall = world.ball.owner && world.ball.owner.team === player.team;
  const shift = hasBall ? TUNING.supportShift : TUNING.supportShift * 0.55;
  return {
    x: anchor.x + ballPullX * rect.w * shift * 2,
    y: anchor.y + ballPullY * rect.h * shift * 1.2,
  };
}

function steerTo(player, tx, ty, arrive) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < arrive) return { x: 0, y: 0, speed: 0 };
  return { x: dx / dist, y: dy / dist, speed: dist < 70 ? 0.55 : 1 };
}

export function keeperBrain(world, keeper, dt) {
  const goal = goalMouth(keeper.team);
  const dir = TEAMS[keeper.team].attackDir;
  const ball = world.ball;
  if (ball.owner === keeper) {
    keeper.holdTimer = (keeper.holdTimer || 0) + dt;
    const move = steerTo(keeper, goal.x + dir * 26, keeper.y, 6);
    return { ...move, action: keeper.holdTimer > 0.9 ? 'punt' : null };
  }
  keeper.holdTimer = 0;
  const ballComing = !ball.owner && Math.sign(ball.vx) === -dir && Math.abs(ball.vx) > 120;
  const lineX = goal.x + dir * (ballComing ? 12 : 24);
  const trackY = clamp(ball.y, goal.top - 26, goal.bottom + 26);
  const distToBall = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  const looseClose = !ball.owner && distToBall < 120 && Math.hypot(ball.vx, ball.vy) < 200;
  if (looseClose) {
    const move = steerTo(keeper, ball.x, ball.y, 4);
    return { ...move, speed: 1.15, action: null };
  }
  const move = steerTo(keeper, lineX, trackY, 4);
  return { ...move, speed: TUNING.keeperSpeed / TUNING.aiSpeed, action: null };
}

export function carrierBrain(world, carrier, dt, events) {
  const dir = TEAMS[carrier.team].attackDir;
  const goal = attackGoal(carrier.team);
  const goalY = (goal.top + goal.bottom) / 2;
  const distToGoal = Math.abs(goal.x - carrier.x);
  const pressure = nearestOpponent(world, carrier);
  const pressureDist = pressure ? Math.hypot(pressure.x - carrier.x, pressure.y - carrier.y) : 999;
  carrier.thinkTimer -= dt;
  if (carrier.thinkTimer <= 0) {
    carrier.thinkTimer = TUNING.aiThinkInterval * world.random.range(0.7, 1.3);
    carrier.decision = decideCarrier(world, carrier, distToGoal, pressureDist);
  }
  const decision = carrier.decision || { kind: 'dribble' };
  if (decision.kind === 'shoot') return { x: 0, y: 0, speed: 0, action: 'shoot', charge: decision.charge };
  if (decision.kind === 'pass') return { x: 0, y: 0, speed: 0, action: 'pass', aimX: decision.aimX, aimY: decision.aimY };
  if (decision.kind === 'through') return { x: 0, y: 0, speed: 0, action: 'through', aimX: decision.aimX, aimY: decision.aimY };
  // Dribble: head for goal, veer away from the nearest presser.
  let tx = goal.x;
  let ty = goalY + Math.sin(world.time * 0.7 + carrier.slot) * 60;
  if (pressure && pressureDist < 90) {
    tx = carrier.x + dir * 120;
    ty = carrier.y + (carrier.y < pressure.y ? -90 : 90);
  }
  const move = steerTo(carrier, tx, ty, 8);
  return { ...move, speed: 0.96, action: null };
}

function decideCarrier(world, carrier, distToGoal, pressureDist) {
  const dir = TEAMS[carrier.team].attackDir;
  const inRange = distToGoal < 300;
  const central = Math.abs(carrier.y - 300) < 150;
  if (inRange && central && world.random.chance(0.62)) {
    return { kind: 'shoot', charge: world.random.range(0.45, 0.95) };
  }
  if (pressureDist < 62 && world.random.chance(0.8)) {
    return { kind: 'pass', aimX: dir, aimY: world.random.range(-0.6, 0.6) };
  }
  if (world.random.chance(0.16)) {
    return { kind: 'through', aimX: dir, aimY: world.random.range(-0.5, 0.5) };
  }
  if (world.random.chance(0.1)) {
    return { kind: 'pass', aimX: dir * 0.4, aimY: world.random.range(-1, 1) };
  }
  return { kind: 'dribble' };
}

export function offBallBrain(world, player) {
  const ball = world.ball;
  const ownerTeam = ball.owner ? ball.owner.team : null;
  const anchor = shiftedAnchor(world, player);
  if (ownerTeam === player.team) {
    // Support: push into space ahead of the ball, wide players stretch.
    const dir = TEAMS[player.team].attackDir;
    const ahead = player.role === 'FW' ? 130 : player.role === 'MF' ? 70 : 10;
    const tx = clamp(anchor.x + dir * ahead * 0.4, 60, 900);
    const ty = anchor.y + (player.y < ball.y ? -34 : 34);
    const move = steerTo(player, tx, ty, 12);
    return { ...move, speed: 0.9, action: null };
  }
  // Defending: the nearest two press, the rest hold a compact block.
  const mates = teamPlayers(world, player.team).filter((p) => p.role !== 'GK');
  const ranked = [...mates].sort(
    (a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y),
  );
  const rank = ranked.indexOf(player);
  const ballDist = Math.hypot(player.x - ball.x, player.y - ball.y);
  if (rank === 0 && ballDist < TUNING.pressRadius) {
    const move = steerTo(player, ball.x, ball.y, 6);
    const action = ballDist < TUNING.tackleRange + 8 ? 'tackle' : null;
    return { ...move, speed: 1.04, action };
  }
  if (rank === 1 && ballDist < TUNING.pressRadius * 1.2) {
    const coverX = ball.x - TEAMS[player.team].attackDir * 46;
    const move = steerTo(player, coverX, ball.y, 10);
    return { ...move, speed: 0.95, action: null };
  }
  const goal = goalMouth(player.team);
  const blockX = anchor.x * 0.72 + goal.x * 0.28;
  const move = steerTo(player, blockX, anchor.y, 12);
  return { ...move, speed: 0.85, action: null };
}

export function nearestOpponent(world, player) {
  let best = null;
  let bestDist = Infinity;
  for (const other of world.players) {
    if (other.team === player.team) continue;
    const dist = Math.hypot(other.x - player.x, other.y - player.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = other;
    }
  }
  return best;
}

export function runAiPlayer(world, player, dt, events) {
  let plan;
  if (player.role === 'GK') {
    plan = keeperBrain(world, player, dt);
  } else if (world.ball.owner === player) {
    plan = carrierBrain(world, player, dt, events);
  } else {
    plan = offBallBrain(world, player);
  }
  const sprinting = plan.speed > 1 && player.stamina > TUNING.staminaSprintFloor;
  const speedScale = sprinting ? plan.speed : Math.min(plan.speed, 1);
  movePlayer(player, dt, plan.x, plan.y, speedScale * (player.hasBall ? TUNING.dribbleSpeedFactor : 1));
  updateStamina(player, dt, sprinting);
  return plan.action ? { kind: plan.action, charge: plan.charge, aimX: plan.aimX, aimY: plan.aimY } : null;
}

export function updateStamina(player, dt, sprinting) {
  if (sprinting) {
    player.stamina = Math.max(0, player.stamina - TUNING.staminaDrain * dt);
  } else {
    player.stamina = Math.min(1, player.stamina + TUNING.staminaRegen * dt);
  }
}

export function humanSupportTarget(world) {
  return nearestOutfielder(world, 0, world.ball);
}
