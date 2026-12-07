// Drawing: a marked pitch under floodlights, two readable kits, a ball
// that lifts off its shadow when struck, a scoreboard with a match clock,
// and banners for goals, half-time and full-time.

import { PITCH, TEAMS } from './config.js';
import { PHASE, formatClock, matchMinute, pitchRect } from './world.js';

const VIEW_W = 1280;
const VIEW_H = 720;

export function viewSize() {
  return { w: VIEW_W, h: VIEW_H };
}

export function worldToView(x, y) {
  const scale = Math.min(VIEW_W / PITCH.width, VIEW_H / PITCH.height);
  const ox = (VIEW_W - PITCH.width * scale) / 2;
  const oy = (VIEW_H - PITCH.height * scale) / 2 + 18;
  return { x: ox + x * scale, y: oy + y * scale, scale };
}

export function viewToWorld(px, py) {
  const scale = Math.min(VIEW_W / PITCH.width, VIEW_H / PITCH.height);
  const ox = (VIEW_W - PITCH.width * scale) / 2;
  const oy = (VIEW_H - PITCH.height * scale) / 2 + 18;
  return { x: (px - ox) / scale, y: (py - oy) / scale };
}

export function drawWorld(ctx, world) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawStands(ctx, world);
  drawPitch(ctx, world);
  drawGoals(ctx);
  drawBallShadow(ctx, world);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, world, player);
  drawBall(ctx, world);
  drawParticles(ctx, world);
  drawScoreboard(ctx, world);
  drawHud(ctx, world);
  if (world.phase === PHASE.MENU) drawMenu(ctx, world);
  if (world.phase === PHASE.GOAL) drawGoalBanner(ctx, world);
  if (world.phase === PHASE.HALFTIME) drawCenterBanner(ctx, 'HALF TIME', scoreLine(world));
  if (world.phase === PHASE.FULLTIME) drawFullTime(ctx, world);
  if (world.phase === PHASE.KICKOFF && world.banner) drawCenterBanner(ctx, world.banner, world.bannerSub);
  if (world.message && world.messageTimer > 0) drawMessage(ctx, world.message);
}

function drawStands(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0a1220');
  grad.addColorStop(0.5, '#101c2e');
  grad.addColorStop(1, '#0a1220');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Crowd dots in the top and bottom stands; they bounce with crowd energy.
  const bounce = world.crowdEnergy * 3;
  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i < 90; i += 1) {
      const x = 18 + i * 14 + (row % 2) * 7;
      const wave = Math.sin(world.time * 6 + i * 0.55 + row) * bounce;
      const hue = (i * 37 + row * 61) % 360;
      ctx.fillStyle = `hsl(${hue} 45% ${52 + (i % 3) * 8}%)`;
      ctx.beginPath();
      ctx.arc(x, 26 + row * 15 + wave, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, VIEW_H - 26 - row * 15 - wave, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GOLDEN BOOT RUSH', VIEW_W / 2, 20);
}

function drawPitch(ctx, world) {
  const rect = pitchRect();
  const tl = worldToView(rect.x, rect.y);
  const br = worldToView(rect.x + rect.w, rect.y + rect.h);
  const w = br.x - tl.x;
  const h = br.y - tl.y;
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2e9e4f' : '#278a43';
    ctx.fillRect(tl.x + (w / stripes) * i, tl.y, w / stripes + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(tl.x, tl.y, w, h);
  // Halfway line and centre circle.
  const midX = (tl.x + br.x) / 2;
  const midY = (tl.y + br.y) / 2;
  line(ctx, midX, tl.y, midX, br.y);
  ctx.beginPath();
  ctx.arc(midX, midY, h * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(midX, midY, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, spots and arcs at both ends.
  drawEndMarkings(ctx, tl, br, 1);
  drawEndMarkings(ctx, tl, br, -1);
  // Corner arcs (quarter circles inside the pitch).
  const corners = [
    [tl.x, tl.y, 0],
    [br.x, tl.y, Math.PI / 2],
    [br.x, br.y, Math.PI],
    [tl.x, br.y, Math.PI * 1.5],
  ];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawEndMarkings(ctx, tl, br, side) {
  const h = br.y - tl.y;
  const w = br.x - tl.x;
  const edgeX = side === 1 ? tl.x : br.x;
  const inX = (depth) => edgeX + side * depth;
  const boxDepth = w * 0.155;
  const boxH = h * 0.56;
  const sixDepth = w * 0.06;
  const sixH = h * 0.27;
  const midY = (tl.y + br.y) / 2;
  ctx.strokeRect(Math.min(edgeX, inX(boxDepth)), midY - boxH / 2, boxDepth, boxH);
  ctx.strokeRect(Math.min(edgeX, inX(sixDepth)), midY - sixH / 2, sixDepth, sixH);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(inX(w * 0.105), midY, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(inX(w * 0.105), midY, h * 0.14, side === 1 ? -0.93 : Math.PI - 0.93, side === 1 ? 0.93 : Math.PI + 0.93);
  ctx.stroke();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawGoals(ctx) {
  const rect = pitchRect();
  const top = PITCH.height / 2 - PITCH.goalWidth / 2;
  const bottom = PITCH.height / 2 + PITCH.goalWidth / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? rect.x : rect.x + rect.w;
    const depth = side === 0 ? -PITCH.goalDepth : PITCH.goalDepth;
    const a = worldToView(gx, top);
    const b = worldToView(gx + depth, bottom);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(a.x, b.x), a.y, Math.abs(b.x - a.x), b.y - a.y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(Math.min(a.x, b.x), a.y, Math.abs(b.x - a.x), b.y - a.y);
    // Net lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      const y = a.y + ((b.y - a.y) / 4) * i;
      line(ctx, Math.min(a.x, b.x), y, Math.max(a.x, b.x), y);
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    for (const py of [top, bottom]) {
      const p = worldToView(gx, py);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, world, player) {
  const team = TEAMS[player.team];
  const pos = worldToView(player.x, player.y);
  const s = pos.scale;
  const speed = Math.hypot(player.vx, player.vy);
  const bob = Math.sin(player.runPhase) * Math.min(2.4, speed * 0.012);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 13 * s, 11 * s, 4.4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled marker.
  if (world.controlled === player && world.phase === PHASE.PLAY) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 12 * s, 15 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const bodyY = pos.y - 8 * s + bob;
  // Legs.
  ctx.strokeStyle = team.shorts;
  ctx.lineWidth = 4.6 * s;
  ctx.lineCap = 'round';
  const stride = Math.sin(player.runPhase) * Math.min(7, speed * 0.045) * s;
  line(ctx, pos.x, bodyY + 8 * s, pos.x - 4 * s + stride, pos.y + 12 * s);
  line(ctx, pos.x, bodyY + 8 * s, pos.x + 4 * s - stride, pos.y + 12 * s);
  // Torso in the team kit with a darker sash.
  ctx.fillStyle = player.role === 'GK' ? '#ffd94d' : team.kit;
  roundRect(ctx, pos.x - 8.5 * s, bodyY - 8 * s, 17 * s, 17 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = player.role === 'GK' ? '#c9a227' : team.kitDark;
  ctx.fillRect(pos.x - 8.5 * s, bodyY + 2 * s, 17 * s, 3.4 * s);
  // Arms swing opposite the legs.
  ctx.strokeStyle = team.skin;
  ctx.lineWidth = 3.6 * s;
  line(ctx, pos.x - 8 * s, bodyY - 4 * s, pos.x - 11 * s - stride * 0.7, bodyY + 5 * s);
  line(ctx, pos.x + 8 * s, bodyY - 4 * s, pos.x + 11 * s + stride * 0.7, bodyY + 5 * s);
  // Head.
  ctx.fillStyle = team.skin;
  ctx.beginPath();
  ctx.arc(pos.x, bodyY - 13 * s, 5.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242c';
  ctx.beginPath();
  ctx.arc(pos.x, bodyY - 15 * s, 5.4 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(9 * s)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(String(player.slot + 1), pos.x, bodyY + 1 * s);
  // Stamina tick under tired players.
  if (player.stamina < 0.45) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(pos.x - 9 * s, pos.y + 16 * s, 18 * s, 3 * s);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(pos.x - 9 * s, pos.y + 16 * s, 18 * s * player.stamina, 3 * s);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBallShadow(ctx, world) {
  const pos = worldToView(world.ball.x, world.ball.y);
  const lift = Math.min(30, world.ball.z * 0.16);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 6 * pos.scale, (9 - lift * 0.06) * pos.scale, 3.6 * pos.scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBall(ctx, world) {
  const pos = worldToView(world.ball.x, world.ball.y);
  const lift = Math.min(34, world.ball.z * 0.18);
  const r = (PITCH.ballRadius + lift * 0.05) * pos.scale;
  const cy = pos.y - lift * pos.scale;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pos.x, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2430';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Pentagons rotate with the spin so the ball reads at speed.
  ctx.fillStyle = '#1c2430';
  for (let i = 0; i < 3; i += 1) {
    const angle = world.ball.spin + (i * Math.PI * 2) / 3;
    const px = pos.x + Math.cos(angle) * r * 0.52;
    const py = cy + Math.sin(angle) * r * 0.52;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(pos.x, cy, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, world) {
  for (const particle of world.particles) {
    const pos = worldToView(particle.x, particle.y);
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = particle.color;
    ctx.fillRect(pos.x, pos.y - particle.z * pos.scale, 5, 3);
  }
  ctx.globalAlpha = 1;
}

function scoreLine(world) {
  return `${TEAMS[0].short} ${world.score[0]} - ${world.score[1]} ${TEAMS[1].short}`;
}

function drawScoreboard(ctx, world) {
  const w = 470;
  const x = VIEW_W / 2 - w / 2;
  const y = 78;
  ctx.fillStyle = 'rgba(8,14,24,0.88)';
  roundRect(ctx, x, y, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, 52, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(TEAMS[0].short, x + 78, y + 33);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText(TEAMS[1].short, x + w - 78, y + 33);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText(`${world.score[0]} - ${world.score[1]}`, VIEW_W / 2, y + 35);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  const halfLabel = world.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(`${formatClock(world)}  ·  ${matchMinute(world)}'  ·  ${halfLabel}`, VIEW_W / 2, y + 70);
}

function drawHud(ctx, world) {
  if (world.phase !== PHASE.PLAY && world.phase !== PHASE.KICKOFF) return;
  // Controls hint, bottom left, on a dark strip so it stays readable.
  ctx.textAlign = 'left';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(8,14,24,0.72)';
  ctx.fillRect(0, VIEW_H - 30, 760, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText('WASD move · SHIFT sprint · SPACE pass · L through-ball · hold K / click shoot · C tackle · Q switch', 16, VIEW_H - 14);
  // Stamina and shot charge for the controlled player, bottom right.
  const player = world.controlled;
  if (!player) return;
  const x = VIEW_W - 236;
  const y = VIEW_H - 44;
  ctx.fillStyle = 'rgba(8,14,24,0.75)';
  roundRect(ctx, x - 10, y - 18, 226, 52, 8);
  ctx.fill();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('STAMINA', x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(x, y, 200, 8);
  ctx.fillStyle = player.stamina > 0.3 ? '#7ee787' : '#ffd94d';
  ctx.fillRect(x, y, 200 * player.stamina, 8);
  if (world.charging) {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SHOT POWER', x, y + 22);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(x + 86, y + 14, 114, 8);
    ctx.fillStyle = world.charge > 0.75 ? '#e5484d' : '#ffd94d';
    ctx.fillRect(x + 86, y + 14, 114 * world.charge, 8);
  }
}

function drawMenu(ctx, world) {
  ctx.fillStyle = 'rgba(5,10,18,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('GOLDEN BOOT RUSH', VIEW_W / 2, 250);
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8ff';
  ctx.fillText('5-a-side street soccer: pass, press, shoot, and lift the cup in three minutes.', VIEW_W / 2, 292);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText(`${TEAMS[0].name} (you)`, VIEW_W / 2 - 180, 348);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('vs', VIEW_W / 2, 348);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText(TEAMS[1].name, VIEW_W / 2 + 180, 348);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 24px system-ui, sans-serif';
  const pulse = 0.72 + Math.sin(world.time * 3.2) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillText('Press any key or click to kick off', VIEW_W / 2, 420);
  ctx.globalAlpha = 1;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD / arrows move · SHIFT sprint (watch stamina) · SPACE pass · L through-ball', VIEW_W / 2, 470);
  ctx.fillText('Hold K or mouse to charge a shot — it rises as it flies · C tackle · Q switch player', VIEW_W / 2, 496);
  ctx.fillText('Two 90-second halves. Most goals wins; a draw goes to golden goal.', VIEW_W / 2, 522);
}

function drawGoalBanner(ctx, world) {
  const scorer = TEAMS[world.lastScorer ?? 0];
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(5,10,18,0.35)';
  ctx.fillRect(0, VIEW_H / 2 - 96, VIEW_W, 150);
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillStyle = scorer.kit;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  const text = 'GOAL!';
  ctx.strokeText(text, VIEW_W / 2, VIEW_H / 2);
  ctx.fillText(text, VIEW_W / 2, VIEW_H / 2);
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${scorer.name} score — ${scoreLine(world)}`, VIEW_W / 2, VIEW_H / 2 + 44);
}

function drawCenterBanner(ctx, title, sub) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(5,10,18,0.4)';
  ctx.fillRect(0, VIEW_H / 2 - 80, VIEW_W, 128);
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2);
  if (sub) {
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 40);
  }
}

function drawFullTime(ctx, world) {
  const [a, b] = world.score;
  const winner = a === b ? null : TEAMS[a > b ? 0 : 1];
  ctx.fillStyle = 'rgba(5,10,18,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 62px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('FULL TIME', VIEW_W / 2, 230);
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillStyle = winner ? winner.kit : '#ffd94d';
  ctx.fillText(winner ? `${winner.name} WIN ${a} - ${b}` : `DRAW ${a} - ${b}`, VIEW_W / 2, 292);
  const possTotal = Math.max(1, world.stats.possession[0] + world.stats.possession[1]);
  const poss = Math.round((world.stats.possession[0] / possTotal) * 100);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8ff';
  ctx.fillText(`Shots ${world.stats.shots[0]} - ${world.stats.shots[1]} · Passes ${world.stats.passes[0]} - ${world.stats.passes[1]} · Tackles ${world.stats.tackles[0]} - ${world.stats.tackles[1]} · Possession ${poss}% - ${100 - poss}%`, VIEW_W / 2, 348);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.fillText('Press any key for a rematch', VIEW_W / 2, 420);
}

function drawMessage(ctx, text) {
  ctx.textAlign = 'center';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(text, VIEW_W / 2, 192);
}
