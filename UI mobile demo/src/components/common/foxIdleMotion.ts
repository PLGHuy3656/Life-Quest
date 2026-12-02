// Idle motion and tuning ported from the Web Fox runtime (FoxIdleVariation, foxMath, foxContract).
import { Bone, Euler, Mesh, MathUtils, Object3D, Quaternion, Vector3 } from 'three';

/** Frame-rate independent exponential smoothing toward a target. */
export const smooth = (cur: number, tgt: number, rate: number, dt: number) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));

/** Attack / hold / release envelope with smootherstep edges. */
export function envelope(u: number, attack: number, hold: number, release: number) {
  if (u < attack) return MathUtils.smootherstep(u, 0, attack);
  if (u < attack + hold) return 1;
  if (u < attack + hold + release) return 1 - MathUtils.smootherstep(u, attack + hold, attack + hold + release);
  return 0;
}

/** Small deterministic PRNG (seedable idle variation and tests). */
export function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Additive bone rotations expressed in the character's root frame, applied after the mixer.
 * Allocation-free (shared temporaries); identical maths to the approved E2 viewer.
 */
export class FoxBoneOps {
  private rq = new Quaternion();
  private rqInv = new Quaternion();
  private dW = new Quaternion();
  private qW = new Quaternion();
  private pW = new Quaternion();
  private e = new Euler();
  private axis = new Vector3();

  constructor(private root: Object3D) {}

  private rootQuat() { this.root.getWorldQuaternion(this.rq); this.rqInv.copy(this.rq).invert(); }

  private applyWorldDelta(bone: Bone) {
    bone.getWorldQuaternion(this.qW);
    (bone.parent as Object3D).getWorldQuaternion(this.pW);
    bone.quaternion.copy(this.pW.invert().multiply(this.dW.multiply(this.qW)));
    bone.updateMatrixWorld(true);
  }

  /** Yaw (left/right) and pitch (up) in degrees, around the root's up / right axes. */
  addRootRot(bone: Bone, yawDeg: number, pitchUpDeg: number) {
    this.rootQuat();
    this.e.set(MathUtils.degToRad(-pitchUpDeg), MathUtils.degToRad(yawDeg), 0, 'YXZ');
    this.dW.setFromEuler(this.e);
    this.dW.premultiply(this.rq).multiply(this.rqInv);
    this.applyWorldDelta(bone);
  }

  /** Rotation about an armature (Blender) axis in the root frame: X→X, Y→−Z, Z→Y (glTF Y-up). */
  addLocal(bone: Bone, axisBlender: 'x' | 'y' | 'z', deg: number) {
    this.rootQuat();
    if (axisBlender === 'x') this.axis.set(1, 0, 0); else if (axisBlender === 'y') this.axis.set(0, 0, -1); else this.axis.set(0, 1, 0);
    this.axis.applyQuaternion(this.rq);
    this.dW.setFromAxisAngle(this.axis, MathUtils.degToRad(deg));
    this.applyWorldDelta(bone);
  }
}

const IDLE_VARIATION = {
  seedDefault: 7,
  idleTimeScale: { min: 0.94, max: 1.06 },
  events: {
    blink: { intervalS: [3.5, 7.5], doubleChance: 0.25, durationS: 0.24 },
    ear_twitch: { intervalS: [7.0, 14.0], durationS: 0.32, forwardDeg: 12, outDeg: 6 },
    glance: { intervalS: [10.0, 20.0], durationS: [1.4, 2.4], yawDeg: 8, rollDeg: 4 },
    tail_flick: { intervalS: [6.0, 12.0], durationS: 0.6, amplitudeDeg: 10 },
  },
} as const;
type IdleEventType = keyof typeof IDLE_VARIATION.events;

// Idle variation layer: small seeded procedural events on top of the 6 s idle clip (blink, ear
// twitch, glance, tail flick, tempo drift). Runtime logic instead of a longer clip.
// It never competes with anything important: the gate closes (with a 0.25 s fade) whenever idle is
// not the dominant base, a one-shot is playing or queued, the pointer hovers / holds the fox, or
// the companion is resting / in reduced-motion mode.

export interface FoxIdleGate { idleWeight: number; oneShotWeight: number; oneShotActive: boolean; hovering: boolean; pointerDown: boolean; tracking: boolean; idleTime: number }
interface ActiveEv { type: IdleEventType; t0: number; dur: number; side: number; double?: boolean }

export class FoxIdleVariation {
  enabled = true;
  private w = 0; private t = 0; private lastIdleTime = 0;
  private next = {} as Record<IdleEventType, number>;
  private active: ActiveEv[] = [];
  private rand: () => number;
  /** Idle clip time scale for the current loop (re-drawn whenever the idle clip wraps). */
  tempo = 1;

  constructor(private ops: FoxBoneOps, private B: Record<string, Bone>, private eyes: Mesh[], seed: number = IDLE_VARIATION.seedDefault) {
    this.rand = mulberry32(seed);
    for (const k of Object.keys(IDLE_VARIATION.events) as IdleEventType[]) this.schedule(k);
  }

  private rr(a: number, b: number) { return a + (b - a) * this.rand(); }
  private schedule(type: IdleEventType) { const [a, b] = IDLE_VARIATION.events[type].intervalS; this.next[type] = this.t + this.rr(a, b); }

  update(dt: number, g: FoxIdleGate) {
    const open = this.enabled && g.idleWeight > 0.9 && !g.oneShotActive && !g.hovering && !g.pointerDown ? 1 : 0;
    this.w = smooth(this.w, open * (1 - g.oneShotWeight), 12, dt);
    this.t += dt;
    if (g.idleTime < this.lastIdleTime - 1) {   // the idle clip wrapped
      this.tempo = this.rr(IDLE_VARIATION.idleTimeScale.min, IDLE_VARIATION.idleTimeScale.max);
    }
    this.lastIdleTime = g.idleTime;
    if (!this.enabled) this.tempo = 1;
    for (const type of Object.keys(IDLE_VARIATION.events) as IdleEventType[]) {
      if (this.t < this.next[type]) continue;
      this.schedule(type);
      if (!open || this.w < 0.5) continue;                   // gate closed (or still fading in): skip, do not queue
      if (type === 'glance' && g.tracking) continue;          // the cursor already gives the fox something to look at
      const e = IDLE_VARIATION.events[type];
      const dur = Array.isArray(e.durationS) ? this.rr(e.durationS[0], e.durationS[1]) : (e.durationS as number);
      const ev: ActiveEv = { type, t0: this.t, dur, side: this.rand() < 0.5 ? -1 : 1 };
      if (type === 'blink' && this.rand() < IDLE_VARIATION.events.blink.doubleChance) ev.double = true;
      this.active.push(ev);
    }
    this.active = this.active.filter(ev => this.t - ev.t0 < ev.dur + (ev.double ? 0.3 : 0));
    const w = this.w; if (w < 1e-3) return;
    const B = this.B, ops = this.ops;
    for (const ev of this.active) {
      const u = this.t - ev.t0;
      if (ev.type === 'ear_twitch') {
        const E = IDLE_VARIATION.events.ear_twitch;
        const k = u < 0.06 ? u / 0.06 : u < 0.14 ? 1 - (1.25 * (u - 0.06)) / 0.08 : -0.25 * (1 - Math.min(1, (u - 0.14) / 0.18));
        const b = B[ev.side < 0 ? 'EAR_R_01' : 'EAR_L_01'];
        ops.addLocal(b, 'x', E.forwardDeg * k * w); ops.addLocal(b, 'y', (ev.side < 0 ? -1 : 1) * E.outDeg * k * w);
      } else if (ev.type === 'glance') {
        const E = IDLE_VARIATION.events.glance, k = envelope(u, 0.4, ev.dur - 0.9, 0.5);
        ops.addRootRot(B.NECK, ev.side * E.yawDeg * k * w, 0); ops.addLocal(B.NECK, 'y', ev.side * E.rollDeg * k * w);
      } else if (ev.type === 'tail_flick') {
        const E = IDLE_VARIATION.events.tail_flick, k = Math.sin(Math.PI * Math.min(1, u / ev.dur));
        for (let i = 1; i <= 4; i++) ops.addLocal(B['TAIL_0' + i], 'y', E.amplitudeDeg * k * w * Math.sin(u * 16 - i * 0.7) * (i === 1 ? 0.35 : 0.22) * 2.2);
      }
    }
  }

  /** Runs after the face layer: adds the idle blink unless an expression hides the eyes. */
  applyBlink(faceOverride: number) {
    if (this.w < 1e-3 || faceOverride > 0.5) return;
    const d = IDLE_VARIATION.events.blink.durationS;
    const one = (x: number) => (x < 0 || x > d ? 0 : x < d * 0.3 ? x / (d * 0.3) : x < d * 0.45 ? 1 : 1 - (x - d * 0.45) / (d * 0.55));
    let b = 0;
    for (const ev of this.active) if (ev.type === 'blink') { const u = this.t - ev.t0; b = Math.max(b, one(u), ev.double ? one(u - d - 0.05) : 0); }
    if (b <= 0) return;
    for (const m of this.eyes) {
      const D = m.morphTargetDictionary!, inf = m.morphTargetInfluences!;
      if ((inf[D.hide] ?? 0) > 0.5) continue;
      inf[D.Blink] = Math.max(inf[D.Blink], b * this.w);
    }
  }

}
