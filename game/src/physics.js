// Ball and body physics: movement with acceleration, dribbling, post
// bounces, goal detection and out-of-bounds calls.

import { PITCH, TEAMS, TUNING } from './config.js';
import { goalMouth, pitchRect } from './world.js';

export function movePlayer(player, dt, desiredX, desiredY, speedScale) {
  const maxSpeed = (player.team === 0 ? TUNING.playerSpeed : TUNING.aiSpeed) * player.pace * speedScale;
  const wantX = desiredX * maxSpeed;
  const wantY = desiredY * maxSpeed;
  const dvx = wantX - player.vx;
  const dvy = wantY - player.vy;
  const dv = Math.hypot(dvx, dvy);
  const maxDv = TUNING.accel * dt;
  if (dv > maxDv && dv > 0) {
    player.vx += (dvx / dv) * maxDv;
    player.vy += (dvy / dv) * maxDv;
  } else {
    player.vx = wantX;
    player.vy = wantY;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 12) {
    player.faceX = player.vx / speed;
    player.faceY = player.vy / speed;
    player.runPhase += dt * speed * 0.055;
  }
  const rect = pitchRect();
  player.x = clamp(player.x, rect.x - 14, rect.x + rect.w + 14);
  player.y = clamp(player.y, rect.y - 14, rect.y + rect.h + 14);
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function updateBall(world, dt, events) {
  const ball = world.ball;
  if (ball.owner) {
    const owner = ball.owner;
    const lead = TUNING.dribbleOffset + Math.hypot(owner.vx, owner.vy) * 0.05;
    ball.x = owner.x + owner.faceX * lead;
    ball.y = owner.y + owner.faceY * lead;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.z = 0;
    ball.vz = 0;
    ball.spin += Math.hypot(owner.vx, owner.vy) * dt * 0.09;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 620 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 90 ? -ball.vz * 0.42 : 0;
      if (ball.vz > 0) events.push({ type: 'bounce' });
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const decay = Math.exp(-TUNING.ballFriction * dt);
    ball.vx *= decay;
    ball.vy *= decay;
    if (Math.hypot(ball.vx, ball.vy) < TUNING.ballStopSpeed) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }
  ball.spin += speed * dt * 0.09;
  collidePosts(world, events);
  checkBounds(world, events);
}

function collidePosts(world, events) {
  const ball = world.ball;
  for (const teamId of [0, 1]) {
    const goal = goalMouth(teamId);
    for (const postY of [goal.top, goal.bottom]) {
      const dx = ball.x - goal.x;
      const dy = ball.y - postY;
      const dist = Math.hypot(dx, dy);
      const minDist = PITCH.ballRadius + PITCH.postRadius;
      if (dist > 0 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = goal.x + nx * minDist;
        ball.y = postY + ny * minDist;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 1.72 * dot * nx;
          ball.vy -= 1.72 * dot * ny;
          events.push({ type: 'post' });
        }
      }
    }
  }
}

function checkBounds(world, events) {
  const ball = world.ball;
  const rect = pitchRect();
  const leftGoal = goalMouth(0);
  const rightGoal = goalMouth(1);
  const inMouth = ball.y > leftGoal.top + 2 && ball.y < leftGoal.bottom - 2;
  if (ball.x < rect.x - PITCH.ballRadius) {
    if (inMouth && ball.z < 26) {
      events.push({ type: 'goal', scorer: 1 });
    } else if (world.ball.lastTouch && world.ball.lastTouch.team === 0) {
      events.push({ type: 'corner', team: 1, side: ball.y < PITCH.height / 2 ? -1 : 1, x: rect.x });
    } else {
      events.push({ type: 'goalkick', team: 0, x: rect.x });
    }
    return;
  }
  if (ball.x > rect.x + rect.w + PITCH.ballRadius) {
    if (inMouth && ball.z < 26) {
      events.push({ type: 'goal', scorer: 0 });
    } else if (world.ball.lastTouch && world.ball.lastTouch.team === 1) {
      events.push({ type: 'corner', team: 0, side: ball.y < PITCH.height / 2 ? -1 : 1, x: rect.x + rect.w });
    } else {
      events.push({ type: 'goalkick', team: 1, x: rect.x + rect.w });
    }
    return;
  }
  if (ball.y < rect.y - PITCH.ballRadius || ball.y > rect.y + rect.h + PITCH.ballRadius) {
    const throwTeam = world.ball.lastTouch ? 1 - world.ball.lastTouch.team : 0;
    events.push({ type: 'throwin', team: throwTeam, x: clamp(ball.x, rect.x + 20, rect.x + rect.w - 20), y: ball.y < rect.y ? rect.y : rect.y + rect.h });
  }
}

export function separatePlayers(world) {
  const players = world.players;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = PITCH.playerRadius * 1.7;
      if (dist > 0 && dist < minDist) {
        const push = ((minDist - dist) / dist) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

export function tryPickup(world, events) {
  const ball = world.ball;
  if (ball.owner) return;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  for (const player of world.players) {
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    const reach = player.role === 'GK' ? TUNING.keeperReach : PITCH.playerRadius + PITCH.ballRadius + 5;
    if (dist > reach) continue;
    if (player.role === 'GK') {
      events.push({ type: 'save', keeper: player, speed: ballSpeed });
      giveBall(world, player);
      return;
    }
    if (ballSpeed > 430) {
      // A driven ball deflects off a body instead of sticking.
      const nx = (ball.x - player.x) / (dist || 1);
      const ny = (ball.y - player.y) / (dist || 1);
      ball.vx = nx * ballSpeed * 0.45;
      ball.vy = ny * ballSpeed * 0.45;
      ball.lastTouch = player;
      events.push({ type: 'block', player });
      return;
    }
    giveBall(world, player);
    events.push({ type: 'pickup', player });
    return;
  }
}

export function giveBall(world, player) {
  if (world.ball.owner) world.ball.owner.hasBall = false;
  world.ball.owner = player;
  world.ball.lastTouch = player;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  player.hasBall = true;
}

export function releaseBall(world, vx, vy, vz = 0) {
  const ball = world.ball;
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = null;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.z = vz > 0 ? 1 : 0;
}

export function teamAttacksRight(teamId) {
  return TEAMS[teamId].attackDir === 1;
}
