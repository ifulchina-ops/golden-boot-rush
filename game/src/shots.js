// Screenshot scenes: each ?shot= name composes a real match moment with
// the game's own state, so the dossier renders are the game itself at its
// best. The loop keeps running; only the setup is staged.

import { TEAMS } from './config.js';
import { giveBall } from './physics.js';
import { PHASE, resetKickoff } from './world.js';

function place(world, team, slot, x, y, faceX, faceY) {
  const player = world.players.find((p) => p.team === team && p.slot === slot);
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.faceX = faceX;
  player.faceY = faceY;
  return player;
}

export function setupShot(world, name) {
  if (name === 'start') {
    resetKickoff(world, 0);
    world.score = [0, 0];
    world.clock = 0;
    world.half = 1;
    world.phase = PHASE.KICKOFF;
    world.phaseTimer = 999;
    world.banner = 'KICK OFF';
    world.bannerSub = `${TEAMS[0].name} vs ${TEAMS[1].name}`;
    world.crowdEnergy = 0.4;
    return;
  }
  if (name === 'play') {
    resetKickoff(world, 0);
    world.score = [1, 1];
    world.clock = 64;
    world.half = 1;
    // A teal attack breaks toward the right goal: carrier at the edge of
    // the box charging a shot, a runner arriving, crimson scrambling back.
    place(world, 0, 0, 96, 300, 1, 0);
    place(world, 0, 1, 300, 190, 1, 0.2);
    place(world, 0, 2, 310, 420, 1, -0.2);
    place(world, 0, 3, 655, 395, 1, -0.3);
    const striker = place(world, 0, 4, 762, 278, 1, 0.05);
    place(world, 1, 0, 888, 318, -1, 0);
    place(world, 1, 1, 818, 168, -1, 0.4);
    place(world, 1, 2, 815, 415, -1, -0.4);
    place(world, 1, 3, 672, 188, -1, 0.2);
    place(world, 1, 4, 545, 235, -1, 0);
    giveBall(world, striker);
    world.controlled = striker;
    world.charging = true;
    world.charge = 0.68;
    world.phase = PHASE.PLAY;
    world.crowdEnergy = 0.55;
    return;
  }
  if (name === 'goal') {
    resetKickoff(world, 1);
    world.score = [2, 1];
    world.clock = 118;
    world.half = 2;
    place(world, 0, 4, 820, 300, 1, 0);
    place(world, 0, 3, 740, 360, 1, -0.4);
    place(world, 1, 0, 895, 330, -1, 0.2);
    world.ball.x = 930;
    world.ball.y = 298;
    world.ball.vx = 60;
    world.ball.vy = 0;
    world.ball.owner = null;
    world.lastScorer = 0;
    world.phase = PHASE.GOAL;
    world.phaseTimer = 999;
    world.crowdEnergy = 1;
    for (let i = 0; i < 70; i += 1) {
      world.particles.push({
        x: 830 + world.random.range(-90, 90),
        y: 300 + world.random.range(-80, 80),
        z: world.random.range(10, 90),
        vx: world.random.range(-40, 40),
        vy: world.random.range(-30, 30),
        vz: world.random.range(-10, 30),
        life: world.random.range(0.6, 1),
        color: world.random.pick(['#17b6a7', '#ffd94d', '#ffffff', '#7ee787']),
      });
    }
    return;
  }
  if (name === 'end') {
    resetKickoff(world, 0);
    world.score = [3, 2];
    world.clock = 180;
    world.half = 2;
    world.stats = { shots: [11, 8], passes: [64, 51], tackles: [9, 12], possession: [96, 84] };
    place(world, 0, 4, 520, 300, 1, 0);
    place(world, 0, 3, 480, 340, 1, -0.3);
    place(world, 1, 4, 470, 270, -1, 0);
    world.phase = PHASE.FULLTIME;
    world.crowdEnergy = 0.9;
  }
}

export function shotNameFromQuery(search) {
  const params = new URLSearchParams(search);
  return params.get('shot');
}
