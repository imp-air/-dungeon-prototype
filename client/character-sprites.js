// Procedural 2D pixel-art characters with animation frames (side view, facing right).
// Everything is drawn from palette + pose data into RGBA buffers: there are no image
// files to load and no Canvas dependency, so tests and a Node preview tool can use it.
// Sprites are facing right; the renderer mirrors them for left-facing actors.
import { PixelBuffer, rgb, shade } from "./pixel-art.js";

const OUTLINE = rgb("#0b0d15");

function basePose(extra = {}) {
  return {
    bob: 0, lean: 0, squat: 0, headDx: 0, headDy: 0,
    footF: [2, 0], footB: [-2, 0], handF: [3, 3], handB: [-2, 4],
    weapon: { ang: 0.9, len: 9, draw: 0, glow: 0 },
    ...extra,
  };
}

// ---------------------------------------------------------------------------------------
// Generic humanoid rig. A character supplies proportions, a palette and the draw callbacks
// for torso / head / weapon / lying pose; the rig supplies limbs and layering.
// ---------------------------------------------------------------------------------------
function drawRig(spec, pose) {
  const [W, H] = spec.size;
  const buf = new PixelBuffer(W, H);
  const cx = Math.floor(W * 0.42), fy = H - 4;
  if (pose.lying) { spec.lying(buf, cx, fy, pose.lying); buf.outline(OUTLINE); return buf; }

  const { pal } = spec;
  const hipY = fy - spec.legLen + (pose.squat || 0);
  const torsoTop = hipY - spec.torsoH + (pose.bob || 0);
  const tx = Math.round(cx - spec.torsoW / 2 + (pose.lean || 0));
  const headX = tx + Math.round((spec.torsoW - spec.headW) / 2) + 1 + (pose.headDx || 0);
  const headY = torsoTop - spec.headH + 1 + (pose.headDy || 0);
  const shoulderY = torsoTop + spec.shoulderDy;
  const frontShoulderX = tx + spec.torsoW - 1, backShoulderX = tx + 1;

  const leg = (hipX, foot, color) => {
    const footX = cx + foot[0], footY = fy + foot[1];
    buf.line(hipX, hipY, footX, footY - 1, color, spec.legW);
    buf.rect(footX - 1, footY - 1, spec.footW, 2, pal.boot);
  };
  const arm = (shoulderX, hand, color) => {
    buf.line(shoulderX, shoulderY, shoulderX + hand[0], shoulderY + hand[1], color, spec.armW);
    buf.rect(shoulderX + hand[0] - Math.floor(spec.armW / 2), shoulderY + hand[1] - Math.floor(spec.armW / 2),
      spec.armW, spec.armW, pal.hand || color);
  };
  const handBPos = [backShoulderX + pose.handB[0], shoulderY + pose.handB[1]];
  const handFPos = [frontShoulderX + pose.handF[0], shoulderY + pose.handF[1]];

  arm(backShoulderX, pose.handB, pal.limbShade);
  leg(cx - 1, pose.footB, pal.legShade);
  spec.torso(buf, tx, torsoTop, spec.torsoW, spec.torsoH, pal, pose);
  spec.head(buf, headX, headY, spec.headW, spec.headH, pal, pose);
  leg(cx + 1, pose.footF, pal.leg);
  if (spec.weaponBehindArm) spec.weapon(buf, handFPos, handBPos, pose, pal);
  arm(frontShoulderX, pose.handF, pal.limb);
  if (!spec.weaponBehindArm) spec.weapon(buf, handFPos, handBPos, pose, pal);
  buf.outline(OUTLINE);
  return buf;
}

function weaponLine(buf, from, ang, len, color, thickness = 1) {
  const to = [from[0] + Math.cos(ang) * len, from[1] + Math.sin(ang) * len];
  buf.line(from[0], from[1], to[0], to[1], color, thickness);
  return to;
}

// ---------------------------------------------------------------------------------------
// Animation tables (shared shape; every character provides its own weapon moves).
// ---------------------------------------------------------------------------------------
function buildAnimations(spec) {
  const m = spec.moves;
  const idleHand = m.idleHand || [3, 3];
  const idle = [0, 0, 1, 1].map(bob => basePose({
    bob, handF: [idleHand[0], idleHand[1] + (bob ? 1 : 0)], handB: [-2, 4 + (bob ? 1 : 0)],
    weapon: { ...m.idleWeapon },
  }));
  const walk = Array.from({ length: 6 }, (_, i) => {
    const phase = (i / 6) * Math.PI * 2, s = Math.sin(phase), c = Math.cos(phase);
    return basePose({
      bob: Math.abs(s) > 0.8 ? 1 : 0,
      footF: [2 + Math.round(3 * s), c > 0.45 ? -1 : 0],
      footB: [-2 - Math.round(3 * s), c < -0.45 ? -1 : 0],
      handF: [idleHand[0] - Math.round(m.swing * s), idleHand[1]],
      handB: [-2 + Math.round(m.swing * s), 4],
      weapon: { ...m.idleWeapon },
    });
  });
  const windup = m.windup.map(step => basePose({ squat: 1, ...step, weapon: { ...m.idleWeapon, ...step.weapon } }));
  const attack = m.attack.map(step => basePose({ ...step, weapon: { ...m.idleWeapon, ...step.weapon } }));
  const hit = [
    basePose({ lean: -2, bob: 1, headDx: -1, handF: [1, 5], handB: [-3, 5], footF: [3, 0], footB: [-3, 0], weapon: { ...m.idleWeapon, ang: 1.3 } }),
    basePose({ lean: -1, bob: 1, headDx: -1, handF: [2, 4], handB: [-2, 5], weapon: { ...m.idleWeapon, ang: 1.2 } }),
  ];
  const death = [
    basePose({ lean: -1, bob: 1, squat: 1, headDx: -1, handF: [1, 5], handB: [-3, 5], weapon: { ...m.idleWeapon, ang: 1.4 } }),
    basePose({ lean: -3, bob: 2, squat: 3, headDx: -2, headDy: 1, handF: [0, 6], handB: [-3, 6], footF: [3, 0], footB: [-3, 0], weapon: { ...m.idleWeapon, ang: 1.6 } }),
    basePose({ lean: -5, bob: 3, squat: 5, headDx: -3, headDy: 2, handF: [-1, 6], handB: [-4, 6], footF: [4, 0], footB: [-3, 0], weapon: { ...m.idleWeapon, ang: 1.8 } }),
    { lying: 1 },
    { lying: 2 },
  ];
  const extra = {};
  for (const [name, steps] of Object.entries(m.extra || {})) {
    extra[name] = steps.map(step => basePose({ ...step, weapon: { ...m.idleWeapon, ...step.weapon } }));
  }
  return { idle, walk, windup, attack, hit, death, ...extra };
}

// Playback speed of each animation; `loop:false` animations stop on the final frame.
export const ANIMATION_INFO = Object.freeze({
  idle: { fps: 4, loop: true },
  walk: { fps: 11, loop: true },
  windup: { fps: 0, loop: false }, // driven by windup progress, not by time
  attack: { fps: 14, loop: false },
  hit: { fps: 10, loop: false },
  death: { fps: 7, loop: false },
  shoot: { fps: 14, loop: false },
  cast: { fps: 12, loop: false },
  dash: { fps: 10, loop: false },
});

// ---------------------------------------------------------------------------------------
// Skeleton (melee "dungeon-stalker")
// ---------------------------------------------------------------------------------------
const SKELETON = (() => {
  const bone = rgb("#ddd6bf"), boneShade = rgb("#a59d86"), dark = rgb("#2a2430");
  const pal = {
    bone, boneShade, dark, eye: rgb("#ff4a3a"), steel: rgb("#a9b0bd"), rust: rgb("#8c5a3a"), hilt: rgb("#6a4a2c"),
    leg: bone, legShade: boneShade, limb: bone, limbShade: boneShade, boot: boneShade, hand: bone, cloth: rgb("#5a3a3f"),
  };
  return {
    key: "dungeon-stalker", size: [32, 32], legLen: 8, legW: 1, armW: 1, footW: 3, torsoW: 6, torsoH: 8, headW: 7, headH: 6, shoulderDy: 1,
    pal,
    torso(buf, x, y, w, h, p) {
      buf.rect(x, y, w, 1, p.bone);
      for (let r = 0; r < 3; r++) {
        buf.rect(x, y + 1 + r * 2, w, 1, p.dark);
        buf.rect(x + 1, y + 2 + r * 2, w - 2, 1, r % 2 ? p.bone : p.boneShade);
      }
      buf.rect(x + 2, y + 1, 1, h - 3, p.bone); // spine
      buf.rect(x + 1, y + h - 2, w - 2, 2, p.boneShade); // pelvis
      buf.rect(x + 1, y + h - 1, 1, 1, p.cloth); buf.rect(x + w - 2, y + h - 1, 1, 1, p.cloth);
    },
    head(buf, x, y, w, h, p) {
      buf.rect(x + 1, y, w - 2, 1, p.bone);
      buf.rect(x, y + 1, w, h - 3, p.bone);
      buf.rect(x + 1, y + h - 2, w - 2, 1, p.boneShade);
      buf.rect(x + 1, y + h - 1, w - 2, 1, p.dark);
      for (let t = 2; t < w - 1; t += 2) buf.set(x + t, y + h - 1, p.bone); // teeth
      buf.rect(x + w - 3, y + 2, 2, 2, p.dark); buf.set(x + w - 2, y + 3, p.eye);
      buf.rect(x + 1, y + 2, 2, 2, p.dark); buf.set(x + 2, y + 3, p.eye);
      buf.rect(x, y + 1, 1, 2, p.boneShade);
    },
    weapon(buf, hand, _back, pose, p) {
      const w = pose.weapon;
      const tip = weaponLine(buf, hand, w.ang, w.len, p.steel, 1);
      weaponLine(buf, hand, w.ang, w.len * 0.55, p.rust, 1);
      const perp = w.ang + Math.PI / 2;
      const g = [hand[0] + Math.cos(w.ang) * 2, hand[1] + Math.sin(w.ang) * 2];
      buf.line(g[0] - Math.cos(perp) * 1.5, g[1] - Math.sin(perp) * 1.5, g[0] + Math.cos(perp) * 1.5, g[1] + Math.sin(perp) * 1.5, p.hilt, 1);
      buf.set(tip[0], tip[1], rgb("#e6ebf2"));
    },
    lying(buf, cx, fy, variant) {
      const p = pal, y = fy - 1;
      buf.rect(cx - 7, y - 3, 5, 4, p.bone); buf.rect(cx - 6, y - 2, 1, 1, p.dark); buf.set(cx - 5, y - 2, p.eye);
      buf.rect(cx - 2, y - 2, 6, 3, p.dark);
      for (let i = 0; i < 3; i++) buf.rect(cx - 1 + i * 2, y - 2, 1, 3, p.bone);
      buf.rect(cx + 4, y - 1, 5, 1, p.boneShade); buf.rect(cx + 3, y + 1, 6, 1, p.bone);
      buf.line(cx - 8 + variant, y + 2, cx - 1, y + 2, p.steel, 1);
      if (variant === 2) { buf.set(cx + 9, y - 2, p.bone); buf.set(cx - 9, y, p.boneShade); }
    },
    moves: {
      swing: 2, idleHand: [3, 3], idleWeapon: { ang: 0.55, len: 9 },
      windup: [
        { lean: -1, handF: [0, -3], handB: [-3, 3], weapon: { ang: -2.3 } },
        { lean: -2, handF: [-1, -6], handB: [-3, 2], weapon: { ang: -2.0 } },
        { lean: -2, handF: [-1, -7], handB: [-3, 2], weapon: { ang: -1.8 } },
      ],
      attack: [
        { lean: 2, squat: 1, handF: [5, -2], handB: [-1, 3], weapon: { ang: -0.6 } },
        { lean: 3, squat: 2, handF: [7, 2], handB: [0, 4], weapon: { ang: 0.8 }, footF: [4, 0], footB: [-3, 0] },
        { lean: 1, handF: [5, 3], handB: [-2, 4], weapon: { ang: 1.1 } },
      ],
    },
  };
})();

// ---------------------------------------------------------------------------------------
// Goblin archer ("dungeon-archer")
// ---------------------------------------------------------------------------------------
function drawBow(buf, hand, back, pose, p) {
  const w = pose.weapon, [hx, hy] = hand;
  const wood = p.wood, string = p.string;
  const pts = [[0, -6], [1, -5], [2, -3], [2, -1], [2, 1], [2, 3], [1, 5], [0, 6]];
  for (const [dx, dy] of pts) buf.set(hx + dx, hy + dy, wood);
  buf.set(hx + 2, hy - 1, shade(wood, 1.25)); buf.set(hx + 2, hy + 1, shade(wood, 1.25));
  const sx = w.draw > 0 ? back[0] : hx - 1, sy = w.draw > 0 ? back[1] : hy;
  buf.line(hx, hy - 6, sx, sy, string, 1);
  buf.line(sx, sy, hx, hy + 6, string, 1);
  if (w.draw > 0.25) {
    buf.line(sx, sy, hx + 5, hy, p.shaft, 1);
    buf.set(hx + 6, hy, p.tip); buf.set(hx + 5, hy - 1, p.tip); buf.set(hx + 5, hy + 1, p.tip);
    buf.set(sx - 1, sy - 1, p.fletch); buf.set(sx - 1, sy + 1, p.fletch);
  }
}

const GOBLIN = (() => {
  const skin = rgb("#72b04c");
  const pal = {
    skin, skinShade: shade(skin, 0.72), dark: rgb("#2b4423"), eye: rgb("#f6e04a"), vest: rgb("#80552f"), vestShade: rgb("#5d3d22"),
    cap: rgb("#4a3a2a"), capShade: rgb("#33281d"), belt: rgb("#2a1f16"), tooth: rgb("#f1ead0"),
    leg: rgb("#5d3d22"), legShade: rgb("#43301c"), limb: skin, limbShade: shade(skin, 0.72), boot: rgb("#2f2318"), hand: skin,
    wood: rgb("#9a6a35"), string: rgb("#ebe3c8"), shaft: rgb("#c9b48a"), tip: rgb("#d8dde6"), fletch: rgb("#d2503c"),
  };
  return {
    key: "dungeon-archer", size: [32, 32], legLen: 6, legW: 2, armW: 1, footW: 3, torsoW: 6, torsoH: 6, headW: 8, headH: 7, shoulderDy: 1,
    pal, weaponBehindArm: false,
    torso(buf, x, y, w, h, p) {
      buf.rect(x, y, w, h, p.vest);
      buf.rect(x, y, 1, h, p.vestShade);
      buf.rect(x + w - 2, y + 1, 1, h - 2, shade(p.vest, 1.2));
      buf.rect(x, y + h - 2, w, 1, p.belt);
      buf.set(x + 2, y + h - 2, rgb("#d3a640"));
    },
    head(buf, x, y, w, h, p) {
      buf.rect(x + 1, y + 1, w - 1, h - 2, p.skin);
      buf.rect(x + 2, y + h - 2, w - 2, 1, p.skinShade);
      buf.rect(x, y, w, 2, p.cap); buf.rect(x, y, 2, 4, p.capShade); // hood
      buf.rect(x + w - 3, y + 2, w > 7 ? 3 : 2, 1, p.capShade);
      buf.rect(x - 3, y + 2, 3, 1, p.skin); buf.set(x - 4, y + 1, p.skin); buf.set(x - 2, y + 3, p.skinShade); // back ear
      buf.rect(x + w - 3, y + 3, 2, 2, p.tooth); buf.set(x + w - 2, y + 4, p.eye); buf.set(x + w - 2, y + 3, p.eye);
      buf.set(x + w - 3, y + 4, p.dark);
      buf.set(x + w, y + 4, p.skinShade); buf.set(x + w, y + 5, p.skin); // nose
      buf.rect(x + w - 4, y + h - 2, 3, 1, p.dark); buf.set(x + w - 3, y + h - 3, p.tooth);
    },
    weapon: drawBow,
    lying(buf, cx, fy, variant) {
      const p = pal, y = fy - 1;
      buf.rect(cx - 7, y - 3, 6, 4, p.skin); buf.rect(cx - 9, y - 2, 2, 1, p.skin); buf.set(cx - 5, y - 2, p.dark);
      buf.rect(cx - 7, y - 4, 6, 1, p.cap);
      buf.rect(cx - 1, y - 2, 6, 4, p.vest); buf.rect(cx - 1, y, 6, 1, p.belt);
      buf.rect(cx + 5, y - 1, 5, 2, p.leg); buf.rect(cx + 9, y - 1, 2, 2, p.boot);
      buf.line(cx - 4 + variant, y + 2, cx + 3 + variant, y + 2, p.wood, 1);
    },
    moves: {
      swing: 2, idleHand: [5, 2], idleWeapon: { ang: 0, len: 0, draw: 0 },
      windup: [
        { lean: -1, handF: [6, 1], handB: [3, 2], weapon: { draw: 0.4 } },
        { lean: -2, handF: [7, 0], handB: [4, 1], weapon: { draw: 0.75 } },
        { lean: -2, handF: [7, 0], handB: [5, 1], weapon: { draw: 1 } },
      ],
      attack: [
        { lean: 0, handF: [7, 0], handB: [0, 3], weapon: { draw: 0 } },
        { lean: 1, handF: [6, 1], handB: [-2, 4], weapon: { draw: 0 } },
        { lean: 0, handF: [5, 2], handB: [-2, 4], weapon: { draw: 0 } },
      ],
    },
  };
})();

// ---------------------------------------------------------------------------------------
// Crypt brute ("dungeon-brute"): tank with a spiked club.
// ---------------------------------------------------------------------------------------
const BRUTE = (() => {
  const plate = rgb("#767d8c");
  const pal = {
    plate, plateShade: shade(plate, 0.68), plateLight: shade(plate, 1.28), dark: rgb("#2a2d38"), rust: rgb("#8d4b33"), glow: rgb("#ff9c2e"),
    horn: rgb("#d8cfae"), cloth: rgb("#4a3235"), leg: rgb("#565c6a"), legShade: rgb("#3f4452"), limb: rgb("#6b7280"), limbShade: rgb("#4a505e"),
    boot: rgb("#2e313c"), hand: rgb("#8a6a52"), wood: rgb("#6f4a2a"), iron: rgb("#5d6270"),
  };
  return {
    key: "dungeon-brute", size: [44, 40], legLen: 8, legW: 3, armW: 3, footW: 4, torsoW: 12, torsoH: 10, headW: 8, headH: 7, shoulderDy: 2,
    pal, weaponBehindArm: false,
    torso(buf, x, y, w, h, p) {
      buf.rect(x, y, w, h, p.plate);
      buf.rect(x, y, 2, h, p.plateShade); buf.rect(x + 3, y + 2, w - 5, 4, p.plateLight);
      buf.rect(x + 3, y + 6, w - 5, 1, p.plateShade);
      buf.rect(x, y + h - 3, w, 2, p.dark); buf.rect(x + w / 2 - 1, y + h - 3, 3, 2, p.rust); // belt + buckle
      buf.rect(x + 1, y + h - 1, w - 2, 1, p.cloth);
      buf.rect(x - 1, y, 4, 3, p.plateLight); buf.rect(x + w - 3, y, 4, 3, p.plateLight); // pauldrons
      buf.set(x + 4, y + 3, rgb("#e0e4ec")); buf.set(x + w - 3, y + 3, rgb("#e0e4ec"));
    },
    head(buf, x, y, w, h, p) {
      buf.rect(x, y + 1, w, h - 1, p.plate); buf.rect(x + 1, y, w - 2, 1, p.plateLight);
      buf.rect(x, y + 1, 2, h - 1, p.plateShade);
      buf.rect(x + 2, y + 3, w - 2, 2, p.dark); buf.rect(x + w - 4, y + 3, 3, 1, p.glow); // visor + glowing eyes
      buf.rect(x + 2, y + h - 2, w - 3, 1, p.plateShade);
      buf.set(x, y, p.horn); buf.set(x - 1, y - 1, p.horn); buf.set(x - 2, y - 2, p.horn);
      buf.set(x + w - 1, y, p.horn); buf.set(x + w, y - 1, p.horn); buf.set(x + w + 1, y - 2, p.horn);
    },
    weapon(buf, hand, _back, pose, p) {
      const w = pose.weapon;
      const tip = weaponLine(buf, hand, w.ang, w.len, p.wood, 2);
      buf.ellipse(tip[0], tip[1], 3, 3, p.iron);
      buf.ellipse(tip[0] - 1, tip[1] - 1, 1, 1, p.plateLight);
      for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [3, 3], [-3, -3]]) buf.set(tip[0] + dx, tip[1] + dy, p.plateLight);
    },
    lying(buf, cx, fy, variant) {
      const p = pal, y = fy - 1;
      buf.rect(cx - 10, y - 5, 8, 6, p.plate); buf.rect(cx - 6, y - 3, 4, 1, p.glow); buf.set(cx - 11, y - 6, p.horn);
      buf.rect(cx - 2, y - 5, 10, 7, p.plate); buf.rect(cx - 2, y - 5, 10, 2, p.plateLight); buf.rect(cx + 2, y - 1, 4, 2, p.dark);
      buf.rect(cx + 8, y - 3, 6, 4, p.leg); buf.rect(cx + 13, y - 3, 2, 4, p.boot);
      buf.ellipse(cx - 12 + variant * 2, y + 1, 3, 2, p.iron);
      buf.line(cx - 9 + variant * 2, y + 1, cx - 3, y + 1, p.wood, 2);
    },
    moves: {
      swing: 1, idleHand: [3, 4], idleWeapon: { ang: 0.4, len: 11 },
      windup: [
        { lean: -1, handF: [1, -2], handB: [-3, 3], weapon: { ang: -2.0 } },
        { lean: -3, squat: 1, handF: [-2, -7], handB: [-4, 1], weapon: { ang: -2.35 } },
        { lean: -4, squat: 1, handF: [-3, -9], handB: [-4, 0], weapon: { ang: -2.5 } },
      ],
      attack: [
        { lean: 3, squat: 2, handF: [7, -3], handB: [-1, 3], weapon: { ang: -0.5 } },
        { lean: 4, squat: 3, handF: [9, 3], handB: [1, 5], weapon: { ang: 1.0 }, footF: [4, 0], footB: [-3, 0] },
        { lean: 2, squat: 1, handF: [6, 4], handB: [-2, 5], weapon: { ang: 1.15 } },
      ],
    },
  };
})();

// ---------------------------------------------------------------------------------------
// Player hero (blue tunic, tan face, dark cap — matches the inventory portrait colours).
// One sprite set per weapon, so the held item always matches the selected weapon.
// ---------------------------------------------------------------------------------------
function playerSpec(weapon) {
  const tunic = rgb("#547dbd");
  const pal = {
    tunic, tunicShade: rgb("#3b5c91"), tunicLight: rgb("#7aa3df"), skin: rgb("#d5b17b"), skinShade: rgb("#b48d5a"), cap: rgb("#20283a"),
    capLight: rgb("#34405b"), scarf: rgb("#d4663a"), belt: rgb("#5a3b22"), buckle: rgb("#e0b84a"),
    leg: rgb("#1c2437"), legShade: rgb("#121827"), limb: tunic, limbShade: rgb("#3b5c91"), boot: rgb("#3a2a1c"), hand: rgb("#d5b17b"),
    steel: rgb("#d4dbe6"), steelShade: rgb("#8d98ab"), hilt: rgb("#6b4a2b"), wood: rgb("#9a6a35"), string: rgb("#efe7cc"), shaft: rgb("#d9c79a"),
    tip: rgb("#dde3ec"), fletch: rgb("#d2503c"), orb: rgb("#ffa43a"), orbLight: rgb("#fff1b0"), staff: rgb("#7b5230"),
  };
  const swordMoves = {
    swing: 2, idleHand: [3, 3], idleWeapon: { ang: 0.7, len: 9 },
    windup: [
      { lean: -1, handF: [0, -3], handB: [-3, 3], weapon: { ang: -2.2 } },
      { lean: -2, squat: 1, handF: [-1, -6], handB: [-3, 2], weapon: { ang: -2.0 } },
      { lean: -2, squat: 1, handF: [-1, -7], handB: [-3, 2], weapon: { ang: -1.85 } },
    ],
    attack: [
      { lean: 2, squat: 1, handF: [6, -2], handB: [-1, 3], weapon: { ang: -0.7 } },
      { lean: 3, squat: 2, handF: [8, 2], handB: [0, 4], weapon: { ang: 0.7 }, footF: [4, 0], footB: [-3, 0] },
      { lean: 1, handF: [5, 3], handB: [-2, 4], weapon: { ang: 1.0 } },
    ],
    extra: {
      dash: [{ lean: 4, squat: 3, bob: 1, headDx: 1, headDy: 1, handF: [-3, 3], handB: [-5, 3], footF: [6, 0], footB: [-5, 0], weapon: { ang: 2.6 } }],
    },
  };
  const bowMoves = {
    swing: 2, idleHand: [5, 2], idleWeapon: { ang: 0, len: 0, draw: 0 },
    windup: swordMoves.windup.map((_, i) => ({ lean: -1, handF: [6 + (i > 0 ? 1 : 0), 1 - (i > 0 ? 1 : 0)], handB: [3 + i, 2 - (i > 0 ? 1 : 0)], weapon: { draw: [0.5, 0.8, 1][i] } })),
    attack: [
      { lean: 0, handF: [7, 0], handB: [0, 3], weapon: { draw: 0 } },
      { lean: 1, handF: [6, 1], handB: [-2, 4], weapon: { draw: 0 } },
      { lean: 0, handF: [5, 2], handB: [-2, 4], weapon: { draw: 0 } },
    ],
    extra: {
      shoot: [
        { lean: 0, handF: [7, 0], handB: [4, 1], weapon: { draw: 1 } },
        { lean: 0, handF: [7, 0], handB: [0, 3], weapon: { draw: 0 } },
        { lean: 1, handF: [6, 1], handB: [-2, 4], weapon: { draw: 0 } },
      ],
      dash: swordMoves.extra.dash,
    },
  };
  const staffMoves = {
    swing: 2, idleHand: [3, 2], idleWeapon: { ang: -1.35, len: 11, glow: 0.3 },
    windup: swordMoves.windup.map((_, i) => ({ lean: -1, handF: [4 + i, 0 - i], handB: [-2, 3], weapon: { ang: -1.2 - i * 0.1, glow: 0.5 + i * 0.25 } })),
    attack: [
      { lean: 2, handF: [7, 0], handB: [-1, 3], weapon: { ang: -0.8, glow: 1 } },
      { lean: 2, handF: [6, 1], handB: [-1, 4], weapon: { ang: -1.0, glow: 0.7 } },
      { lean: 1, handF: [4, 2], handB: [-2, 4], weapon: { ang: -1.3, glow: 0.4 } },
    ],
    extra: {
      cast: [
        { lean: 2, handF: [8, -1], handB: [-1, 3], weapon: { ang: -0.6, glow: 1 } },
        { lean: 2, handF: [7, 0], handB: [-1, 3], weapon: { ang: -0.9, glow: 0.8 } },
        { lean: 1, handF: [5, 2], handB: [-2, 4], weapon: { ang: -1.25, glow: 0.4 } },
      ],
      dash: swordMoves.extra.dash,
    },
  };
  const moves = weapon === "bow" ? bowMoves : weapon === "fireball" ? staffMoves : swordMoves;
  return {
    key: "player-" + weapon, size: [32, 32], legLen: 7, legW: 2, armW: 2, footW: 3, torsoW: 7, torsoH: 7, headW: 7, headH: 7, shoulderDy: 1,
    pal, moves,
    torso(buf, x, y, w, h, p) {
      buf.rect(x, y, w, h, p.tunic);
      buf.rect(x, y, 1, h, p.tunicShade); buf.rect(x + w - 2, y + 1, 1, h - 3, p.tunicLight);
      buf.rect(x, y + h - 2, w, 1, p.belt); buf.set(x + 3, y + h - 2, p.buckle);
      buf.rect(x, y + h - 1, w, 1, p.tunicShade);
      buf.rect(x, y, w, 1, p.scarf); buf.rect(x - 1, y + 1, 2, 1, p.scarf);
    },
    head(buf, x, y, w, h, p) {
      buf.rect(x + 1, y + 1, w - 1, h - 1, p.skin);
      buf.rect(x + 1, y + h - 1, w - 1, 1, p.skinShade);
      buf.rect(x, y, w, 3, p.cap); buf.rect(x, y, 3, h - 1, p.cap); // cap + hair at back
      buf.rect(x + w - 3, y + 1, 2, 1, p.capLight);
      buf.rect(x + w - 3, y + 3, 1, 2, p.cap); // eye
      buf.set(x + w - 1, y + h - 3, p.skinShade);
    },
    weapon(buf, hand, back, pose, p) {
      const w = pose.weapon;
      if (weapon === "bow") return drawBow(buf, hand, back, pose, p);
      if (weapon === "fireball") {
        const tip = weaponLine(buf, hand, w.ang, w.len, p.staff, 1);
        const glow = w.glow || 0;
        buf.ellipse(tip[0], tip[1], 1 + (glow > 0.6 ? 1 : 0), 1 + (glow > 0.6 ? 1 : 0), p.orb);
        buf.set(tip[0], tip[1], p.orbLight);
        if (glow > 0.8) { buf.set(tip[0] + 2, tip[1], p.orbLight); buf.set(tip[0] - 2, tip[1], p.orb); buf.set(tip[0], tip[1] - 2, p.orb); }
        return null;
      }
      const tip = weaponLine(buf, hand, w.ang, w.len, p.steel, 1);
      buf.set(tip[0] - Math.cos(w.ang), tip[1] - Math.sin(w.ang), p.steelShade);
      const perp = w.ang + Math.PI / 2;
      const g = [hand[0] + Math.cos(w.ang) * 2, hand[1] + Math.sin(w.ang) * 2];
      buf.line(g[0] - Math.cos(perp) * 2, g[1] - Math.sin(perp) * 2, g[0] + Math.cos(perp) * 2, g[1] + Math.sin(perp) * 2, p.hilt, 1);
      return null;
    },
    lying(buf, cx, fy, variant) {
      const p = pal, y = fy - 1;
      buf.rect(cx - 7, y - 3, 6, 4, p.skin); buf.rect(cx - 7, y - 4, 6, 2, p.cap); buf.rect(cx - 8, y - 3, 2, 3, p.cap);
      buf.rect(cx - 1, y - 3, 7, 4, p.tunic); buf.rect(cx - 1, y - 3, 7, 1, p.scarf); buf.rect(cx + 3, y, 2, 1, p.belt);
      buf.rect(cx + 6, y - 2, 5, 3, p.leg); buf.rect(cx + 10, y - 2, 2, 3, p.boot);
      buf.line(cx - 6 + variant, y + 2, cx + 1 + variant, y + 2, weapon === "bow" ? p.wood : p.steel, 1);
    },
  };
}

const SPECS = {
  "dungeon-stalker": SKELETON,
  "dungeon-archer": GOBLIN,
  "dungeon-brute": BRUTE,
  "player-sword": playerSpec("sword"),
  "player-bow": playerSpec("bow"),
  "player-fireball": playerSpec("fireball"),
};

export const SPRITE_KEYS = Object.freeze(Object.keys(SPECS));
const cache = new Map();

// Returns { key, width, height, anchor:{x,y}, animations:{ name: PixelBuffer[] } }.
export function getCharacterSprites(key) {
  if (cache.has(key)) return cache.get(key);
  const spec = SPECS[key];
  if (!spec) throw new RangeError("Unknown sprite set: " + key);
  const poses = buildAnimations(spec);
  const animations = {};
  for (const [name, list] of Object.entries(poses)) animations[name] = list.map(pose => drawRig(spec, pose));
  const [width, height] = spec.size;
  const sprites = { key, width, height, anchor: { x: Math.floor(width * 0.42), y: height - 3 }, animations };
  cache.set(key, sprites);
  return sprites;
}
