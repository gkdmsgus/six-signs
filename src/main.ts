import raw from "./topics.json";
import book from "./videos.json";
import { Cancelled, draw, Mic, Player, save, shoot, type Film } from "./film.ts";
import { ics, late, upcoming } from "./calendar.ts";
import { notice } from "./notice.ts";
import { cited, tally, videoId, type Videos } from "./videos.ts";
import { answers, lineup, render, shown, spot } from "./view.ts";
import { ask, day, facts, hook, post, type Topic } from "./story.ts";
import "./style.css";

const BASE = import.meta.env.BASE_URL, all = raw as Topic[], videos = book as Videos, list = lineup(all, videos);
const root = document.getElementById("app")!, slugOf = () => location.pathname.match(/\/t\/([^/]+)/)?.[1] ?? null;
if (!root.firstElementChild) root.innerHTML = render(all, slugOf(), BASE, videos);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $<HTMLCanvasElement>("stage"), player = new Player(stage.getContext("2d", { alpha: false })!), note = $("note"), mine = $<HTMLInputElement>("mine");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

let topic = list.find((t) => t.slug === slugOf()) ?? list[0], film: Film | null = null, voices: Float32Array[] | null = null, turn = 0, busy = false;
const say = (s: string) => (note.textContent = s);

async function build(show: "loop" | "end" = "loop") {
  const my = ++turn; player.stop(); const slow = setTimeout(() => say(navigator.onLine ? notice.slow : notice.offline), 3500);
  try { const f = await shoot(topic, mine.value.trim(), voices); if (my !== turn) return; film = player.film = f; if ([notice.slow, notice.broken, notice.offline].includes(note.textContent!)) say(""); }
  catch { if (my === turn) { const again = Object.assign(document.createElement("button"), { textContent: "다시 만들기" }); again.onclick = () => { say(""); void build(show); }; note.replaceChildren(navigator.onLine ? notice.broken : notice.offline, again); } return; }
  finally { clearTimeout(slow); }
  $("poster").hidden = true; document.body.style.setProperty("--bg", film.plan.look.bg); document.body.style.setProperty("--soft", film.plan.look.soft);
  const end = film.plan.scenes.at(-1)!;
  if (show === "end") player.still(end.t0 + 1.2); else if (calm) player.still(film.plan.cover); else loop();
  $("play").hidden = false;
}
// 소리 없이 되풀이해서 보여 주다가, 누르면 처음부터 소리와 함께
const loop = () => { player.onend = loop; player.play(false); };
$("play").onclick = () => { if (player.playing && !player.muted) { player.stop(); $("play").textContent = "소리 켜고 보기"; return; } player.onend = () => { $("play").textContent = "다시 보기"; }; player.play(true); $("play").textContent = "멈추기"; };

function pick(t: Topic, push = true) {
  if (busy || t === topic) return; topic = t; voices = null; voice(); mine.value = ""; say("");
  for (const a of $("topics").querySelectorAll("a")) if (a.dataset.slug === t.slug) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  mine.placeholder = `예: ${facts(t).groups[0][0]}`; $("hook").textContent = hook(facts(t), t.label); $("answers").innerHTML = answers(t); $("shown").innerHTML = shown(videos, t); $("spot").innerHTML = spot(videos, t); $("from").querySelector("a")!.href = ask(t); $("play").textContent = "소리 켜고 보기";
  if (push) history.pushState(null, "", `${BASE}t/${t.slug}/`); document.title = `${t.label} 숏츠 만들기 | 팻말 들어`; void build();
}
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>(`a[href^="${BASE}t/"]`); if (!a || e.metaKey || e.ctrlKey) return;
  const t = list.find((x) => a.pathname.includes(`/t/${x.slug}/`)); if (!t) return; e.preventDefault(); pick(t); if (a.closest(".stories,.gaps")) scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
});
addEventListener("popstate", () => pick(list.find((t) => t.slug === slugOf()) ?? list[0], false));
$("more").onclick = () => { $("topics").classList.add("open"); $("more").hidden = true; };
let wait = 0; mine.oninput = () => { voices = null; voice(); clearTimeout(wait); wait = window.setTimeout(() => void build("end"), 350); };

// ── 목소리 ──
function voice() { $("quiet").setAttribute("aria-pressed", String(!voices)); $("speak").setAttribute("aria-pressed", String(!!voices)); $("speak").textContent = voices ? "다시 녹음하기" : "내 목소리 넣기"; $("voice-note").textContent = voices ? "내 목소리가 들어갔습니다. 내 1등이나 주제를 바꾸면 다시 녹음해야 해요." : "내 목소리를 넣으면 말하는 길이에 맞춰 장면이 바뀝니다."; }
$("quiet").onclick = () => { if (voices && !busy) { voices = null; voice(); void build(); } };
$("speak").onclick = async () => {
  if (busy || !film) return; player.stop(); const booth = $<HTMLDialogElement>("booth"), cues = film.plan.cues, mic = new Mic(); let at = -1;
  try { await mic.open(); } catch (e) { const n = (e as Error).name; say(n === "NotAllowedError" ? "마이크를 허용해야 녹음할 수 있어요. 주소창 옆 자물쇠에서 바꿀 수 있습니다." : n === "NotFoundError" ? "마이크를 찾지 못했습니다." : (e as Error).message); loop(); return; }
  const show = () => { const c = cues[at]; $("count").textContent = c ? `${at + 1} / ${cues.length}` : `${cues.length}줄을 한 번에 녹음합니다`; $("line").textContent = c ? c.speak : "시작을 누르고 보이는 문장을 읽으세요"; $("after").textContent = c ? (cues[at + 1] ? `다음: ${cues[at + 1].speak}` : "마지막 줄") : "한 줄 읽고 다음을 누르면 됩니다. 말투는 바꿔도 좋아요."; $("next").textContent = !c ? "시작" : cues[at + 1] ? "다음" : "끝내기"; };
  const quit = () => { mic.close(); booth.close(); loop(); }; $("stop").onclick = quit; booth.oncancel = (e) => { e.preventDefault(); quit(); };
  $("next").onclick = async () => {
    if (at < 0) { mic.start(); at = 0; show(); return; }
    if (at < cues.length - 1) { mic.next(); at++; show(); return; }
    $("next").textContent = "다듬는 중"; try { const got = await mic.finish(); if (got.filter((x) => x.length > 2000).length < cues.length / 2) throw new Error("목소리가 거의 들리지 않았습니다. 마이크를 확인해 주세요."); voices = got; voice(); booth.close(); await build(); } catch (e) { booth.close(); say((e as Error).message); loop(); }
  };
  show(); booth.showModal();
};

// ── 카메라로 같이 찍기 ──
$("shoot").onclick = async () => {
  if (busy) return; player.stop(); const b = $<HTMLButtonElement>("shoot"), box = $<HTMLDialogElement>("duet"); b.disabled = true;
  try { const { open } = await import("./duet.ts"); await open(box, topic, mine.value.trim(), give, copy); box.addEventListener("close", loop, { once: true }); } catch { say(navigator.onLine ? notice.broken : notice.offline); loop(); }
  b.disabled = false;
};

// ── 저장 ──
const stop = { now: false }; $("cancel").onclick = () => (stop.now = true);
$("save").onclick = async () => {
  if (busy || !film) return; busy = true; stop.now = false; player.stop(); $("save").hidden = true; $("play").hidden = true; $("bar").hidden = false; const bar = $("bar").querySelector("progress")!, g = stage.getContext("2d")!;
  for (const x of [mine, $<HTMLButtonElement>("speak"), $<HTMLButtonElement>("quiet")]) x.disabled = true;
  try {
    const made = await save(film, (k, slow) => { bar.value = k; draw(g, k * film!.plan.dur); say(slow ? `영상 길이만큼 걸립니다. 화면을 켜 두세요. ${Math.round(k * 100)}%` : `만드는 중 ${Math.round(k * 100)}%`); }, stop);
    Object.assign(window, { made: made.blob }); await hand(new File([made.blob], `${topic.label.replace(/\s/g, "-")}-${topic.week}.${made.ext}`, { type: made.blob.type }));
    const done = new Set<string>(JSON.parse(localStorage.getItem("done") ?? "[]")); done.add(topic.slug + topic.week); localStorage.setItem("done", JSON.stringify([...done])); mark();
  } catch (e) { say(e instanceof Cancelled ? "그만두었습니다." : `저장하지 못했습니다. ${(e as Error).message}`); }
  busy = false; for (const x of [mine, $<HTMLButtonElement>("speak"), $<HTMLButtonElement>("quiet")]) x.disabled = false; $("bar").hidden = true; $("save").hidden = false; $("play").hidden = false; loop();
};
/** 휴대폰은 공유 창으로, PC는 내려받기로 건넨다. 공유 창은 누른 직후에만 열린다 */
async function give(file: File): Promise<string> {
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return "건넸습니다. 사진첩이나 고른 앱에서 확인하세요."; } catch (e) { if ((e as Error).name === "AbortError") return "공유를 그만두었습니다. 다시 누르면 됩니다."; }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return `저장했습니다. 내려받기 폴더의 ${file.name}.${file.name.endsWith("webm") ? " 이 브라우저는 webm으로만 저장합니다. 인스타그램에는 mp4가 필요할 수 있어요." : ""}`;
}
async function hand(file: File) {
  if (!matchMedia("(pointer: coarse)").matches || !navigator.canShare?.({ files: [file] })) { say(await give(file)); return; }
  const b = Object.assign(document.createElement("button"), { textContent: "사진첩에 넣거나 바로 올리기" }); note.replaceChildren("영상이 완성됐습니다. ", b); b.onclick = () => void give(file); // 다 만든 뒤 단추를 한 번 더 누르게 한다
}
const mark = () => { const done = new Set<string>(JSON.parse(localStorage.getItem("done") ?? "[]")); for (const a of $("topics").querySelectorAll("a")) a.classList.toggle("done", done.has(a.dataset.slug! + topic.week)); };
async function copy(): Promise<string> { const p = post(topic, mine.value.trim()); try { await navigator.clipboard.writeText(`${p.title}\n\n${p.body}\n\n${p.tags.map((x) => `#${x}`).join(" ")}`); return "제목과 설명을 복사했습니다. 출처도 들어 있어요."; } catch { return "복사가 막혔습니다. 브라우저 설정을 확인해 주세요."; } }
$("copy").onclick = async () => say(await copy());
$("remind").onclick = () => { const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([ics(topic.week, location.origin + BASE, upcoming(topic.week, new Date()))], { type: "text/calendar" })), download: "next-story.ics" }); a.click(); $("remind").textContent = "파일을 열면 달력에 들어갑니다"; };
// ── 알림: 늦어진 답, 지켜보는 영상 ──
type Track = { id: string; url: string; seen: string };
const read = <T>(k: string, or: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "") as T; } catch { return or; } };
const tracks = () => read<Track[]>("tracks", []), keep = (x: Track[]) => localStorage.setItem("tracks", JSON.stringify(x));
const hits = (id: string) => cited(videos).filter((c) => c.id === id), newest = tally(videos).to;
const label = (slug: string) => all.find((t) => t.slug === slug)?.label ?? "";
const told = (id: string) => { const h = hits(id); return h.length ? `${day(h[0].week)} 주 ${h[0].ai}의 ${label(h[0].slug)} 답에 근거로 나왔습니다${h.length > 1 ? ` (모두 ${h.length}번)` : ""}` : `아직 질문 ${tally(videos).questions}개의 답에 나오지 않았습니다`; };
function drawTracks() {
  $("tracked").replaceChildren(...tracks().map((x) => { const li = document.createElement("li"), a = Object.assign(document.createElement("a"), { href: `https://youtu.be/${x.id}`, textContent: videos.titles[x.id] ?? x.url, target: "_blank", rel: "noreferrer" }), b = Object.assign(document.createElement("button"), { type: "button", textContent: "그만 보기", className: "plain" }), s = Object.assign(document.createElement("span"), { textContent: told(x.id) }); b.onclick = () => { keep(tracks().filter((y) => y.id !== x.id)); drawTracks(); }; li.append(a, s, b); return li; }));
}
$<HTMLFormElement>("track").onsubmit = (e) => {
  e.preventDefault(); const box = $<HTMLInputElement>("mine-url"), v = videoId(box.value), out = $("track-note");
  if (!v) { out.textContent = notice.notUrl; return; }
  keep([{ id: v.id, url: box.value.trim(), seen: newest }, ...tracks().filter((x) => x.id !== v.id)].slice(0, 20)); box.value = ""; out.textContent = `${told(v.id)}. 이 기기에 적어 뒀습니다.`; drawTracks();
};
const banner = (s: string) => { const b = $("banner"); b.hidden = false; b.append(Object.assign(document.createElement("span"), { textContent: s })); };
const days = late(topic.week, new Date()); if (days) banner(notice.stale(topic.week, days));
const waiting = tracks().filter((x) => x.seen < newest); // 지난번에 온 뒤로 새 답이 들어왔다
if (waiting.length) { const found = waiting.filter((x) => hits(x.id).some((h) => h.week > x.seen)); banner(found.length ? `지켜보던 영상 ${found.length}편을 AI가 근거로 들었습니다. ${told(found[0].id)}.` : `${day(newest)} 주의 새 답이 들어왔습니다. 지켜보던 영상 ${waiting.length}편은 아직 나오지 않았습니다.`); keep(tracks().map((x) => ({ ...x, seen: newest }))); }
addEventListener("offline", () => say(notice.offline));
drawTracks();
mark(); void build();
