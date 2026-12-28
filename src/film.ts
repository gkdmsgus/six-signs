// 주제 하나를 영상 하나로. 미리 보기와 저장이 같은 그림과 같은 소리를 쓴다.
import { paint } from "./paint.ts";
import { direct, readTime, schedule, type Plan } from "./plan.ts";
import { mix, SR } from "./sound.ts";
import { STAMP } from "./beats.ts";
import type { Show } from "./scene.ts";
import { frame, guest, init, overflowed, room } from "./stage.js";
import type { Topic } from "./story.ts";

/** svg(t)는 t초의 그림. cover는 표지로 멈출 때, end는 마지막 장면을 보여 줄 때 */
export type Film = { dur: number; fps: number; pcm: Float32Array; svg: (t: number) => string; cover: number; end: number; look: { bg: string; soft: string }; cues: { speak: string }[] };
/** voices: 대본 줄마다 녹음한 목소리. 없으면 읽을 시간만큼 자막이 머문다 */
export async function shoot(topic: Topic, mine = "", voices: Float32Array[] | null = null, pick: number | null = null, lead: string | null = null): Promise<Film & { plan: Plan }> {
  const d = direct(topic, mine, pick, lead), durs = d.cues.map((c, i) => (voices?.[i]?.length ? voices[i].length / SR : readTime(c)));
  const plan = schedule(d, durs), drums = plan.sfx.filter((e) => e.type === "roll").map((e): [number, number] => [e.t, e.t + (e.len ?? 0.6)]);
  const talk = voices ? plan.scenes.flatMap((s, i) => (voices[i]?.length ? [{ at: s.v0, pcm: voices[i] }] : [])) : [];
  const pcm = mix(plan.dur, talk, plan.sfx, { key: Math.floor(plan.drift / 60) - 2, bpm: 96 + Math.floor(plan.drift / 18), bed: true, stops: drums });
  await init(plan);
  return { plan, pcm, dur: plan.dur, fps: plan.fps, svg: frame, cover: plan.cover, end: plan.scenes.at(-1)!.t0 + 1.2, look: plan.look, cues: plan.cues };
}
/** 줄마다 넘어가는 대본을 카메라 없이 영상으로. withGuest면 같이 찍은 모습을 보여 주는 견본이다. 목소리가 있으면 그 길이에, 없으면 읽을 시간에 맞춘다 */
export async function reel(show: Show, voices: Float32Array[] | null = null, withGuest = false): Promise<Film> {
  const look = { bg: "#f6efe4", soft: "#ecdfca" }, side = withGuest ? "me" : "film", t0s: number[] = []; let dur = 0;
  show.list.forEach((b, i) => { t0s.push(dur); const talk = voices?.[i]?.length ? voices[i].length / SR + 0.5 : 0.9 + b.say.length * 0.098; dur += Math.max(talk, show.hold(i) + (withGuest ? 1.3 : 0.7)) + (i === show.list.length - 1 ? 1.4 : 0); });
  const OK = 1.1; // 견본 속 사람은 결과를 말하는 줄에서 엄지를 세운다. 엄지 판정이 무엇인지 첫 화면에서 보인다
  const sfx = show.list.flatMap((_, i) => [...show.sounds(i), ...(withGuest && show.judge(i) ? [{ type: "pop" as const, t: OK, p: 3 }] : [])].map((e) => ({ ...e, t: t0s[i] + e.t }))), stops = sfx.filter((e) => e.type === "roll").map((e): [number, number] => [e.t, e.t + (e.len ?? 0.6)]);
  const pcm = mix(dur, (voices ?? []).flatMap((v, i) => (v.length ? [{ at: t0s[i] + 0.15, pcm: v }] : [])), sfx, { key: 1, bpm: 104, bed: true, stops });
  await Promise.all([document.fonts.load('400 40px "Jua"', show.text), document.fonts.load('800 40px "Noto Sans KR"', show.text)]);
  const at = (t: number) => Math.max(0, t0s.filter((x) => t >= x).length - 1);
  return { dur, fps: 30, pcm, look, cues: show.list.map((b) => ({ speak: b.say })), cover: withGuest ? t0s[2] + show.hold(2) + 0.6 : t0s[3] + 1, end: t0s.at(-1)! + 1, svg: (t) => {
    const i = at(t), u = t - t0s[i]; if (!withGuest) return room(look, t) + show.frame(i, u, t, side, 0);
    const left = (t0s[i + 1] ?? dur + 1) - t, up = i ? Math.min(1, u / 0.42, left / 0.3) : 0; // 줄마다 손을 들었다 내린다. 첫 줄은 인사
    const ok = show.judge(i) && u >= OK;
    return guest(t, Math.max(0, up), show.prop(i), ok ? Math.min(1, (u - OK) / 0.28 + 0.01) : 0, STAMP.up) + show.frame(i, u, t, side, 0, i > 0, ok ? { way: "up", u0: OK } : null);
  } };
}
export const draw = (g: CanvasRenderingContext2D, f: Film, t: number) => paint(g, f.svg(t));
export { overflowed };

const sound = (ctx: BaseAudioContext, pcm: Float32Array) => { const b = ctx.createBuffer(1, pcm.length, SR); b.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0); return b; };

/** 미리 보기. 소리와 그림을 같은 시계에 맞춘다 */
export class Player {
  private ctx: AudioContext | null = null; private node: AudioBufferSourceNode | null = null; private raf = 0; private began = 0;
  film: Film | null = null; muted = true; onend = () => {};
  private g: CanvasRenderingContext2D;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  still(t: number) { this.stop(); if (this.film) draw(this.g, this.film, t); }
  play(loud: boolean) {
    const f = this.film; if (!f) return; this.stop(); this.muted = !loud;
    if (loud) { this.ctx ??= new AudioContext(); void this.ctx.resume(); this.node = new AudioBufferSourceNode(this.ctx, { buffer: sound(this.ctx, f.pcm) }); this.node.connect(this.ctx.destination); this.node.start(); }
    this.began = performance.now();
    const tick = () => { const t = (performance.now() - this.began) / 1000; if (t >= f.dur) { this.stop(); this.onend(); return; } draw(this.g, f, t); this.raf = requestAnimationFrame(tick); };
    tick();
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; try { this.node?.stop(); } catch { /* 이미 끝난 소리 */ } this.node = null; }
  get playing() { return this.raf !== 0; }
}

export type Saved = { blob: Blob; ext: "mp4" | "webm" };
export class Cancelled extends Error {}
/** 영상 파일로 만든다. 빠른 길(WebCodecs)이 없으면 재생하면서 녹화한다 */
export async function save(f: Film, step: (k: number, slow: boolean) => void, stop: { now: boolean }): Promise<Saved> {
  const { pcm } = f, canvas = document.createElement("canvas"), total = Math.round(f.dur * f.fps);
  const size = (w: number) => { canvas.width = w; canvas.height = (w * 16) / 9; };
  const check = () => { if (stop.now) throw new Cancelled(); };
  const { AudioBufferSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output } = await import("mediabunny");
  const wide = "VideoEncoder" in window && "AudioEncoder" in window && (await canEncodeAudio("aac", { numberOfChannels: 1, sampleRate: SR, bitrate: 128_000 })) ? ((await canEncodeVideo("avc", { width: 1080, height: 1920, bitrate: 7_000_000 })) ? 1080 : (await canEncodeVideo("avc", { width: 720, height: 1280, bitrate: 4_000_000 })) ? 720 : 0) : 0;
  if (wide) {
    size(wide); const g = canvas.getContext("2d", { alpha: false })!, out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const v = new CanvasSource(canvas, { codec: "avc", bitrate: wide === 1080 ? 7_000_000 : 4_000_000, keyFrameInterval: 2 }), a = new AudioBufferSource({ codec: "aac", bitrate: 128_000 });
    out.addVideoTrack(v, { frameRate: f.fps }); out.addAudioTrack(a);
    try {
      await out.start(); await a.add(sound(new OfflineAudioContext(1, 1, SR), pcm)); a.close();
      for (let i = 0; i < total; i++) { check(); draw(g, f, i / f.fps); await v.add(i / f.fps, 1 / f.fps); if (i % 6 === 0) { step(i / total, false); await new Promise((r) => setTimeout(r)); } }
      v.close(); await out.finalize(); return { blob: new Blob([out.target.buffer!], { type: "video/mp4" }), ext: "mp4" };
    } catch (e) { await out.cancel().catch(() => {}); throw e; }
  }
  // 느린 길: 영상 길이만큼 걸린다
  const type = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((x) => window.MediaRecorder?.isTypeSupported(x));
  if (!type || !canvas.captureStream) throw new Error("이 브라우저에서는 영상을 저장할 수 없어요. 크롬이나 사파리 최신판에서 열어 주세요.");
  size(720); const g = canvas.getContext("2d", { alpha: false })!; draw(g, f, 0);
  const ctx = new AudioContext(), to = ctx.createMediaStreamDestination(), node = new AudioBufferSourceNode(ctx, { buffer: sound(ctx, pcm) }), parts: Blob[] = []; node.connect(to);
  const rec = new MediaRecorder(new MediaStream([...canvas.captureStream(f.fps).getTracks(), ...to.stream.getTracks()]), { mimeType: type, videoBitsPerSecond: 5_000_000 });
  try {
    await ctx.resume(); rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const done = new Promise<void>((ok, no) => { rec.onstop = () => ok(); rec.onerror = () => no(new Error("녹화가 도중에 멈췄어요.")); });
    rec.start(1000); node.start(); const t0 = performance.now();
    await new Promise<void>((ok) => { const timer = setInterval(() => { const t = (performance.now() - t0) / 1000; if (stop.now || t >= f.dur) { clearInterval(timer); ok(); return; } draw(g, f, t); step(t / f.dur, true); }, 1000 / f.fps); });
    rec.stop(); await done; check();
    return { blob: new Blob(parts, { type: type.split(";")[0] }), ext: type.includes("mp4") ? "mp4" : "webm" };
  } finally { node.disconnect(); void ctx.close(); }
}

/** 한 번에 녹음하고, 줄을 넘긴 때마다 잘라 준다 */
export class Mic {
  private stream!: MediaStream; private rec!: MediaRecorder; private parts: Blob[] = []; private cuts: number[] = []; private t0 = 0;
  async open() { if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error("이 브라우저에서는 녹음할 수 없어요."); this.stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: false } }); }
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
