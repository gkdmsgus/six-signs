// 빈손을 들었는지 알아본다. 카메라 화면은 이 기기 안에서만 보고, 어디로도 보내지 않는다.
// 손을 찾는 일은 MediaPipe(Apache-2.0)가 하고, 들었다 내렸다를 가리는 일은 Raise가, 엄지 판정을 굳히는 일은 Verdict가 한다. 모두 1080×1920 자리로 셈한다.
import type { Side } from "./beats.ts";

/** 손바닥 가운데 자리와, 손목에서 가운뎃손가락 쪽으로 기운 각도(도). 곧게 세우면 0. 엄지만 세우거나 내렸으면 thumb이 붙는다 */
export type Way = "up" | "down";
export type Hand = { x: number; y: number; tilt: number; thumb?: Way | null };
type Point = { x: number; y: number };

/** 손을 드는 곳은 화면 위쪽뿐이라 위쪽 네모 칸(1080×1080)만 본다. 같은 손이 두 배 크게 보여, 멀리 서도 찾는다 */
export const SEEN = 1080;
/** 손 마디 21개에서 손바닥 자리와 기울기를 얻는다. 점은 그 네모 칸 안의 0~1이고, 거울처럼 뒤집은 화면에서 잰 것이다 */
export function palm(p: Point[]): Hand | null {
  if (p.length < 18) return null;
  const at = [0, 5, 9, 13, 17].map((i) => p[i]), x = (at.reduce((n, q) => n + q.x, 0) / 5) * SEEN, y = (at.reduce((n, q) => n + q.y, 0) / 5) * SEEN;
  return { x, y, tilt: (Math.atan2(p[9].x - p[0].x, p[0].y - p[9].y) * 180) / Math.PI, thumb: thumb(p) };
}
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** 엄지만 세웠는지, 내렸는지. 네 손가락 중 셋 넘게 접혀 있고, 엄지 끝이 나머지 손가락 마디 모두보다 위(아래)로 튀어나와야 한다. 편 손과 그냥 쥔 주먹은 아니다 */
export function thumb(p: Point[]): Way | null {
  if (p.length < 21) return null; const size = far(p[0], p[9]); if (size < 0.02) return null;
  const folded = [[8, 6], [12, 10], [16, 14], [20, 18]].filter(([tip, mid]) => far(p[tip], p[0]) < far(p[mid], p[0]) * 1.1).length;
  if (folded < 3 || far(p[4], p[2]) < size * 0.45) return null;
  const ys = p.slice(5).map((q) => q.y), gap = size * 0.15;
  return p[4].y < Math.min(...ys) - gap ? "up" : p[4].y > Math.max(...ys) + gap ? "down" : null;
}

/** 턱 높이보다 위로 올려야 든 것이고, 가슴 아래로 내려야 내린 것이다. 말하면서 하는 손짓에는 넘어가지 않는다 */
export const UP = 880, DOWN = 1010;
const HOLD = 220, LOSE = 420; // 이만큼 이어져야 들었다고, 내렸다고 본다(ms). 한두 번 놓친 것은 넘긴다
export class Raise {
  up = false; at: Hand | null = null; private since = 0;
  /** 새로 잰 손을 넣는다. 방금 들었으면 "up", 방금 내렸으면 "down" */
  see(h: Hand | null, now: number): "up" | "down" | null {
    const high = !!h && h.y < (this.up ? DOWN : UP) && Math.abs(h.tilt) < 75; if (high) this.at = h;
    if (high === this.up) { this.since = now; return null; }
    if (now - this.since < (this.up ? LOSE : HOLD)) return null;
    this.up = high; this.since = now; return high ? "up" : "down";
  }
}

/** 엄지 판정. 같은 쪽으로 0.35초 이어져야 굳는다. 굳은 뒤에는 손을 한 번 내려야 다시 든 것으로 친다(엄지를 편 손으로 바꿔도 줄이 넘어가지 않는다) */
const SURE = 350, REST = 300;
export class Verdict {
  said: Way | null = null; private way: Way | null = null; private since = 0; private hold = false; private low = 0;
  /** 새로 잰 손을 넣는다. 판정이 굳거나 바뀐 순간에만 그 쪽을 돌려준다 */
  see(h: Hand | null, now: number): Way | null {
    if (this.hold) { if (h && h.y < DOWN) this.low = now; else if (now - this.low >= REST) this.hold = false; }
    const w = h?.thumb ?? null; if (w !== this.way) { this.way = w; this.since = now; return null; }
    if (!w || w === this.said || now - this.since < SURE) return null;
    this.said = w; this.hold = true; this.low = now; return w;
  }
  /** 이 손을 '손 들기'로 쳐도 되는지. 엄지를 내민 손과, 판정한 뒤 아직 내리지 않은 손은 아니다 */
  free(h: Hand | null): boolean { return !this.hold && !h?.thumb; }
}

const MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
export type Eye = { look(v: HTMLVideoElement, side: Side, now: number): Hand | null; close(): void };
/** 손을 찾는 도구를 받아 온다. 처음 한 번 12MB쯤 받고, 그다음부터는 브라우저에 남은 것을 쓴다 */
export async function open(): Promise<Eye> {
  const told = (globalThis as { handForTest?: Eye }).handForTest; if (told) return told; // 점검 스크립트는 손 자리를 직접 알려 준다
  const [{ HandLandmarker }, js, wasm] = await Promise.all([import("@mediapipe/tasks-vision"), import("@mediapipe/tasks-vision/vision_wasm_internal.js?url"), import("@mediapipe/tasks-vision/vision_wasm_internal.wasm?url")]);
  const files = { wasmLoaderPath: js.default, wasmBinaryPath: wasm.default };
  const make = (delegate: "GPU" | "CPU") => HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "VIDEO", numHands: 1 });
  // 화면에 보이는 그대로(가운데를 채우고, 앞 카메라는 거울처럼)에서 위쪽 네모 칸만 작게 옮긴다. 찾은 자리가 화면의 자리와 그대로 맞는다
  const N = 320, small = document.createElement("canvas"); small.width = small.height = N; const g = small.getContext("2d", { alpha: false })!; let last = 0;
  let found = await make("GPU").catch(() => make("CPU"));
  try { found.detectForVideo(small, ++last); } catch { found.close(); found = await make("CPU"); } // 그래픽 장치로 안 되는 기기는 느린 길로
  return {
    look(v, side, now) {
      const vw = v.videoWidth, vh = v.videoHeight; if (!vw) return null; const s = Math.max(1080 / vw, 1920 / vh), k = N / SEEN;
      g.setTransform(side === "me" ? -k : k, 0, 0, k, side === "me" ? N : 0, 0); g.drawImage(v, (1080 - vw * s) / 2, (1920 - vh * s) / 2, vw * s, vh * s);
      last = Math.max(last + 1, Math.round(now)); const p = found.detectForVideo(small, last).landmarks[0]; return p ? palm(p) : null;
    },
    close: () => found.close(),
  };
}
