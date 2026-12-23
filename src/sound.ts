// 효과음은 전부 사인파와 잡음으로 만든다. 남의 음원을 쓰지 않는다.
import type { Sfx } from "./plan.ts";
export const SR = 44100;
// ── 효과음. 전부 사인파와 잡음으로 직접 만든다 ──
const TAU = Math.PI * 2, semi = (n: number) => 2 ** (n / 12), SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
type Voice = (t: number) => number;
function tone(len: number, fn: Voice): Float32Array { const out = new Float32Array(Math.round(len * SR)); for (let i = 0; i < out.length; i++) out[i] = fn(i / SR); return out; }
let seed = 7; const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const pluck = (f: number, len: number, soft = 6) => tone(len, (t) => Math.exp(-t * soft) * (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 14)) * Math.min(1, t * 400));
const glide = (f0: number, f1: number, len: number, decay: number) => { let ph = 0; return tone(len, (t) => { ph += (TAU * (f1 + (f0 - f1) * Math.exp(-t * 38))) / SR; return Math.sin(ph) * Math.exp(-t * decay) * Math.min(1, t * 600); }); };
function add(a: Float32Array, b: Float32Array, at = 0, g = 1) { const o = Math.round(at * SR); for (let i = 0; i < b.length && o + i < a.length; i++) a[o + i] += b[i] * g; return a; }
function make(e: Sfx): [Float32Array, number] {
  const p = e.p ?? 0;
  switch (e.type) {
    case "pop": return [glide(880 * semi(SCALE[p % 10]) * 0.5, 300 * semi(SCALE[p % 10]) * 0.5, 0.16, 26), 0.5]; // 팻말 뽁
    case "empty": return [glide(190, 120, 0.28, 11), 0.42];
    case "odd": { const a = glide(360, 150, 0.5, 6); return [add(a, pluck(233, 0.5, 5), 0.02, 0.5), 0.55]; }
    case "roll": { const len = Math.max(0.2, e.len ?? 0.6), a = new Float32Array(Math.round(len * SR)); for (let t = 0; t < len; t += 0.055) add(a, tone(0.04, (u) => noise() * Math.exp(-u * 90)), t, 0.25 + 0.6 * (t / len)); return [a, 0.2]; }
    case "tick": return [pluck(660 * semi(SCALE[p % 10]), 0.22, 16), 0.3]; // 표 쌓임
    case "tada": { const a = new Float32Array(Math.round(0.9 * SR)); [0, 4, 7, 12].forEach((s, k) => add(a, pluck(523.25 * semi(s), 0.8, 4), k * 0.055, 0.5)); return [a, 0.34]; }
    case "hm": { const a = new Float32Array(Math.round(0.7 * SR)); add(a, pluck(392, 0.5, 6), 0, 0.6); add(a, pluck(370, 0.5, 6), 0.16, 0.6); return [a, 0.36]; }
    case "sting": { const a = tone(0.5, (t) => noise() * 0.25 * (t / 0.5) ** 3 * Math.sin(TAU * (300 + 2400 * t) * t * 0.2)); const o = new Float32Array(Math.round(1.1 * SR)); add(o, a); add(o, glide(220, 110, 0.6, 5), 0.42, 0.9); add(o, pluck(466.16, 0.6, 5), 0.44, 0.35); return [o, 0.45]; } // 반전
    case "flip": return [tone(0.22, (t) => noise() * 0.5 * Math.sin((Math.PI * t) / 0.22) ** 2 * (0.4 + 0.6 * Math.sin(TAU * (p ? 900 - 1800 * t : 500 + 1800 * t) * t))), 0.2];
    case "card": { const a = new Float32Array(Math.round(0.5 * SR)); add(a, pluck(784, 0.4, 8), 0, 0.6); add(a, pluck(1046.5, 0.4, 8), 0.07, 0.5); return [a, 0.28]; }
    case "chime": { const a = new Float32Array(Math.round(1.4 * SR)); [0, 7, 12, 16].forEach((s, k) => add(a, pluck(392 * semi(s), 1.2, 3), k * 0.09, 0.45)); return [a, 0.3]; }
    case "hop": { const a = new Float32Array(Math.round(0.6 * SR)); for (let k = 0; k < 6; k++) add(a, glide(500 * semi(SCALE[k]), 260 * semi(SCALE[k]), 0.1, 30), k * 0.07, 0.5); return [a, 0.3]; }
  }
}
/** 아주 작게 깔리는 통통 소리. 직접 지은 다섯 음 가락이고 주제마다 빠르기와 음이 다르다 */
function bed(dur: number, key: number, bpm: number, stops: [number, number][]): Float32Array {
  const out = new Float32Array(Math.round(dur * SR)), beat = 60 / bpm, line = [0, 2, 4, 2, 5, 4, 2, 1], base = 196 * semi(key);
  for (let n = 0, t = 0.3; t < dur - 0.7; n++, t += beat / 2) {
    if (stops.some(([a, b]) => t >= a && t < b)) continue; // 뜸 들이는 곳에서는 멈춘다
    const s = SCALE[(line[n % 8] + (Math.floor(n / 16) % 2 ? 1 : 0)) % 6], strong = n % 4 === 0;
    if (n % 2 === 0 || n % 8 === 5) add(out, pluck(base * semi(s) * 2, 0.5, 9), t, strong ? 1 : 0.6);
    if (strong) add(out, pluck(base * semi(n % 16 < 8 ? 0 : -5) * 0.5, 0.7, 5), t, 0.9);
  }
  return out;
}
export function mix(dur: number, voices: { at: number; pcm: Float32Array }[], sfx: Sfx[], opt: { key: number; bpm: number; bed: boolean; stops: [number, number][] }): Float32Array {
  const out = new Float32Array(Math.ceil(dur * SR));
  if (opt.bed) add(out, bed(dur, opt.key, opt.bpm, opt.stops), 0, 0.05);
  for (const e of sfx) { const [pcm, g] = make(e); add(out, pcm, Math.max(0, e.t), g); }
  for (const v of voices) add(out, v.pcm, v.at, 1);
  let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
  const g = Math.min(2, 0.89 / (peak || 1)), fade = SR * 0.4;
  for (let i = 0; i < out.length; i++) out[i] *= g * Math.min(1, (out.length - i) / fade);
  return out;
}

// ── 사람 목소리 ──
/** 앞뒤 무음을 자르고 긴 틈을 줄이고 크기를 맞춘다. 길이가 장면 시간을 정한다 */
export function tidy(x: Float32Array, pitch = 1): Float32Array {
  const quiet = 0.006, win = Math.round(SR * 0.01), loud: boolean[] = [];
  for (let i = 0; i < x.length; i += win) { let m = 0; for (let j = i; j < Math.min(x.length, i + win); j++) m = Math.max(m, Math.abs(x[j])); loud.push(m > quiet); }
  const first = loud.indexOf(true), last = loud.lastIndexOf(true); if (first < 0) return new Float32Array(0);
  const keep: number[] = []; let run = 0, cap = 0;
  for (let w = first; w <= last; w++) {
    if (loud[w]) { run = 0; keep.push(w); continue; }
    if (!run) { let len = 0; while (!loud[w + len]) len++; cap = len >= 60 ? 30 : len >= 40 ? 17 : 12; } // 무음이 길면 줄인다: 마침표 0.69초 → 0.30초, 쉼표 0.52초 → 0.17초
    if (run++ < cap) keep.push(w);
  }
  const cut = new Float32Array(keep.length * win);
  keep.forEach((w, k) => { const jump = k > 0 && keep[k - 1] !== w - 1; for (let j = 0; j < win; j++) cut[k * win + j] = (x[w * win + j] ?? 0) * (jump ? j / win : 1); }); // 이어 붙인 자리는 살짝 페이드
  const n = Math.floor(cut.length / pitch), out = new Float32Array(n); let sq = 0, peak = 0;
  for (let i = 0; i < n; i++) { const p = i * pitch, a = Math.floor(p), v = cut[a] + ((cut[a + 1] ?? cut[a]) - cut[a]) * (p - a); out[i] = v; sq += v * v; peak = Math.max(peak, Math.abs(v)); }
  // 크기를 문장마다 같게 맞추고, 튀는 꼭대기만 부드럽게 눌러 찌그러짐 없이 키운다
  const gain = Math.min(0.2 / Math.sqrt(sq / n || 1), 2.2 / (peak || 1)), knee = 0.5, room = 0.42;
  for (let i = 0; i < n; i++) { const v = out[i] * gain, a = Math.abs(v); out[i] = a <= knee ? v : Math.sign(v) * (knee + room * Math.tanh((a - knee) / room)); }
  const fade = Math.round(SR * 0.008); for (let i = 0; i < fade && i < n; i++) { out[i] *= i / fade; out[n - 1 - i] *= i / fade; }
  return out;
}
