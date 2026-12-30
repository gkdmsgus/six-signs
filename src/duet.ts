// 카메라 화면 위에 AI 여섯을 세우고 같이 찍는다. 찍은 것은 이 기기 밖으로 나가지 않는다.
// 빈손을 들면 손에 팻말이 쥐어지고 여섯도 같이 든다. 화면을 눌러도 똑같이 넘어간다.
// 결과를 말하는 줄에서는 엄지를 올리거나 내려 판정한다. 도장이 찍히고 여섯이 반응한다. 단추로도 똑같이 된다.
// 순서: 카메라를 켜기 전 안내 → 연습(녹화 전) → 셋 둘 하나 → 녹화 → 다듬기 → 결과.
import { POP, STAMP, type Side, type Vote } from "./beats.ts";
import { notice } from "./notice.ts";
import { paint } from "./paint.ts";
import { mix, SR } from "./sound.ts";
import type { Show } from "./scene.ts";
import { ease, held, portrait, stamp } from "./stage.js";
import { open as openEye, Raise, Verdict, type Eye, type Way } from "./hand.ts";
import type { Sfx } from "./plan.ts";

const W = 720, H = 1280, LONGEST = 120;
export const TYPES = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const why = (e: unknown) => { const n = (e as Error).name; return n === "NotAllowedError" ? notice.camNo : n === "NotFoundError" || n === "OverconstrainedError" ? notice.camNone : n === "NotReadableError" ? notice.camBusy : notice.camOld; };
/** 여섯 얼굴 한 줄. 결과 화면에서 같이 기뻐한다 */
const six = (mood: string, look: [number, number]) => { const d = el("div", { className: "six", innerHTML: [0, 1, 2, 3, 4, 5].map((i) => portrait(i, look, mood)).join("") }); d.setAttribute("aria-hidden", "true"); return d; };
/** 이미 카메라를 허용한 사람에게는 안내를 다시 보이지 않는다 */
const allowed = async () => { try { return (await navigator.permissions.query({ name: "camera" as PermissionName })).state === "granted"; } catch { return false; } };

/** 휴대폰마다 다른 파일을 앞에서부터 바로 재생되는 mp4로 다시 묶는다. 안 되면 원본을 그대로 쓴다 */
async function tidyUp(raw: Blob, step: (k: number) => void): Promise<Blob> {
  try {
    const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output } = await import("mediabunny");
    const input = new Input({ source: new BlobSource(raw), formats: ALL_FORMATS }), output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const c = await Conversion.init({ input, output, video: { codec: "avc" }, audio: { codec: "aac" } }); if (!c.isValid || c.discardedTracks.length) return raw;
    c.onProgress = step; await c.execute(); return new Blob([output.target.buffer!], { type: "video/mp4" });
  } catch { return raw; }
}

/** 촬영 창을 연다. 창이 준비되면 돌아온다. alone은 카메라를 못 쓸 때 영상만 받겠다고 고르면 부른다 */
export async function open(box: HTMLDialogElement, file: string, make: (side: Side) => Show, hand: (f: File) => Promise<string>, copy: () => Promise<string>, watch: (url: string) => string | null, alone: () => void = () => {}, cite: () => Node = () => document.createTextNode("")): Promise<void> {
  let side: Side = "me", at = 0, began = performance.now(), lift = 0, live = true, rec: MediaRecorder | null = null, start = 0, cam: MediaStream | null = null, cost = 0, tick = 0, swapping = false, tapped = false, early = false, popped = -1;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let S = make(side), list = S.list;
  const video = el("video", { muted: true, playsInline: true }), cv = el("canvas", { width: W, height: H }), g = cv.getContext("2d", { alpha: false })!, over = el("canvas", { width: W, height: H }), og = over.getContext("2d")!;
  const time = el("span", { className: "time", textContent: "연습 중, 아직 녹화 전" }), dots = el("ol", { className: "dots" }), guide = el("div", { className: "guide", hidden: true }, el("span", { textContent: "얼굴은 여기" }));
  const hint = el("p", { className: "hint", textContent: "화면을 누르면 다음 줄" }), handy = el("button", { type: "button", className: "handy", hidden: true }, el("span")), cue = el("p", { className: "cue" }), next = el("p", { className: "after" }), msg = el("div", { className: "wrong", hidden: true });
  const out = el("button", { type: "button", className: "side", textContent: "나가기" }), shot = el("button", { type: "button", className: "rec", disabled: true }), flip = el("button", { type: "button", className: "side", textContent: "뒤 카메라" });
  shot.setAttribute("aria-label", "녹화 시작"); cv.setAttribute("aria-label", "누르면 다음 줄로 넘어가요"); cv.tabIndex = 0; dots.setAttribute("aria-hidden", "true"); msg.setAttribute("role", "alert");
  const begin = el("button", { type: "button", className: "go", textContent: "카메라 켜기" });
  const yes = el("button", { type: "button", textContent: "인정" }), no = el("button", { type: "button", textContent: "반대" }), ballot = el("div", { className: "vote", hidden: true }, yes, no); ballot.setAttribute("role", "group"); ballot.setAttribute("aria-label", "결과에 엄지 판정");
  const intro = el("div", { className: "intro" }, el("h2", { textContent: "카메라를 켤게요" }), el("ul", {}, el("li", { textContent: "빈손을 들면 손에 팻말이 쥐어지고, 여섯도 같이 들어요" }), el("li", { textContent: "손을 들거나 화면을 누르면 다음 줄, 엄지로는 판정을 내려요" }), el("li", { textContent: "카메라 화면은 이 기기를 떠나지 않아요" })), begin, el("button", { type: "button", className: "plain", textContent: "개인정보: 이 기기에 남는 것", onclick: () => (document.getElementById("privacy") as HTMLDialogElement | null)?.showModal() }));
  const frame = el("div", { className: "frame pre" }, cv, el("div", { className: "hud" }, time, dots), handy, ballot, guide, msg, el("div", { className: "tele" }, hint, cue, next), intro);
  box.onclose = null; box.replaceChildren(frame, el("div", { className: "ctl" }, out, shot, flip)); box.className = "duet"; box.showModal();

  // ── 소리: 내 목소리와 효과음을 녹화에만 섞는다. 스피커로 내면 마이크에 다시 들어온다 ──
  const audio = new AudioContext(), dest = audio.createMediaStreamDestination(), bus = new DynamicsCompressorNode(audio, { threshold: -8, knee: 6, ratio: 12, attack: 0.003, release: 0.15 }); bus.connect(dest); let mic: MediaStreamAudioSourceNode | null = null, playing: AudioBufferSourceNode | null = null;
  const ring = (fx: Sfx[]) => { if (!rec || !fx.length) return; const pcm = mix(Math.max(...fx.map((e) => e.t)) + 1.5, [], fx, { key: 0, bpm: 100, bed: false, stops: [] }), b = audio.createBuffer(1, pcm.length, SR); b.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0); const n = new AudioBufferSourceNode(audio, { buffer: b }); n.connect(new GainNode(audio, { gain: 0.3 })).connect(bus); n.start(); }; // 줄의 소리를 끊지 않고 한 번 얹는다
  const sound = () => { playing?.stop(); playing = null; if (!rec) return; const fx = S.sounds(at); if (!fx.length) return; const pcm = mix(Math.max(...fx.map((e) => e.t)) + 1.5, [], fx, { key: 0, bpm: 100, bed: false, stops: [] }), b = audio.createBuffer(1, pcm.length, SR); b.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0); playing = new AudioBufferSourceNode(audio, { buffer: b }); const v = new GainNode(audio, { gain: 0.3 }); playing.connect(v).connect(bus); playing.start(); };

  const show = () => {
    const b = list[at], n = list[at + 1]; cue.textContent = b.do; next.textContent = n ? `${eye ? "손을 들면" : "누르면"} 다음: ${n.kind === "reveal" ? "여섯이 팻말 들기" : n.say}` : rec ? `${eye ? "손을 내렸다 다시 들면" : "누르면"} 녹화가 끝나요` : "마지막 줄";
    if (dots.children.length !== list.length) dots.replaceChildren(...list.map(() => el("li")));
    [...dots.children].forEach((d, i) => (d.className = i < at ? "done" : i === at ? "on" : ""));
    ballot.hidden = !S.judge(at); yes.setAttribute("aria-pressed", String(vote?.way === "up")); no.setAttribute("aria-pressed", String(vote?.way === "down"));
  };
  // ── 엄지 판정: 결과를 말하는 줄에서만 받는다. 줄이 바뀌면 지운다 ──
  let vote: Vote | null = null, verdict = new Verdict(), marked = 0; const mark = { x: 850, y: 440 }; // mark: 주먹 자리. 단추로 판정하면 얼굴 옆 빈 곳에 찍힌다
  const judge = (way: Way, x = 850, y = way === "up" ? 440 : 870) => {
    if (!S.judge(at) || frame.classList.contains("counting")) return; const now = performance.now();
    vote = { way, u0: (now - began) / 1000 }; marked = now; mark.x = x; mark.y = y; frame.dataset.vote = way; show(); ring([{ type: way === "up" ? "tada" : "hm", t: 0.02 }]);
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(way === "up" ? 15 : [12, 60, 12]);
  };
  yes.onclick = () => judge("up"); no.onclick = () => judge("down");
  const go = (n: number) => { at = n; began = performance.now(); early = false; popped = -1; vote = null; verdict = new Verdict(); delete frame.dataset.vote; show(); sound(); };
  const advance = () => { if (at < list.length - 1) go(at + 1); else if (rec) stop(); else go(0); };
  const tap = () => {
    const left = S.hold(at) - (performance.now() - began) / 1000;
    if (!tapped) { tapped = true; hint.hidden = true; }
    if (left > 0) { // 팻말이 다 나오기 전이다. 누른 것을 기억했다가 다 나오면 바로 넘긴다
      early = true; next.textContent = "팻말이 다 올라오면 넘어가요"; if (!still) dots.animate([{ scale: "1" }, { scale: "1.18" }, { scale: "1" }], { duration: 220 }); return;
    }
    advance();
  };
  // ── 손: 들면 다음 줄로 넘어가고, 들고 있는 동안 손에 팻말이 있다 ──
  let eye: Eye | null = null, asked = false, seen = 0, work = 0, grew = 0, looks = 0, forced = false, shut = false; /* shut: 껐거나 꺼졌다. 카메라를 바꿔도 다시 켜지 않는다 */ let raise = new Raise(); const spot = { x: 0, y: 0, tilt: 0 };
  const label = (s: string, on: boolean) => { handy.firstElementChild!.textContent = s; handy.setAttribute("aria-pressed", String(on)); handy.classList.toggle("quiet", on); }; // 켜진 뒤에는 스위치만 남겨 자막을 가리지 않는다
  const handsOff = (s = "손으로 넘기기 켜기") => { eye?.close(); eye = null; asked = false; shut = true; raise = new Raise(); label(s, false); handy.disabled = false; hint.textContent = "화면을 누르면 다음 줄"; show(); };
  const handsOn = async () => {
    if (asked) return; asked = true; handy.hidden = false; handy.disabled = true; label("손 인식을 받고 있어요", false);
    try { const e = await openEye(); if (!live) { e.close(); return; } eye = e; handy.disabled = false; label("손으로 넘기기 켜짐", true); hint.textContent = "빈손을 얼굴 옆으로 들어 보세요"; if (!tapped) hint.hidden = false; show(); }
    catch { if (live) handsOff("손 인식을 못 받았어요. 다시 받기"); }
  };
  handy.onclick = () => { if (eye) handsOff(); else { forced = true; shut = false; void handsOn(); } };
  const watching = (now: number) => {
    if (!eye || swapping || !video.videoWidth || now - seen < Math.max(80, work * 3)) return; seen = now; // 느린 휴대폰에서는 덜 자주 본다
    let did: ReturnType<Raise["see"]>;
    try {
      const h = eye.look(video, side, now), asking = S.judge(at), said = asking ? verdict.see(h, now) : null;
      if (said) judge(said, h!.x, h!.y); else if (asking && vote && h?.thumb === vote.way) { mark.x += (h.x - mark.x) * 0.35; mark.y += (h.y - mark.y) * 0.35; } // 도장이 주먹을 따라간다
      did = raise.see(asking && !verdict.free(h) ? null : h, now); // 엄지를 내민 손은 '손 들기'로 치지 않는다
    } catch { handsOff("손 인식이 멈췄어요. 다시 켜기"); return; }
    work += (performance.now() - now - work) * 0.2;
    if (++looks > 12 && work > 70 && !forced && !rec) { handsOff("손 인식이 느려 껐어요. 다시 켜기"); return; } // 느린 기기에서는 녹화가 끊기지 않는 쪽을 고른다
    if (did === "up" && !frame.classList.contains("counting")) { grew = now; Object.assign(spot, raise.at); if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(15); tap(); }
  };
  /** 손에 쥔 팻말. 손을 부드럽게 따라가고, 내리면 바로 사라진다 */
  const mySign = (now: number) => { if (!raise.up || !raise.at || (vote && !verdict.free(null))) return ""; /* 엄지로 판정한 손에는 팻말 대신 도장이 찍힌다 */ for (const k of ["x", "y", "tilt"] as const) spot[k] += (raise.at[k] - spot[k]) * 0.35; return held(S.prop(at), spot.x, spot.y, ease.back((now - grew) / 260), spot.tilt, now / 1000); };
  const myStamp = (now: number) => (vote ? stamp(STAMP[vote.way], mark.x, mark.y, (now - marked) / 240, vote.way === "up", now / 1000) : "");
  // 누르면 다음 줄, 위아래로 끌면 여섯을 옮긴다
  let from: { y: number; lift: number; far: boolean } | null = null;
  cv.onpointerdown = (e) => { from = { y: e.clientY, lift, far: false }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (!from) return; const dy = e.clientY - from.y; if (Math.abs(dy) > 12) from.far = true; if (from.far) lift = Math.max(-420, Math.min(40, from.lift + (dy * 1920) / cv.clientHeight)); };
  cv.onpointerup = () => { const f = from; from = null; if (f && !f.far) tap(); }; cv.onpointercancel = () => (from = null);
  cv.onkeydown = (e) => { if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); tap(); } };

  const draw = () => {
    if (!live) return; const now = performance.now(), vw = video.videoWidth, vh = video.videoHeight;
    if (vw && !swapping) { const s = Math.max(W / vw, H / vh); g.save(); if (side === "me") { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(video, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s); g.restore(); } else { g.fillStyle = "#f6efe4"; g.fillRect(0, 0, W, H); }
    watching(now);
    // 캐릭터는 느린 휴대폰에서 두세 번에 한 번만 새로 그린다. 카메라 화면은 늘 제 빠르기로 간다
    if (tick++ % (cost > 30 ? 4 : cost > 18 ? 3 : cost > 10 ? 2 : 1) === 0) { if (cost > 22 && over.width === W) { over.width = 540; over.height = 960; } og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, over.width, over.height); paint(og, S.frame(at, (now - began) / 1000, now / 1000, side, lift, raise.up, vote) + mySign(now) + myStamp(now)); cost += (performance.now() - now - cost) * 0.1; }
    g.drawImage(over, 0, 0, W, H);
    const u = (now - began) / 1000;
    if (early && u >= S.hold(at)) advance(); // 조금 이르게 누른 것을 지금 넘긴다
    // 팻말이 하나 올라올 때마다 화면이 살짝 끄덕인다. 화면에만 보이고 녹화되는 그림은 그대로다
    if (list[at].kind === "reveal" && !still) { const k = Math.min(5, Math.floor((u - POP(0)) / (POP(1) - POP(0)))); if (u >= POP(0) && k > popped) { popped = k; cv.animate([{ translate: "0 0" }, { translate: "0 4px" }, { translate: "0 0" }], { duration: 160, easing: "ease-out" }); } }
    if (rec && start) { const s = Math.floor((now - start) / 1000); time.textContent = `${s >= LONGEST - 10 ? "곧 끝나요 " : ""}${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; if (s >= LONGEST) stop(); }
  };
  const saver = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData; // 데이터 절약 모드면 직접 켤 때만 받는다
  const timer = setInterval(draw, 1000 / 30);
  const off = () => cam?.getTracks().forEach((x) => x.stop());
  /** 카메라를 못 쓸 때: 까닭을 말하고, 다시 해 보거나 카메라 없이 받는 길을 낸다 */
  const blocked = (text: string) => {
    msg.replaceChildren(el("p", { textContent: text }), el("div", {}, el("button", { type: "button", textContent: "다시 해 보기", onclick: () => void camera() }), el("button", { type: "button", className: "plain", textContent: "카메라 없이 영상만 받기", onclick: () => { alone(); quit(); } })));
    msg.hidden = false; guide.hidden = true; shot.disabled = true;
  };
  const camera = async () => {
    swapping = true; off(); mic?.disconnect(); mic = null; msg.hidden = true; intro.remove(); frame.classList.remove("pre"); flip.textContent = side === "me" ? "뒤 카메라" : "앞 카메라";
    const view = { facingMode: side === "me" ? "user" : { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !cv.captureStream) throw new Error("old");
      cam = await navigator.mediaDevices.getUserMedia({ video: view, audio: { noiseSuppression: true, echoCancellation: false } }).catch((e) => { if ((e as Error).name === "NotFoundError") return navigator.mediaDevices.getUserMedia({ video: view }); throw e; }); // 마이크가 없으면 화면만
      if (!live) { off(); return; }
      video.srcObject = cam; await video.play(); if (cam.getAudioTracks().length) { mic = audio.createMediaStreamSource(cam); mic.connect(bus); }
      shot.disabled = false; guide.hidden = side !== "me" || !!rec; began = performance.now();
      if (saver && !forced) { shut = true; handy.hidden = false; label("손으로 넘기기 켜기", false); } else if (!shut) void handsOn();
    } catch (e) { blocked(why(e)); }
    swapping = false;
  };
  begin.onclick = () => void camera(); // 글꼴을 기다리는 동안에도 눌린다
  flip.onclick = () => { if (rec || swapping || frame.classList.contains("pre")) return; side = side === "me" ? "place" : "me"; S = make(side); list = S.list; go(at); void camera(); };

  const stop = () => { if (rec?.state === "recording") rec.stop(); };
  shot.onclick = async () => {
    if (rec) { stop(); return; } shot.disabled = flip.disabled = true; guide.hidden = true; hint.hidden = true; frame.classList.add("counting"); go(0); await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 600))]); // 소리가 막혀도 촬영은 한다
    for (const n of ["3", "2", "1"]) { const c = el("div", { className: "count", textContent: n }); frame.append(c); await new Promise((r) => setTimeout(r, 750)); c.remove(); if (!live) return; }
    frame.classList.remove("counting");
    const type = TYPES.find((x) => MediaRecorder.isTypeSupported(x)) ?? "", parts: Blob[] = [];
    try { rec = new MediaRecorder(new MediaStream([...cv.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]), { mimeType: type || undefined, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 128_000 }); } catch { blocked(notice.camOld); return; }
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => { const sec = (performance.now() - start) / 1000, kind = rec!.mimeType; halt(); void done(new Blob(parts, { type: kind.split(";")[0] }), sec); };
    rec.onerror = () => { halt(); fail(notice.camStop); };
    rec.start(1000); start = performance.now(); shot.disabled = false; shot.classList.add("on"); shot.setAttribute("aria-label", "녹화 끝내기"); time.classList.add("on"); time.textContent = "0:00"; if (!tapped) hint.hidden = false; go(0);
  };
  const lock = await (navigator as { wakeLock?: { request(k: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen").catch(() => null); // 찍는 동안 화면이 꺼지지 않게
  const halt = () => { live = false; clearInterval(timer); off(); eye?.close(); eye = null; playing?.stop(); void audio.close().catch(() => {}); void lock?.release().catch(() => {}); };
  const quit = () => { if (rec) { rec.onstop = null; stop(); } if (live) halt(); box.close(); };
  // 찍은 것이 있으면 한 번 더 물어본다. 3초 안에 다시 눌러야 버린다
  const sure = (b: HTMLButtonElement, ask: string, risky: () => boolean, then: () => void) => { const was = b.textContent!; let armed = 0; return () => { if (!risky() || Date.now() - armed < 3000) { then(); return; } armed = Date.now(); b.textContent = ask; setTimeout(() => (b.textContent = was), 3000); }; };
  const leave = sure(out, "한 번 더 누르면 버려요", () => !!rec, quit); out.onclick = leave; box.oncancel = (e) => { e.preventDefault(); leave(); };
  const fail = (s: string) => { box.classList.add("after"); box.replaceChildren(el("div", { className: "got" }, six("flat", [0, 0.4]), el("p", { textContent: s }), el("button", { type: "button", className: "plain", textContent: "닫기", onclick: () => box.close() }))); };

  async function done(raw: Blob, sec: number) {
    const say = el("p", { className: "say", textContent: "다듬는 중" }); say.setAttribute("role", "status"); box.classList.add("after"); box.replaceChildren(el("div", { className: "got" }, six("o", [0, -0.5]), el("h2", { textContent: "영상을 다듬고 있어요" }), say));
    const blob = await tidyUp(raw, (k) => (say.textContent = `다듬는 중 ${Math.round(k * 100)}%`)), ext = blob.type.includes("mp4") ? "mp4" : "webm", url = URL.createObjectURL(blob);
    const clip = new File([blob], `${file}.${ext}`, { type: blob.type });
    say.textContent = `${Math.round(sec)}초, ${(blob.size / 1e6).toFixed(1)}MB${ext === "webm" ? ". 이 브라우저는 webm으로만 저장해요. 인스타그램에는 mp4가 필요할 수 있어요." : ""}`;
    const v = el("video", { src: url, controls: true, playsInline: true }), again = el("button", { type: "button", className: "plain", textContent: "다시 찍기" }), text = el("button", { type: "button", className: "plain", textContent: "올릴 글 복사하기" }), save = el("button", { type: "button", className: "go", textContent: "저장하거나 바로 올리기" });
    let kept = false; save.onclick = async () => { say.textContent = await hand(clip); kept ||= !/그만뒀어요/.test(say.textContent); }; text.onclick = async () => (say.textContent = await copy());
    again.onclick = sure(again, "한 번 더 누르면 버려요", () => !kept, () => { URL.revokeObjectURL(url); box.close(); void open(box, file, make, hand, copy, watch, alone, cite); });
    const shut = el("button", { type: "button", className: "plain", textContent: "닫기" }), end = sure(shut, "저장 없이 닫을까요?", () => !kept, () => box.close()); shut.onclick = end;
    const url2 = document.createElement("input"), after = document.createElement("form"); url2.type = "text"; url2.inputMode = "url"; url2.placeholder = "올린 유튜브 주소"; after.className = "posted"; after.append(el("p", { textContent: "올린 뒤 주소를 넣어 두면, AI가 근거로 드는지 지켜봐요." }), url2, el("button", { textContent: "지켜보기" })); url2.setAttribute("aria-label", "올린 유튜브 주소. AI가 근거로 드는지 지켜봐요");
    after.onsubmit = (e) => { e.preventDefault(); const said = watch(url2.value); say.textContent = said ?? notice.notUrl; if (said) after.remove(); };
    box.oncancel = (e) => { e.preventDefault(); end(); }; box.onclose = () => URL.revokeObjectURL(url);
    box.replaceChildren(el("div", { className: "got" }, six("joy", [0, -0.5]), el("h2", { textContent: "잘 찍혔나요?" }), v, say, save, el("div", { className: "row" }, again, text, shut), el("p", { className: "small" }, "영상에 쓴 답: ", cite()), after));
    Object.assign(window, { clip: blob }); // 시험에서 결과를 꺼내 본다
  }
  show(); await Promise.all([document.fonts.load('400 40px "Jua"', S.text), document.fonts.load('800 40px "Noto Sans KR"', S.text)]).catch(() => {});
  if (await allowed()) await camera();
}
