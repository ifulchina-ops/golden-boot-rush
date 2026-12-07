// Golden Boot Rush: a complete 5-a-side soccer match in the browser.
// This module wires input, brains, physics and drawing into one loop and
// runs the match phases: menu, kickoff, play, goal, restarts, half-time
// and full-time.

import { runAiPlayer, updateStamina } from './ai.js';
import { keeperPunt, passBall, shootBall, switchControlled, tryTackle } from './actions.js';
import { playGoalRoar, playKick, playPost, playSave, playTackle, playWhistle, setCrowdEnergy, unlockAudio } from './audio.js';
import { MATCH, TEAMS, TUNING } from './config.js';
import { attachInput, input, moveVector } from './input.js';
import { giveBall, movePlayer, releaseBall, separatePlayers, tryPickup, updateBall } from './physics.js';
import { drawWorld, viewSize, viewToWorld } from './render.js';
import { makeRandom, seedFromQuery } from './random.js';
import { setupShot, shotNameFromQuery } from './shots.js';
import { PHASE, createWorld, nearestOutfielder, pitchRect, resetKickoff } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const view = viewSize();
canvas.width = view.w;
canvas.height = view.h;

const world = createWorld(makeRandom(seedFromQuery(window.location.search)));
const shotName = shotNameFromQuery(window.location.search);
if (shotName) setupShot(world, shotName);

attachInput(canvas, (px, py) => {
  const rect = canvas.getBoundingClientRect();
  return viewToWorld((px / rect.width) * view.w, (py / rect.height) * view.h);
});

let lastTime = performance.now();
let passWasHeld = false;
let throughWasHeld = false;
let shootWasHeld = false;
let tackleWasHeld = false;
let switchWasHeld = false;
let started = false;

function announce(text) {
  if (status) status.textContent = text;
}

function startMatch() {
  world.score = [0, 0];
  world.clock = 0;
  world.half = 1;
  world.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0], possession: [0, 0] };
  resetKickoff(world, 0);
  beginKickoff('KICK OFF', `${TEAMS[0].name} vs ${TEAMS[1].name}`);
  playWhistle(1);
  announce('Kick off. Teal Tides against Crimson Comets.');
}

function beginKickoff(title, sub) {
  world.phase = PHASE.KICKOFF;
  world.phaseTimer = MATCH.kickoffPause;
  world.banner = title;
  world.bannerSub = sub;
}

function setMessage(text) {
  world.message = text;
  world.messageTimer = 1.6;
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'goal') onGoal(event.scorer);
    else if (event.type === 'post') {
      playPost();
      setMessage('OFF THE POST!');
      world.crowdEnergy = Math.min(1, world.crowdEnergy + 0.3);
    } else if (event.type === 'save') {
      playSave();
      setMessage('SAVED BY THE KEEPER!');
    } else if (event.type === 'pass' || event.type === 'through') {
      playKick(0.35);
    } else if (event.type === 'shot') {
      playKick(0.5 + event.charge * 0.5);
    } else if (event.type === 'tackle') {
      playTackle();
      setMessage('GREAT TACKLE!');
    } else if (event.type === 'foul') {
      playWhistle(1);
      setMessage('FOUL! FREE KICK');
      restartAt(event.on.x, event.on.y, event.on.team, 'Free kick');
    } else if (event.type === 'corner') {
      setMessage('CORNER KICK');
      restartAt(event.x, event.side < 0 ? pitchRect().y + 8 : pitchRect().y + pitchRect().h - 8, event.team, 'Corner');
    } else if (event.type === 'goalkick') {
      setMessage('GOAL KICK');
      const keeper = world.players.find((p) => p.team === event.team && p.role === 'GK');
      restartAt(keeper.x + TEAMS[event.team].attackDir * 30, keeper.y, event.team, 'Goal kick');
    } else if (event.type === 'throwin') {
      setMessage('THROW-IN');
      restartAt(event.x, event.y, event.team, 'Throw-in');
    }
  }
}

function restartAt(x, y, teamId, label) {
  const taker = nearestOutfielder(world, teamId, { x, y });
  taker.x = x;
  taker.y = y;
  world.ball.x = x;
  world.ball.y = y;
  giveBall(world, taker);
  world.phase = PHASE.RESTART;
  world.phaseTimer = MATCH.restartPause;
  world.restartKind = label;
  if (teamId === 0) world.controlled = taker;
}

function onGoal(scorer) {
  world.score[scorer] += 1;
  world.lastScorer = scorer;
  world.phase = PHASE.GOAL;
  world.phaseTimer = MATCH.goalPause;
  world.crowdEnergy = 1;
  playGoalRoar();
  playWhistle(1);
  announce(`Goal for ${TEAMS[scorer].name}. ${world.score[0]} to ${world.score[1]}.`);
  burstConfetti(scorer);
}

function burstConfetti(teamId) {
  const goalX = teamId === 0 ? 900 : 60;
  for (let i = 0; i < 60; i += 1) {
    world.particles.push({
      x: goalX + world.random.range(-70, 70),
      y: 300 + world.random.range(-70, 70),
      z: world.random.range(20, 110),
      vx: world.random.range(-50, 50),
      vy: world.random.range(-40, 40),
      vz: world.random.range(0, 40),
      life: world.random.range(0.7, 1),
      color: world.random.pick([TEAMS[teamId].kit, '#ffd94d', '#ffffff']),
    });
  }
}

function updateParticles(dt) {
  for (const particle of world.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.z += particle.vz * dt;
    particle.vz -= 90 * dt;
    if (particle.z < 0) particle.z = 0;
    particle.life -= dt * 0.35;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

function humanTurn(dt, events) {
  const player = world.controlled;
  if (!player) return;
  const move = moveVector();
  const sprinting = input.sprint && player.stamina > TUNING.staminaSprintFloor;
  const base = sprinting ? TUNING.sprintSpeed / TUNING.playerSpeed : 1;
  const scale = base * (player.hasBall ? TUNING.dribbleSpeedFactor : 1);
  movePlayer(player, dt, move.x, move.y, scale);
  updateStamina(player, dt, sprinting);
  // Face the mouse while carrying, so passes and shots go where aimed.
  if (player.hasBall) {
    const dx = input.mouseX - player.x;
    const dy = input.mouseY - player.y;
    const len = Math.hypot(dx, dy);
    if (len > 24) {
      player.faceX = dx / len;
      player.faceY = dy / len;
    }
  }
  const aimX = input.mouseX - player.x;
  const aimY = input.mouseY - player.y;
  const aimLen = Math.hypot(aimX, aimY);
  const aim = aimLen > 24 ? { x: aimX / aimLen, y: aimY / aimLen } : { x: player.faceX, y: player.faceY };
  if (input.passHeld && !passWasHeld && player.hasBall) {
    if (passBall(world, player, aim.x, aim.y, false, events)) switchToReceiver();
  }
  if (input.throughHeld && !throughWasHeld && player.hasBall) {
    if (passBall(world, player, aim.x, aim.y, true, events)) switchToReceiver();
  }
  if (input.shootHeld && player.hasBall) {
    world.charging = true;
    world.charge = Math.min(1, world.charge + dt / TUNING.shotChargeTime);
  } else if (!input.shootHeld && shootWasHeld && world.charging) {
    if (player.hasBall) shootBall(world, player, Math.max(0.25, world.charge), aim.x, aim.y, events);
    world.charging = false;
    world.charge = 0;
  }
  if (!player.hasBall) {
    world.charging = false;
    world.charge = 0;
  }
  if (input.tackleHeld && !tackleWasHeld && !player.hasBall) {
    tryTackle(world, player, events);
  }
  if (input.switchHeld && !switchWasHeld) {
    switchControlled(world);
  }
  passWasHeld = input.passHeld;
  throughWasHeld = input.throughHeld;
  shootWasHeld = input.shootHeld;
  tackleWasHeld = input.tackleHeld;
  switchWasHeld = input.switchHeld;
}

function switchToReceiver() {
  const receiver = nearestOutfielder(world, 0, world.ball);
  if (receiver) world.controlled = receiver;
}

function aiTurn(dt, events) {
  for (const player of world.players) {
    if (player === world.controlled) continue;
    const action = runAiPlayer(world, player, dt, events);
    if (!action) continue;
    if (action.kind === 'pass') passBall(world, player, action.aimX ?? TEAMS[player.team].attackDir, action.aimY ?? 0, false, events);
    else if (action.kind === 'through') passBall(world, player, action.aimX ?? TEAMS[player.team].attackDir, action.aimY ?? 0, true, events);
    else if (action.kind === 'shoot') shootBall(world, player, action.charge ?? 0.6, TEAMS[player.team].attackDir, 0, events);
    else if (action.kind === 'tackle') tryTackle(world, player, events);
    else if (action.kind === 'punt') keeperPunt(world, player, events);
  }
}

function autoSwitch(dt) {
  // Control follows the play: when a teammate wins the ball, take them over.
  if (world.ball.owner && world.ball.owner.team === 0 && world.ball.owner.role !== 'GK') {
    world.controlled = world.ball.owner;
    return;
  }
  if (!world.ball.owner || world.ball.owner.team === 1) {
    const nearest = nearestOutfielder(world, 0, world.ball);
    if (nearest && world.controlled !== nearest) {
      const currentDist = Math.hypot(world.controlled.x - world.ball.x, world.controlled.y - world.ball.y);
      const nearestDist = Math.hypot(nearest.x - world.ball.x, nearest.y - world.ball.y);
      if (nearestDist < currentDist - 90) world.controlled = nearest;
    }
  }
}

function updateClock(dt) {
  world.clock += dt;
  const halfEnd = MATCH.halfSeconds * world.half;
  if (world.half === 1 && world.clock >= halfEnd) {
    world.phase = PHASE.HALFTIME;
    world.phaseTimer = MATCH.halftimePause;
    playWhistle(2);
    announce(`Half time. ${world.score[0]} to ${world.score[1]}.`);
    return;
  }
  if (world.half === 2 && world.clock >= MATCH.halfSeconds * 2) {
    if (world.score[0] === world.score[1]) {
      setMessage('GOLDEN GOAL — NEXT GOAL WINS!');
      world.clock = MATCH.halfSeconds * 2 - 0.001;
      return;
    }
    world.phase = PHASE.FULLTIME;
    playWhistle(3);
    setCrowdEnergy(0.9);
    announce(`Full time. ${world.score[0]} to ${world.score[1]}.`);
  }
}

function step(dt) {
  world.time += dt;
  const pressed = input.anyKey;
  input.anyKey = false;
  world.crowdEnergy = Math.max(0.22, world.crowdEnergy - dt * 0.06);
  setCrowdEnergy(world.crowdEnergy);
  if (world.messageTimer > 0) world.messageTimer -= dt;
  updateParticles(dt);
  for (const player of world.players) {
    if (player.tackleTimer > 0) player.tackleTimer -= dt;
  }
  if (world.phase === PHASE.MENU || world.phase === PHASE.FULLTIME) {
    if (pressed) {
      unlockAudio();
      if (!shotName) startMatch();
    }
    return;
  }
  if (world.phase === PHASE.KICKOFF || world.phase === PHASE.RESTART || world.phase === PHASE.HALFTIME || world.phase === PHASE.GOAL) {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      if (world.phase === PHASE.GOAL) {
        resetKickoff(world, 1 - world.lastScorer);
        beginKickoff('KICK OFF', `${TEAMS[0].short} ${world.score[0]} - ${world.score[1]} ${TEAMS[1].short}`);
      } else if (world.phase === PHASE.HALFTIME) {
        world.half = 2;
        resetKickoff(world, 1);
        beginKickoff('SECOND HALF', 'Crimson Comets kick off the second half');
      } else {
        world.phase = PHASE.PLAY;
        world.banner = '';
      }
    }
    return;
  }
  // PLAY
  const events = [];
  if (world.ball.owner) world.stats.possession[world.ball.owner.team] += dt;
  humanTurn(dt, events);
  aiTurn(dt, events);
  autoSwitch(dt);
  updateBall(world, dt, events);
  tryPickup(world, events);
  separatePlayers(world);
  handleEvents(events);
  if (world.phase === PHASE.PLAY) updateClock(dt);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  step(dt);
  drawWorld(ctx, world);
  requestAnimationFrame(frame);
}

window.__goldenBoot = { world, PHASE, startMatch, setupShot };
requestAnimationFrame(frame);
