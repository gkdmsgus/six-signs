// 카메라 화면 위에 AI 여섯을 세우고 같이 찍는다. 찍은 것은 이 기기 밖으로 나가지 않는다.
import { beats, POP, same, type Beat, type Side } from "./beats.ts";
import { notice } from "./notice.ts";
import { paint } from "./paint.ts";
import { direct } from "./plan.ts";
import { mix, SR } from "./sound.ts";
import { actor, credit, ease, myBoard, words } from "./stage.js";
import { source, type Topic } from "./story.ts";

const W = 720, H = 1280, COLS = [194, 494, 794], ROWS = [1078, 1386], SIZE = 0.78, LONGEST = 120;
type Look = [number, number];
export const TYPES = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];

/** 지금 몇째 줄이고 그 줄이 시작된 지 몇 초인지만 알면 그림이 정해진다 */
export function scene(t: Topic, mine: string, list: Beat[]) {
  const d = direct(t, mine), mates = same(t, mine), kindAt = (k: string) => list.findIndex((b) => b.kind === k), rv = kindAt("reveal"), top = d.top;
  const seat = d.ais.map((a) => [COLS[a.seat % 3], ROWS[a.seat > 2 ? 1 : 0]] as const);
  return {
    d, last: POP(d.order.length - 1) + 0.9,
    text: JSON.stringify(d) + list.map((b) => b.say).join("") + mine + "내 1등 지난주 외",
    /** at번째 줄이 시작된 지 u초. now는 숨쉬기와 깜빡임에 쓰는 시계 */
    frame(at: number, u: number, now: number, side: Side, lift: number): string {
      const b = list[at], turn = at > rv ? 9 : at < rv ? -1 : Math.min(5, Math.floor((u - POP(0)) / (POP(1) - POP(0)))), who = at === rv && u < POP(5) + 1 ? d.order[turn] ?? -1 : -1;
      const one = (i: number) => {
        const a = d.ais[i], [x, y] = seat[i], nth = d.order.indexOf(i), since = at > rv ? 9 : at === rv ? u - POP(nth) : -1, on = who === i;
        let look: Look = side === "me" ? [(494 - x) / 420, -0.95] : [0, -0.2], mood = "smile", hop = 0, old = false;
        const jump = (from: number, h: number) => { hop += h * ease.bump((u - from) / 0.36); };
        if (who >= 0) { const [sx, sy] = seat[who]; look = on ? [0, -0.6] : [Math.sign(sx - x) * 0.9, sy === y ? 0 : Math.sign(sy - y) * 0.7]; if (on) { mood = a.empty ? "flat" : a.odd ? "wobble" : "talk"; jump(POP(nth), a.empty ? 0 : 36); } else if (since > 0) mood = a.empty ? "flat" : "smile"; else if (d.ais[who].odd) mood = "o"; }
        if (b.kind === "hook") { mood = "grin"; jump(0.1 + a.seat * 0.07, 30); }
        if (b.kind === "count") { const win = !!top && a.votes.includes(top); mood = win ? "joy" : top && !a.empty ? "wobble" : "flat"; if (win) jump(0.15 + a.seat * 0.06, 44); }
        if (b.kind === "twist") { if (a.changed) { old = u > 0.35 && u < 2.6; mood = "wobble"; look = [x < 494 ? -0.8 : 0.8, 0.5]; jump(0.3, 18); } else mood = d.moved ? "o" : "grin"; }
        if (b.kind === "mine") { if (mates[i]) { mood = "joy"; jump(0.4, 44); jump(1.0, 26); } else { mood = a.empty ? "flat" : "wobble"; look = u > 1.2 ? [x < 494 ? -0.8 : 0.8, 0.4] : [0, -0.95]; } }
        if (b.kind === "end") { mood = "grin"; jump((u % 1.5) - a.seat * 0.09, 24); }
        const names = old ? a.was : a.sign, big = on ? 1 + 0.16 * ease.out((u - POP(nth)) / 0.2) : 1;
        return actor(i, { x, y: y + lift, s: SIZE * big, look, mood, pop: since < 0 ? 0 : ease.back(since / 0.32), names, more: old ? a.wasMore : a.more, tone: a.tone < 0 ? "#c9ccd6" : d.tones[a.tone], old, empty: a.empty, hop, name: a.name, lit: on, t: now });
      };
      const order = [0, 1, 2, 3, 4, 5].sort((p, q) => (p === who ? 1 : q === who ? -1 : d.ais[p].seat - d.ais[q].seat)), y = 436, k = ease.back(u / 0.16);
      let top2 = "";
      if (b.kind === "mine") top2 = myBoard(mine, 352, ease.back(u / 0.35), now) + (u > 0.7 ? words(b.say, y + 52, { size: 58, max: 1, k: ease.back((u - 0.7) / 0.16) }) : "");
      else if (b.kind !== "reveal") top2 = words(b.say, y, { size: b.kind === "ask" || b.kind === "end" ? 78 : 66, k, tag: b.kind === "ask" ? "GenRank.com이 AI에게 물은 질문" : b.kind === "end" ? "댓글로 알려 주세요" : "", bg: b.kind === "end" ? "#c4482f" : "#2b3350" });
      return order.map(one).join("") + top2 + credit(source(t), 1532);
    },
    /** 이 줄에서 날 소리 */
    sounds(at: number): { type: "pop" | "empty" | "odd" | "tada" | "hm" | "flip" | "chime" | "card" | "hop"; t: number; p?: number }[] {
      const k = list[at].kind;
      if (k === "reveal") return d.order.map((i, n) => ({ type: d.ais[i].empty ? "empty" : d.ais[i].odd ? "odd" : "pop", t: POP(n), p: n }));
      return k === "hook" ? [{ type: "hop", t: 0.1 }] : k === "ask" ? [{ type: "card", t: 0.05 }] : k === "count" ? [{ type: top ? "tada" : "hm", t: 0.15 }] : k === "twist" ? (d.moved ? [{ type: "flip", t: 0.35 }, { type: "flip", t: 2.6, p: 1 }] : []) : k === "mine" ? [{ type: "card", t: 0.1 }, { type: mates.some(Boolean) ? "tada" : "hm", t: 0.7 }] : [{ type: "chime", t: 0.1 }];
    },
  };
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const why = (e: unknown) => { const n = (e as Error).name; return n === "NotAllowedError" ? notice.camNo : n === "NotFoundError" || n === "OverconstrainedError" ? notice.camNone : n === "NotReadableError" ? notice.camBusy : notice.camOld; };

/** 휴대폰마다 다른 파일을 앞에서부터 바로 재생되는 mp4로 다시 묶는다. 안 되면 원본을 그대로 쓴다 */
async function tidyUp(raw: Blob, step: (k: number) => void): Promise<Blob> {
  try {
    const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output } = await import("mediabunny");
    const input = new Input({ source: new BlobSource(raw), formats: ALL_FORMATS }), output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const c = await Conversion.init({ input, output, video: { codec: "avc" }, audio: { codec: "aac" } }); if (!c.isValid || c.discardedTracks.length) return raw;
    c.onProgress = step; await c.execute(); return new Blob([output.target.buffer!], { type: "video/mp4" });
  } catch { return raw; }
}

export type Made = { file: File; text: string };
/** 촬영 창을 연다. 닫힐 때 끝난다 */
export async function open(box: HTMLDialogElement, t: Topic, mine: string, hand: (f: File) => Promise<string>, copy: () => Promise<string>): Promise<void> {
  let side: Side = "me", at = 0, began = performance.now(), lift = 0, live = true, rec: MediaRecorder | null = null, start = 0, cam: MediaStream | null = null, cost = 0, tick = 0, swapping = false;
  let list = beats(t, mine, side), S = scene(t, mine, list);
  const video = el("video", { muted: true, playsInline: true }), cv = el("canvas", { width: W, height: H }), g = cv.getContext("2d", { alpha: false })!, over = el("canvas", { width: W, height: H }), og = over.getContext("2d")!;
  const time = el("span", { className: "time" }), guide = el("div", { className: "guide" }, el("span", { textContent: "얼굴은 여기" })), cue = el("p", { className: "cue" }), next = el("p", { className: "after" }), msg = el("p", { className: "wrong", hidden: true });
  const out = el("button", { type: "button", textContent: "나가기" }), shot = el("button", { type: "button", className: "rec" }), flip = el("button", { type: "button", textContent: "뒤 카메라" });
  shot.setAttribute("aria-label", "녹화 시작"); cv.setAttribute("aria-label", "누르면 다음 줄로 넘어갑니다"); cv.tabIndex = 0;
  const frame = el("div", { className: "frame" }, cv, guide, time, msg, el("div", { className: "tele" }, cue, next));
  box.replaceChildren(frame, el("div", { className: "ctl" }, out, shot, flip)); box.className = "duet"; box.showModal();

  // ── 소리: 내 목소리와 효과음을 녹화에만 섞는다. 스피커로 내면 마이크에 다시 들어온다 ──
  const audio = new AudioContext(), dest = audio.createMediaStreamDestination(), bus = new DynamicsCompressorNode(audio, { threshold: -8, knee: 6, ratio: 12, attack: 0.003, release: 0.15 }); bus.connect(dest); let mic: MediaStreamAudioSourceNode | null = null, playing: AudioBufferSourceNode | null = null;
  const sound = () => { playing?.stop(); playing = null; if (!rec) return; const fx = S.sounds(at); if (!fx.length) return; const pcm = mix(Math.max(...fx.map((e) => e.t)) + 1.5, [], fx, { key: 0, bpm: 100, bed: false, stops: [] }), b = audio.createBuffer(1, pcm.length, SR); b.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0); playing = new AudioBufferSourceNode(audio, { buffer: b }); const v = new GainNode(audio, { gain: 0.3 }); playing.connect(v).connect(bus); playing.start(); };

  const show = () => { const b = list[at], n = list[at + 1]; cue.textContent = b.do; next.textContent = n ? `누르면 다음: ${n.kind === "reveal" ? "여섯이 팻말 들기" : n.kind === "mine" ? `제 1등은 ${mine}` : n.say}` : rec ? "누르면 녹화가 끝납니다" : "마지막 줄"; };
  const go = (n: number) => { at = n; began = performance.now(); show(); sound(); };
  const tap = () => {
    const u = (performance.now() - began) / 1000;
    if (list[at].kind === "reveal" && u < S.last - 0.9) return; // 여섯이 다 들 때까지 기다린다
    if (at < list.length - 1) go(at + 1); else if (rec) stop(); else go(0);
  };
  // 누르면 다음 줄, 위아래로 끌면 여섯을 옮긴다
  let from: { y: number; lift: number; far: boolean } | null = null;
  cv.onpointerdown = (e) => { from = { y: e.clientY, lift, far: false }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (!from) return; const dy = e.clientY - from.y; if (Math.abs(dy) > 12) from.far = true; if (from.far) lift = Math.max(-420, Math.min(40, from.lift + (dy * 1920) / cv.clientHeight)); };
  cv.onpointerup = () => { const f = from; from = null; if (f && !f.far) tap(); }; cv.onpointercancel = () => (from = null);
  cv.onkeydown = (e) => { if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); tap(); } };

  const draw = () => {
    if (!live) return; const now = performance.now(), vw = video.videoWidth, vh = video.videoHeight;
    if (vw && !swapping) { const s = Math.max(W / vw, H / vh); g.save(); if (side === "me") { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(video, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s); g.restore(); } else { g.fillStyle = "#d9dee8"; g.fillRect(0, 0, W, H); }
    // 캐릭터는 느린 휴대폰에서 두세 번에 한 번만 새로 그린다. 카메라 화면은 늘 제 빠르기로 간다
    if (tick++ % (cost > 30 ? 4 : cost > 18 ? 3 : cost > 10 ? 2 : 1) === 0) { if (cost > 22 && over.width === W) { over.width = 540; over.height = 960; } og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, over.width, over.height); paint(og, S.frame(at, (now - began) / 1000, now / 1000, side, lift)); cost += (performance.now() - now - cost) * 0.1; }
    g.drawImage(over, 0, 0, W, H);
    if (rec && start) { const s = Math.floor((now - start) / 1000); time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; if (s >= LONGEST) stop(); }
  };
  const timer = setInterval(draw, 1000 / 30);
  const off = () => cam?.getTracks().forEach((x) => x.stop());
  const camera = async () => {
    swapping = true; off(); mic?.disconnect(); mic = null; msg.hidden = true; guide.hidden = side !== "me"; flip.textContent = side === "me" ? "뒤 카메라" : "앞 카메라";
    const view = { facingMode: side === "me" ? "user" : { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !cv.captureStream) throw new Error("old");
      cam = await navigator.mediaDevices.getUserMedia({ video: view, audio: { noiseSuppression: true, echoCancellation: false } }).catch((e) => { if ((e as Error).name === "NotFoundError") return navigator.mediaDevices.getUserMedia({ video: view }); throw e; }); // 마이크가 없으면 화면만
      if (!live) { off(); return; }
      video.srcObject = cam; await video.play(); if (cam.getAudioTracks().length) { mic = audio.createMediaStreamSource(cam); mic.connect(bus); }
      shot.disabled = false;
    } catch (e) { msg.textContent = why(e); msg.hidden = false; guide.hidden = true; shot.disabled = true; }
    swapping = false;
  };
  flip.onclick = () => { if (rec || swapping) return; side = side === "me" ? "place" : "me"; list = beats(t, mine, side); S = scene(t, mine, list); go(at); void camera(); };

  const stop = () => { if (rec?.state === "recording") rec.stop(); };
  shot.onclick = async () => {
    if (rec) { stop(); return; } shot.disabled = flip.disabled = true; guide.hidden = true; go(0); await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 600))]); // 소리가 막혀도 촬영은 한다
    for (const n of ["3", "2", "1"]) { const c = el("div", { className: "count", textContent: n }); frame.append(c); await new Promise((r) => setTimeout(r, 750)); c.remove(); if (!live) return; }
    const type = TYPES.find((x) => MediaRecorder.isTypeSupported(x)) ?? "", parts: Blob[] = [];
    try { rec = new MediaRecorder(new MediaStream([...cv.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]), { mimeType: type || undefined, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 128_000 }); } catch { msg.textContent = notice.camOld; msg.hidden = false; return; }
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => { const sec = (performance.now() - start) / 1000, kind = rec!.mimeType; halt(); void done(new Blob(parts, { type: kind.split(";")[0] }), sec); };
    rec.onerror = () => { halt(); fail(notice.camStop); };
    rec.start(1000); start = performance.now(); shot.disabled = false; shot.classList.add("on"); shot.setAttribute("aria-label", "녹화 끝내기"); go(0);
  };
  const lock = await (navigator as { wakeLock?: { request(k: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen").catch(() => null); // 찍는 동안 화면이 꺼지지 않게
  const halt = () => { live = false; clearInterval(timer); off(); playing?.stop(); void audio.close().catch(() => {}); void lock?.release().catch(() => {}); };
  const quit = () => { if (rec) { rec.onstop = null; stop(); } if (live) halt(); box.close(); };
  out.onclick = quit; box.oncancel = (e) => { e.preventDefault(); quit(); };
  const fail = (s: string) => box.replaceChildren(el("div", { className: "got" }, el("p", { textContent: s }), el("button", { type: "button", className: "plain", textContent: "닫기", onclick: () => box.close() })));

  async function done(raw: Blob, sec: number) {
    const say = el("p", { textContent: "다듬는 중" }); say.setAttribute("role", "status"); box.replaceChildren(el("div", { className: "got" }, say));
    const blob = await tidyUp(raw, (k) => (say.textContent = `다듬는 중 ${Math.round(k * 100)}%`)), ext = blob.type.includes("mp4") ? "mp4" : "webm", url = URL.createObjectURL(blob);
    const file = new File([blob], `${t.label.replace(/\s/g, "-")}-with-me-${t.week}.${ext}`, { type: blob.type });
    say.textContent = `${Math.round(sec)}초, ${(blob.size / 1e6).toFixed(1)}MB${ext === "webm" ? ". 이 브라우저는 webm으로만 저장합니다. 인스타그램에는 mp4가 필요할 수 있어요." : ""}`;
    const v = el("video", { src: url, controls: true, playsInline: true }), again = el("button", { type: "button", className: "plain", textContent: "다시 찍기" }), text = el("button", { type: "button", className: "plain", textContent: "올릴 글 복사" }), save = el("button", { type: "button", className: "go", textContent: "저장하거나 바로 올리기" });
    save.onclick = async () => (say.textContent = await hand(file)); text.onclick = async () => (say.textContent = await copy());
    again.onclick = () => { URL.revokeObjectURL(url); box.close(); void open(box, t, mine, hand, copy); };
    box.oncancel = null; box.onclose = () => URL.revokeObjectURL(url);
    box.replaceChildren(el("div", { className: "got" }, el("h2", { textContent: "잘 찍혔나요?" }), v, say, save, el("div", {}, again, text, el("button", { type: "button", className: "plain", textContent: "닫기", onclick: () => box.close() }))));
    Object.assign(window, { clip: blob }); // 시험에서 결과를 꺼내 본다
  }
  show(); await Promise.all([document.fonts.load('400 40px "Jua"', S.text), document.fonts.load('800 40px "Noto Sans KR"', S.text)]).catch(() => {}); await camera();
}
