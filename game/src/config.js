// Golden Boot Rush: every tuning number for the match in one place.
// The pitch is 960x600 world units; the canvas scales it to fit.

export const PITCH = {
  width: 960,
  height: 600,
  marginX: 46,
  marginY: 34,
  goalWidth: 120,
  goalDepth: 22,
  postRadius: 5,
  ballRadius: 8,
  playerRadius: 11,
};

export const MATCH = {
  halfSeconds: 90,
  halves: 2,
  kickoffPause: 1.6,
  goalPause: 3.2,
  halftimePause: 3.0,
  restartPause: 1.1,
};

export const TEAMS = [
  {
    id: 0,
    name: 'TEAL TIDES',
    short: 'TEAL',
    kit: '#17b6a7',
    kitDark: '#0d7a6e',
    shorts: '#0b3b4a',
    skin: '#f2c79b',
    attackDir: 1,
  },
  {
    id: 1,
    name: 'CRIMSON COMETS',
    short: 'CRIM',
    kit: '#e5484d',
    kitDark: '#a52a30',
    shorts: '#3a0d12',
    skin: '#c98a5e',
    attackDir: -1,
  },
];

// 5-a-side formation anchors, in pitch fractions for a team attacking +x.
// The mirror team flips x. Roles drive the AI brains in ai.js.
export const FORMATION = [
  { role: 'GK', fx: 0.045, fy: 0.5, pace: 0.92 },
  { role: 'DF', fx: 0.24, fy: 0.3, pace: 0.98 },
  { role: 'DF', fx: 0.24, fy: 0.7, pace: 0.98 },
  { role: 'MF', fx: 0.42, fy: 0.5, pace: 1.02 },
  { role: 'FW', fx: 0.6, fy: 0.5, pace: 1.06 },
];

export const TUNING = {
  playerSpeed: 168,
  sprintSpeed: 238,
  aiSpeed: 158,
  keeperSpeed: 205,
  accel: 900,
  ballFriction: 0.55,
  ballStopSpeed: 6,
  dribbleOffset: 15,
  dribbleSpeedFactor: 0.82,
  passSpeed: 340,
  throughSpeed: 300,
  shotSpeedMin: 330,
  shotSpeedMax: 560,
  shotChargeTime: 0.65,
  tackleRange: 24,
  tackleCooldown: 0.7,
  staminaDrain: 0.24,
  staminaRegen: 0.1,
  staminaSprintFloor: 0.12,
  keeperReach: 30,
  keeperReaction: 0.32,
  aiThinkInterval: 0.16,
  pressRadius: 210,
  supportShift: 0.16,
};
