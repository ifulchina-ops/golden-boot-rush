// Match state: players, ball, score, clock and phase. This module builds
// the world and resets it for kickoffs and restarts; the loop in main.js
// advances it.

import { FORMATION, MATCH, PITCH, TEAMS } from './config.js';

export const PHASE = {
  MENU: 'menu',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  RESTART: 'restart',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
};

export function pitchRect() {
  return {
    x: PITCH.marginX,
    y: PITCH.marginY,
    w: PITCH.width - PITCH.marginX * 2,
    h: PITCH.height - PITCH.marginY * 2,
  };
}

export function goalMouth(teamId) {
  // The goal a team defends: team 0 defends the left goal, team 1 the right.
  const rect = pitchRect();
  const x = teamId === 0 ? rect.x : rect.x + rect.w;
  return { x, top: PITCH.height / 2 - PITCH.goalWidth / 2, bottom: PITCH.height / 2 + PITCH.goalWidth / 2 };
}

export function attackGoal(teamId) {
  return goalMouth(1 - teamId);
}

function makePlayer(teamId, slot, anchor) {
  return {
    team: teamId,
    slot,
    role: anchor.role,
    pace: anchor.pace,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: TEAMS[teamId].attackDir,
    faceY: 0,
    stamina: 1,
    tackleTimer: 0,
    thinkTimer: 0,
    targetX: 0,
    targetY: 0,
    hasBall: false,
    runPhase: slot * 1.7 + teamId * 3.1,
  };
}

export function createWorld(random) {
  const players = [];
  for (const team of TEAMS) {
    FORMATION.forEach((anchor, slot) => players.push(makePlayer(team.id, slot, anchor)));
  }
  const world = {
    random,
    players,
    ball: { x: PITCH.width / 2, y: PITCH.height / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: null, spin: 0 },
    score: [0, 0],
    clock: 0,
    half: 1,
    phase: PHASE.MENU,
    phaseTimer: 0,
    kickoffTeam: 0,
    controlled: null,
    charge: 0,
    charging: false,
    banner: '',
    bannerSub: '',
    stats: { shots: [0, 0], passes: [0, 0], tackles: [0, 0], possession: [0, 0] },
    particles: [],
    crowdEnergy: 0.25,
    restartKind: '',
    message: '',
    messageTimer: 0,
    time: 0,
  };
  resetKickoff(world, 0);
  world.phase = PHASE.MENU;
  return world;
}

export function anchorFor(player) {
  const rect = pitchRect();
  const anchor = FORMATION[player.slot];
  const dir = TEAMS[player.team].attackDir;
  const fx = dir === 1 ? anchor.fx : 1 - anchor.fx;
  return { x: rect.x + rect.w * fx, y: rect.y + rect.h * anchor.fy };
}

export function resetKickoff(world, teamId) {
  for (const player of world.players) {
    const anchor = anchorFor(player);
    player.x = anchor.x;
    player.y = anchor.y;
    player.vx = 0;
    player.vy = 0;
    player.faceX = TEAMS[player.team].attackDir;
    player.faceY = 0;
    player.hasBall = false;
    player.tackleTimer = 0;
  }
  const center = { x: PITCH.width / 2, y: PITCH.height / 2 };
  const taker = world.players.find((p) => p.team === teamId && p.role === 'FW');
  const partner = world.players.find((p) => p.team === teamId && p.role === 'MF');
  taker.x = center.x - TEAMS[teamId].attackDir * 14;
  taker.y = center.y;
  partner.x = center.x - TEAMS[teamId].attackDir * 60;
  partner.y = center.y + 26;
  world.ball.x = center.x;
  world.ball.y = center.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.owner = taker;
  world.ball.lastTouch = taker;
  taker.hasBall = true;
  world.kickoffTeam = teamId;
  world.controlled = nearestOutfielder(world, 0, world.ball);
  world.charge = 0;
  world.charging = false;
}

export function nearestOutfielder(world, teamId, point) {
  let best = null;
  let bestDist = Infinity;
  for (const player of world.players) {
    if (player.team !== teamId || player.role === 'GK') continue;
    const dist = Math.hypot(player.x - point.x, player.y - point.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

export function teamPlayers(world, teamId) {
  return world.players.filter((p) => p.team === teamId);
}

export function formatClock(world) {
  const total = Math.floor(world.clock);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function matchMinute(world) {
  const halfLength = MATCH.halfSeconds;
  const inHalf = world.clock - (world.half - 1) * halfLength;
  const scaled = Math.floor((inHalf / halfLength) * 45) + (world.half - 1) * 45;
  return Math.min(90, Math.max(0, scaled));
}
