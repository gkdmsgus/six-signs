// 주제 하나를 영상 하나로. 미리 보기와 저장이 같은 그림과 같은 소리를 쓴다.
import { paint } from "./paint.ts";
import { direct, readTime, schedule, type Plan } from "./plan.ts";
import { mix, SR } from "./sound.ts";
import { frame, init, overflowed } from "./stage.js";
import type { Topic } from "./story.ts";

export type Film = { plan: Plan; pcm: Float32Array };
/** voices: 대본 줄마다 녹음한 목소리. 없으면 읽을 시간만큼 자막이 머문다 */
export async function shoot(topic: Topic, mine = "", voices: Float32Array[] | null = null): Promise<Film> {
  const d = direct(topic, mine), durs = d.cues.map((c, i) => (voices?.[i]?.length ? voices[i].length / SR : readTime(c)));
  const plan = schedule(d, durs), drums = plan.sfx.filter((e) => e.type === "roll").map((e): [number, number] => [e.t, e.t + (e.len ?? 0.6)]);
  const talk = voices ? plan.scenes.flatMap((s, i) => (voices[i]?.length ? [{ at: s.v0, pcm: voices[i] }] : [])) : [];
  const pcm = mix(plan.dur, talk, plan.sfx, { key: Math.floor(plan.drift / 60) - 2, bpm: 96 + Math.floor(plan.drift / 18), bed: true, stops: drums });
  await init(plan);
  return { plan, pcm };
}
export const draw = (g: CanvasRenderingContext2D, t: number) => paint(g, frame(t));
export { overflowed };

const sound = (ctx: BaseAudioContext, pcm: Float32Array) => { const b = ctx.createBuffer(1, pcm.length, SR); b.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0); return b; };

/** 미리 보기. 소리와 그림을 같은 시계에 맞춘다 */
export class Player {
  private ctx: AudioContext | null = null; private node: AudioBufferSourceNode | null = null; private raf = 0; private began = 0;
  film: Film | null = null; muted = true; onend = () => {};
  private g: CanvasRenderingContext2D;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  still(t: number) { this.stop(); if (this.film) draw(this.g, t); }
  play(loud: boolean) {
    const f = this.film; if (!f) return; this.stop(); this.muted = !loud;
    if (loud) { this.ctx ??= new AudioContext(); void this.ctx.resume(); this.node = new AudioBufferSourceNode(this.ctx, { buffer: sound(this.ctx, f.pcm) }); this.node.connect(this.ctx.destination); this.node.start(); }
    this.began = performance.now();
    const tick = () => { const t = (performance.now() - this.began) / 1000; if (t >= f.plan.dur) { this.stop(); this.onend(); return; } draw(this.g, t); this.raf = requestAnimationFrame(tick); };
    tick();
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; try { this.node?.stop(); } catch { /* 이미 끝난 소리 */ } this.node = null; }
  get playing() { return this.raf !== 0; }
}

export type Saved = { blob: Blob; ext: "mp4" | "webm" };
export class Cancelled extends Error {}
/** 영상 파일로 만든다. 빠른 길(WebCodecs)이 없으면 재생하면서 녹화한다 */
export async function save(f: Film, step: (k: number, slow: boolean) => void, stop: { now: boolean }): Promise<Saved> {
  const { plan, pcm } = f, canvas = document.createElement("canvas"), total = Math.round(plan.dur * plan.fps);
  const size = (w: number) => { canvas.width = w; canvas.height = (w * 16) / 9; };
  const check = () => { if (stop.now) throw new Cancelled(); };
  const { AudioBufferSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output } = await import("mediabunny");
  const wide = "VideoEncoder" in window && "AudioEncoder" in window && (await canEncodeAudio("aac", { numberOfChannels: 1, sampleRate: SR, bitrate: 128_000 })) ? ((await canEncodeVideo("avc", { width: 1080, height: 1920, bitrate: 7_000_000 })) ? 1080 : (await canEncodeVideo("avc", { width: 720, height: 1280, bitrate: 4_000_000 })) ? 720 : 0) : 0;
  if (wide) {
    size(wide); const g = canvas.getContext("2d", { alpha: false })!, out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const v = new CanvasSource(canvas, { codec: "avc", bitrate: wide === 1080 ? 7_000_000 : 4_000_000, keyFrameInterval: 2 }), a = new AudioBufferSource({ codec: "aac", bitrate: 128_000 });
    out.addVideoTrack(v, { frameRate: plan.fps }); out.addAudioTrack(a);
    try {
      await out.start(); await a.add(sound(new OfflineAudioContext(1, 1, SR), pcm)); a.close();
      for (let i = 0; i < total; i++) { check(); draw(g, i / plan.fps); await v.add(i / plan.fps, 1 / plan.fps); if (i % 6 === 0) { step(i / total, false); await new Promise((r) => setTimeout(r)); } }
      v.close(); await out.finalize(); return { blob: new Blob([out.target.buffer!], { type: "video/mp4" }), ext: "mp4" };
    } catch (e) { await out.cancel().catch(() => {}); throw e; }
  }
  // 느린 길: 영상 길이만큼 걸린다
  const type = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((x) => window.MediaRecorder?.isTypeSupported(x));
  if (!type || !canvas.captureStream) throw new Error("이 브라우저는 영상 저장을 지원하지 않습니다. 크롬이나 사파리 최신판에서 열어 주세요.");
  size(720); const g = canvas.getContext("2d", { alpha: false })!; draw(g, 0);
  const ctx = new AudioContext(), to = ctx.createMediaStreamDestination(), node = new AudioBufferSourceNode(ctx, { buffer: sound(ctx, pcm) }), parts: Blob[] = []; node.connect(to);
  const rec = new MediaRecorder(new MediaStream([...canvas.captureStream(plan.fps).getTracks(), ...to.stream.getTracks()]), { mimeType: type, videoBitsPerSecond: 5_000_000 });
  try {
    await ctx.resume(); rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const done = new Promise<void>((ok, no) => { rec.onstop = () => ok(); rec.onerror = () => no(new Error("녹화가 도중에 멈췄습니다.")); });
    rec.start(1000); node.start(); const t0 = performance.now();
    await new Promise<void>((ok) => { const timer = setInterval(() => { const t = (performance.now() - t0) / 1000; if (stop.now || t >= plan.dur) { clearInterval(timer); ok(); return; } draw(g, t); step(t / plan.dur, true); }, 1000 / plan.fps); });
    rec.stop(); await done; check();
    return { blob: new Blob(parts, { type: type.split(";")[0] }), ext: type.includes("mp4") ? "mp4" : "webm" };
  } finally { node.disconnect(); void ctx.close(); }
}

/** 한 번에 녹음하고, 줄을 넘긴 때마다 잘라 준다 */
export class Mic {
  private stream!: MediaStream; private rec!: MediaRecorder; private parts: Blob[] = []; private cuts: number[] = []; private t0 = 0;
  async open() { if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error("이 브라우저에서는 녹음할 수 없습니다."); this.stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: false } }); }
  start() { this.parts = []; this.cuts = []; this.rec = new MediaRecorder(this.stream); this.rec.ondataavailable = (e) => { if (e.data.size) this.parts.push(e.data); }; this.rec.start(); this.t0 = performance.now(); }
  next() { this.cuts.push((performance.now() - this.t0) / 1000); }
  close() { if (this.rec?.state === "recording") { this.rec.onstop = null; this.rec.stop(); } this.stream?.getTracks().forEach((t) => t.stop()); }
  async finish(): Promise<Float32Array[]> {
    this.next(); const over = new Promise((r) => (this.rec.onstop = r)); this.rec.stop(); await over; this.close();
    const ctx = new OfflineAudioContext(1, 1, SR), b = await ctx.decodeAudioData(await new Blob(this.parts, { type: this.rec.mimeType }).arrayBuffer());
    const x = b.getChannelData(0), { tidy } = await import("./sound.ts"); let from = 0;
    return this.cuts.map((c) => { const to = Math.min(x.length, Math.round(c * SR)), cut = tidy(x.slice(from, to)); from = to; return cut; });
  }
}
