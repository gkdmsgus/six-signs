import raw from "./topics.json";
import book from "./videos.json";
import ledger from "./history.json";
import { Cancelled, draw, Mic, Player, reel, save, shoot, type Film } from "./film.ts";
import { daysTo, ics, inDays, late, nextLook, upcoming } from "./calendar.ts";
import { notice } from "./notice.ts";
import { judge, lapsed, moved, type History, type Judged, type Vow } from "./oracle.ts";
import { applyMeta, metaFor } from "./meta.ts";
import { first, second } from "./scene.ts";
import { cited, lead, recent, tally, videoId, type Videos } from "./videos.ts";
import { answers, at as askAt, bets, from, headline, lineup, MINE_EMPTY, named, render, shown, spot, tape, trial, vacant, WAGER, type Room } from "./view.ts";
import { AIS, ask, day, facts, hook, josa, post, vow, type Topic } from "./story.ts";
import "./style.css";

const BASE = import.meta.env.BASE_URL, all = raw as unknown as Topic[], whole = book as Videos, videos = recent(whole), past = ledger as History, list = lineup(all, videos);
const root = document.getElementById("app")!, slugOf = () => location.pathname.match(/\/t\/([^/]+)/)?.[1] ?? null;
const roomOf = (): Room => (/\/gaps\/?$/.test(location.pathname) ? "gaps" : /\/oracle\/?$/.test(location.pathname) ? "oracle" : "studio");
if (!root.firstElementChild) root.innerHTML = render(all, slugOf(), BASE, videos, past, roomOf());
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $<HTMLCanvasElement>("stage"), player = new Player(stage.getContext("2d", { alpha: false })!), note = $("note"), mine = $<HTMLInputElement>("mine");
// 글꼴 조각이 하나씩 바뀌면 제목이 얼룩져 보인다. 세 방에 쓰는 글자가 다 온 뒤 한 번에 바꾼다
void document.fonts.load('400 28px "Jua"', [...new Set(root.textContent)].join("")).then(() => document.documentElement.classList.add("fonts"), () => {});
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const read = <T>(k: string, or: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? "null") as T) ?? or; } catch { return or; } };
type Kept = Vow & { told?: boolean; label?: string };
const vows = () => read<Kept[]>("vows", []), keepVows = (x: Kept[]) => localStorage.setItem("vows", JSON.stringify(x.slice(0, 60)));
const mineFor = (t: Topic) => vows().find((v) => v.slug === t.slug && v.week === t.week)?.pick ?? null;
/** 2편을 만드는 중이면 지난 예언과 그 결과 */
type Part = { v: Vow; j: Judged; trial: boolean };
let part: Part | null = null;
/** 미리 보기: 같이 찍은 모습(견본)인가, 저장할 영상 그대로인가 */
let along = true;

let topic = list.find((t) => t.slug === slugOf()) ?? list[0], film: Film | null = null, voices: Float32Array[] | null = null, turn = 0, busy = false;
const say = (s: string) => (note.textContent = s);
const top = () => scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });

// ── 방: 찍기, 빈자리, 예언. 주소가 따로 있고, 옮겨 다녀도 고른 주제와 만들던 영상은 그대로다 ──
/** 방이나 주제를 옮길 때마다 그 주소의 제목, 설명, 공유 그림으로 바꾼다 */
const retitle = () => applyMeta(metaFor(list, videos, past, room, room === "studio" && chosen ? topic.slug : null), location.origin + BASE);
const visit = (path: string) => { if (location.pathname !== path) history.pushState(null, "", path); };
let room: Room = roomOf(), chosen = !!slugOf(); // chosen: 주제를 직접 골랐거나 주제 주소로 들어왔다
function go(r: Room, push = true) {
  if (busy && r !== "studio") return;
  const was = room; room = r;
  for (const x of ["studio", "gaps", "oracle"] as Room[]) $(x).hidden = x !== r;
  for (const a of document.querySelectorAll<HTMLAnchorElement>("nav a[data-room]")) if (a.dataset.room === r) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  if (push) visit(r === "studio" ? (chosen ? `${BASE}t/${topic.slug}/` : BASE) : `${BASE}${r}/`);
  retitle();
  if (r === "studio") { if (!player.playing && film && !calm) loop(); } else player.stop();
  if (was !== r) scrollTo(0, 0);
}

async function build(show: "loop" | "end" = "loop") {
  const my = ++turn; player.stop(); const slow = setTimeout(() => say(navigator.onLine ? notice.slow : notice.offline), 3500);
  try { const m = mine.value.trim(), pick = mineFor(topic), f = along ? await reel(part ? sequelShow(part) : first(topic, m, "me", pick, lead(videos, topic)), null, true) : part ? await reel(sequelShow(part), voices) : await shoot(topic, m, voices, pick, lead(videos, topic)); if (my !== turn) return; film = player.film = f; if ([notice.slow, notice.broken, notice.offline].includes(note.textContent!)) say(""); }
  catch { if (my === turn) { const again = Object.assign(document.createElement("button"), { textContent: "다시 만들기" }); again.onclick = () => { say(""); void build(show); }; note.replaceChildren(navigator.onLine ? notice.broken : notice.offline, again); } return; }
  finally { clearTimeout(slow); }
  $("poster").hidden = true; stage.parentElement!.style.background = film.look.soft; sound("mute");
  if (show === "end") player.still(film.end); else if (calm || room !== "studio") player.still(film.cover); else loop();
  $("play").hidden = false;
}
/** 저장하거나 목소리를 넣으려면 견본이 아니라 영상 그대로를 연다 */
async function plain() { if (along) { side(false); await build(); } }
function side(x: boolean) { along = x; $("with").setAttribute("aria-pressed", String(x)); $("alone").setAttribute("aria-pressed", String(!x)); }
$("with").onclick = () => { if (!busy && !along) { side(true); void build(); } }; $("alone").onclick = () => { if (!busy) void plain(); };
// 소리 없이 되풀이해서 보여 주다가, 누르면 처음부터 소리와 함께
const loop = () => { player.onend = loop; player.play(false); };
const SOUND = { mute: "소리 켜고 보기", stop: "멈추기", again: "다시 보기" };
const sound = (s: keyof typeof SOUND) => { $("play").dataset.state = s; $("play").setAttribute("aria-label", SOUND[s]); };
$("play").onclick = () => { if (player.playing && !player.muted) { player.stop(); sound("mute"); return; } player.onend = () => sound("again"); player.play(true); sound("stop"); };

function pick(t: Topic, push = true) {
  if (busy || (t === topic && !part)) return; topic = t; part = null; voices = null; voice(); mine.value = ""; say("");
  for (const a of document.querySelectorAll<HTMLElement>("#sheet .go")) if (a.dataset.slug === t.slug) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  $("topic-name").textContent = t.label;
  $("studio").querySelector("h1")!.innerHTML = headline(t.label); stage.setAttribute("aria-label", `${t.label} 영상 미리 보기`);
  mine.placeholder = `예: ${facts(t).groups[0][0]}`; $("hook").textContent = hook(facts(t), t.label); $("said").innerHTML = answers(t); $("shown").innerHTML = shown(videos, t); $("spot").innerHTML = spot(videos, t); $("tape").innerHTML = tape(videos, t); $("betting").innerHTML = bets(past, t); drawTrial(); drawVow(); drawPart(); $("from").innerHTML = from(t); $("hook-from").innerHTML = askAt(t);
  Object.assign($<HTMLAnchorElement>("to-vow"), { href: `${BASE}t/${t.slug}/`, textContent: `${t.label} 예언하러 가기` });
  if (push) visit(`${BASE}t/${t.slug}/`); if (room === "studio") retitle(); void build();
}
document.addEventListener("click", (e) => {
  const el = e.target as Element, a = el.closest<HTMLAnchorElement>("a[href]"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
  if (a.dataset.room) { e.preventDefault(); const r = a.dataset.room as Room; if (r !== room) go(r); else top(); return; }
  if (!a.pathname.startsWith(`${BASE}t/`)) return;
  const t = list.find((x) => a.pathname.includes(`/t/${x.slug}/`)); if (!t) return; e.preventDefault(); if (busy) return;
  const sheet = $<HTMLDialogElement>("sheet"); if (sheet.open) sheet.close();
  chosen = true; pick(t, false); go("studio", false); visit(`${BASE}t/${t.slug}/`); retitle();
  if (a.id === "to-vow") $("vow").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); else top();
});
addEventListener("popstate", () => {
  const r = roomOf(), s = slugOf();
  if (r === "studio") { chosen = !!s; pick(list.find((t) => t.slug === s) ?? list[0], false); $("studio").querySelector("h1")!.innerHTML = headline(chosen ? topic.label : null); }
  go(r, false);
});
{ // 주제 전체: 아래에서 올라오는 판
  const sheet = $<HTMLDialogElement>("sheet");
  $("more").onclick = () => { sheet.showModal(); sheet.querySelector("[aria-current]")?.scrollIntoView({ block: "center" }); };
  $("sheet-x").onclick = () => sheet.close(); sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); }; // 바깥을 누르면 닫는다
  sheet.querySelector(`[data-slug="${topic.slug}"]`)?.setAttribute("aria-current", "true");
}
{ // 개인정보: 이 기기에 남는 것을 보여 주고, 한 번에 지운다
  const box = $<HTMLDialogElement>("privacy"); $("privacy-open").onclick = () => { $("wipe-note").textContent = ""; box.showModal(); }; $("privacy-x").onclick = () => box.close(); box.onclick = (e) => { if (e.target === box) box.close(); };
  $("wipe").onclick = () => { for (const k of ["vows", "tracks", "done", "tried"]) localStorage.removeItem(k); part = null; drawPart(); drawVow(); drawRecord(); drawTracks(); drawTrial(); mark(); drawMine(); $("banner").hidden = true; $("wipe-note").textContent = "예언, 지켜보던 영상, 수첩을 모두 지웠어요."; if (!busy) void build(); };
}
let wait = 0; mine.oninput = () => { voices = null; voice(); clearTimeout(wait); wait = window.setTimeout(() => void build("end"), 350); };

// ── 목소리 ──
function voice() { $("quiet").setAttribute("aria-pressed", String(!voices)); $("speak").setAttribute("aria-pressed", String(!!voices)); $("speak").textContent = voices ? "다시 녹음하기" : "내 목소리 넣기"; $("voice-note").textContent = voices ? "내 목소리를 넣었어요. 내 1등이나 주제를 바꾸면 다시 녹음해야 해요." : "카메라 없이 받는 영상에 들어가요. 말하는 길이에 맞춰 장면이 바뀌어요."; }
$("quiet").onclick = () => { if (voices && !busy) { voices = null; voice(); void build(); } };
$("speak").onclick = async () => {
  if (busy || !film) return; await plain(); player.stop(); const booth = $<HTMLDialogElement>("booth"), cues = film.cues, mic = new Mic(); let at = -1;
  try { await mic.open(); } catch (e) { const n = (e as Error).name; say(n === "NotAllowedError" ? notice.micNo : n === "NotFoundError" ? notice.micNone : (e as Error).message); loop(); return; }
  const show = () => { const c = cues[at]; $("count").textContent = c ? `${at + 1} / ${cues.length}` : `${cues.length}줄을 한 번에 녹음해요`; $("line").textContent = c ? c.speak : "시작을 누르고 보이는 문장을 읽으세요"; $("after").textContent = c ? (cues[at + 1] ? `다음: ${cues[at + 1].speak}` : "마지막 줄") : "한 줄 읽고 다음을 누르면 돼요. 말투는 바꿔도 좋아요."; $("next").textContent = !c ? "시작" : cues[at + 1] ? "다음" : "끝내기"; };
  const quit = () => { mic.close(); booth.close(); loop(); }; $("stop").onclick = quit; booth.oncancel = (e) => { e.preventDefault(); quit(); };
  $("next").onclick = async () => {
    if (at < 0) { mic.start(); at = 0; show(); return; }
    if (at < cues.length - 1) { mic.next(); at++; show(); return; }
    $("next").textContent = "다듬는 중"; try { const got = await mic.finish(); if (got.filter((x) => x.length > 2000).length < cues.length / 2) throw new Error(notice.micQuiet); voices = got; voice(); booth.close(); await build(); } catch (e) { booth.close(); say((e as Error).message); loop(); }
  };
  show(); booth.showModal();
};

// ── 예언 ──
const name = (what: string) => `${topic.label.replace(/\s/g, "-")}-${what}-${topic.week}`;
const who = (pick: number) => (pick < 0 ? "아무도 안 바꾼다" : `${josa(AIS[pick][1], "이가")} 바꾼다`);
const tellOf = (t: { slug: string; label?: string }) => all.find((x) => x.slug === t.slug)?.label ?? t.label ?? "빠진 주제";
/** 가릴 수 있는 예언만 센다. 연습은 넣지 않는다 */
const score = () => { const got = vows().map((v) => judge(past, v)?.hit).filter((x) => typeof x === "boolean"); return { all: got.length, hit: got.filter(Boolean).length }; };
const sequelShow = (p: Part) => second(tellOf(p.v), p.v, p.j, p.trial ? { all: 0, hit: 0 } : score(), mineFor(topic), p.trial);
function sequelPost(p: Part) { const l = sequelShow(p).list.map((b) => b.say), t = topic; return { title: l[0].replace(/\.$/, ""), body: `${l.slice(1).join("\n")}\n\n각 AI의 답에서 1등으로 읽힌 이름을 견줬습니다. GenRank.com 순위가 아닙니다.\n출처: GenRank.com ${ask(t)}`, tags: ["AI", "예언", tellOf(p.v).replace(/\s/g, ""), "shorts"] }; }
const press = (box: HTMLElement, pick: number | null) => { for (const b of box.querySelectorAll<HTMLElement>("[data-pick]")) b.setAttribute("aria-pressed", String(pick !== null && Number(b.dataset.pick) === pick)); };
/** 나중에 그리는 자료에도 그 질문의 GenRank.com 링크와 측정 주를 붙인다 */
const cite = (slug: string, w: string) => { const s = document.createElement("span"), t = all.find((x) => x.slug === slug); s.className = "at"; if (t) s.innerHTML = askAt(t, w); return s; };
const button = (text: string, go: () => void, cls = "") => Object.assign(document.createElement("button"), { type: "button", textContent: text, className: cls, onclick: go });
function drawVow() {
  const pick = mineFor(topic), n = $("vow-note"); press($("betting"), pick); drawWager();
  if (pick === null) { n.textContent = "고르면 마지막 장면에 들어가요."; return; }
  n.replaceChildren(`적어 뒀어요. ${vow(pick)} `, button("예언 지우기", () => $("betting").querySelector<HTMLElement>("[aria-pressed=true]")?.click(), "plain"), button("확인하는 날 달력에 넣기", toCalendar, "plain"));
}
/** 첫 화면의 약속 한 줄. 급한 것부터 하나만 말한다: 수첩에서 바뀐 답, 건 예언, 기다리는 예언, 아니면 새 답이 들어오는 날 */
let turned = 0;
function drawWager() {
  const at = upcoming(topic.week, new Date()), when = inDays(daysTo(at, new Date())), pick = mineFor(topic), s = score(), wait = vows().filter((v) => !judge(past, v) && !lapsed(past, v)).length;
  const tally = s.all ? ` 지금까지 ${s.all}번 중 ${s.hit}번 맞힘.` : "", to = $<HTMLAnchorElement>("to-bet"), set = (note: string, go: string, href = "#vow") => { $("wager-note").textContent = note; to.textContent = go; to.setAttribute("href", href); };
  if (turned) set(`수첩의 주제 ${turned}개에서 1등이 바뀌었어요.`, "수첩 보기", "#book");
  else if (pick !== null) set(`${pick < 0 ? "아무도 안 바꾼다" : AIS[pick][1]}에 걸었어요. ${when} 공개.${tally}`, "예언 보기");
  else if (wait) set(`걸어 둔 예언 ${wait}개, ${when} 공개.${tally}`, "더 걸기");
  else set(WAGER.note, WAGER.go);
}
$("to-bet").onclick = (e) => { e.preventDefault(); $($<HTMLAnchorElement>("to-bet").getAttribute("href")!.slice(1)).scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); };
const toCalendar = () => { const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([ics(topic.week, `${location.origin}${BASE}`, upcoming(topic.week, new Date()), `예언 확인: ${topic.label}`)], { type: "text/calendar" })), download: "oracle.ics" }); a.click(); };
$("betting").onclick = (e: Event) => {
  const b = (e.target as Element).closest<HTMLElement>("[data-pick]"); if (!b || busy) return; const pick = Number(b.dataset.pick), rest = vows().filter((v) => v.slug !== topic.slug || v.week !== topic.week);
  keepVows(mineFor(topic) === pick ? rest : [{ slug: topic.slug, week: topic.week, pick, ep: nextEp(), label: topic.label }, ...rest]); voices = null; voice(); drawVow(); drawRecord(); drawMine(); void build("end");
};
/** 이 주제에서 앞서 건 예언이 있으면 그다음 편이다 */
const nextEp = () => { const before = vows().filter((v) => v.slug === topic.slug && v.week < topic.week && !lapsed(past, v)); return before.length ? Math.max(...before.map((v) => v.ep ?? 1)) + 1 : 1; };
/** 지난주로 해 보는 연습. 바로 결과를 열고 2편까지 볼 수 있다 */
$("try").onclick = (e) => {
  const b = (e.target as Element).closest<HTMLElement>("[data-pick]"); if (!b || $("trial").dataset.done) return; const n = Number(b.dataset.pick);
  localStorage.setItem("tried", JSON.stringify({ ...read<Record<string, number>>("tried", {}), [`${topic.slug}|${topic.before}`]: n })); openTrial(n); $("opened").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" });
};
function openTrial(n: number) {
  const v = { slug: topic.slug, week: topic.before, pick: n }, j = judge(past, v); if (!j) return; press($("trial"), v.pick); $("trial").dataset.done = "1"; for (const x of $("trial").querySelectorAll("button")) x.disabled = true; // 답을 본 뒤에는 다시 고를 수 없다
  const called = (names: string[]) => named(topic, names.slice(0, 2)) || "답 없음"; // 이름마다 그 이름의 GenRank.com 페이지
  const li = (i: number) => { const x = document.createElement("li"); if (j.moved[i]) x.className = "new"; x.append(Object.assign(document.createElement("b"), { textContent: AIS[i][1] }), Object.assign(document.createElement("span"), { innerHTML: j.moved[i] === false ? `그대로 ${called(j.now[i])}` : `${called(j.was[i])} → ${called(j.now[i])}` })); return x; };
  const list = document.createElement("ul"); list.className = "turned"; list.append(...AIS.map((_, i) => li(i)));
  $("opened").replaceChildren(Object.assign(document.createElement("p"), { className: `ruling${j.hit ? " hit" : ""}`, textContent: j.hit === null ? "가릴 수 없는 예언이에요" : j.hit ? "맞았어요!" : "빗나갔어요" }), list, cite(topic.slug, topic.week), button("이걸로 연습 영상 만들기", () => showPart({ v, j, trial: true }), "go2"));
}
const drawTrial = () => { $("try").innerHTML = trial(topic); const n = read<Record<string, number>>("tried", {})[`${topic.slug}|${topic.before}`]; if (n !== undefined) openTrial(n); };
function showPart(p: Part) { const t = all.find((x) => x.slug === p.v.slug); if (!t) return; chosen = true; if (t !== topic) pick(t, false); part = p; voices = null; voice(); drawPart(); go("studio"); void build(); top(); }
function drawPart() {
  const n = $("part"); n.hidden = !part; document.body.classList.toggle("two", !!part); if (!part) { $("hook").textContent = hook(facts(topic), topic.label); return; }
  $("hook").textContent = sequelShow(part).list[0].say; n.replaceChildren(Object.assign(document.createElement("b"), { className: "flag", textContent: part.trial ? "연습" : `${(part.v.ep ?? 1) + 1}편` }), part.j.hit === null ? "가릴 수 없는 예언이에요. " : part.j.hit ? "맞은 예언이에요. " : "빗나간 예언이에요. ", button("이번 주 답으로 돌아가기", () => { part = null; voices = null; voice(); drawPart(); void build(); }, "plain"));
}
/** 늘 보이는 약속: 다음 답이 열리는 날과, 그날 결과가 나올 내 예언 */
function drawNext() {
  const at = upcoming(topic.week, new Date()), left = daysTo(at, new Date()), wait = vows().filter((v) => !judge(past, v) && !lapsed(past, v)), s = score(), when = day(at.toISOString().slice(0, 10));
  const tab = $("next-look"); tab.classList.toggle("due", wait.length > 0); tab.querySelector("b")!.textContent = `${at.toISOString().slice(8, 10).replace(/^0/, "")}일 ${wait.length ? "결과" : "새 답"}`;
  tab.setAttribute("aria-label", `예언. ${when} 월요일에 새 답이 들어와요${wait.length ? `. 기다리는 내 예언 ${wait.length}개` : ""}`);
  $("next-note").textContent = `${wait.length ? `내 예언 ${wait.length}개의 결과가 ${inDays(left)} 나와요.` : "새 답이 들어오는 날이에요. 예언을 걸어 두면 이날 맞았는지 알려 드리고, 그 결과로 2편을 찍어요."}${s.all ? ` 지금까지 ${s.all}번 중 ${s.hit}번 맞혔어요.` : ""}`;
  for (const b of document.querySelectorAll(".sign")) b.textContent = `${when} 월요일`;
}
function drawRecord() {
  drawNext();
  const s = score(), all2 = vows(); $("score").hidden = !all2.length; $("vow-none").hidden = !!all2.length; $("vow-none").innerHTML = vacant(3, notice.noVow(upcoming(topic.week, new Date()).toISOString().slice(0, 10))); $("score").textContent = s.all ? `${s.all}번 중 ${s.hit}번 맞혔어요.` : "아직 결과가 나온 예언이 없어요.";
  $("vows").replaceChildren(...all2.map((v) => {
    const j = judge(past, v), li = document.createElement("li"), when = `${day(v.week)} 주 ${tellOf(v)}`; li.append(Object.assign(document.createElement("b"), { textContent: `${when}, ${who(v.pick)}` }), Object.assign(document.createElement("span"), { textContent: !j ? lapsed(past, v) ? notice.lapsed : nextLook(v.week) > new Date() ? `${day(nextLook(v.week).toISOString().slice(0, 10))} 월요일에 확인` : "새 답을 기다리는 중" : j.hit === null ? notice.void : j.hit ? "맞음" : "빗나감", className: j?.hit ? "hit" : "" }), cite(v.slug, j ? j.next : v.week));
    if (j && j.hit !== null && all.some((x) => x.slug === v.slug)) li.append(button(`${(v.ep ?? 1) + 1}편 만들기`, () => showPart({ v, j, trial: false }), "plain")); return li;
  }));
}
/** 다시 왔을 때: 결과가 나온 예언을 알린다. 첫 화면이면 이어지는 편을 바로 틀고, 다른 주소로 들어왔으면 단추로 연다 */
function openResults() {
  const got = vows().filter((v) => !v.told).flatMap((v) => { const j = judge(past, v); return j ? [{ v, j, trial: false }] : []; }); if (!got.length) return;
  const known = got.filter((x) => x.j.hit !== null), good = known.filter((x) => x.j.hit).length, main = known.filter((x) => all.some((t) => t.slug === x.v.slug)).sort((a, b) => Number(b.j.hit) - Number(a.j.hit))[0];
  const seen = () => keepVows(vows().map((v) => (judge(past, v) ? { ...v, told: true } : v)));
  if (!known.length) { banner(notice.void); seen(); return; }
  banner(known.length === 1 ? `${tellOf(known[0].v)} 예언, ${good ? "맞았어요!" : "빗나갔어요."}` : good ? `예언 ${known.length}개 중 ${good}개가 맞았어요.` : `예언 ${known.length}개가 모두 빗나갔어요.`);
  if (!main) { banner(notice.resting); seen(); return; }
  if (slugOf() || room !== "studio") { $("banner").append(button(`${(main.v.ep ?? 1) + 1}편 보기`, () => { seen(); $("banner").hidden = true; showPart(main); }, "open")); return; }
  const t = all.find((x) => x.slug === main.v.slug)!; if (t !== topic) pick(t, false); part = main; drawPart(); seen();
}

// ── 카메라로 같이 찍기 ──
$("shoot").onclick = async () => {
  if (busy) return; player.stop(); const b = $<HTMLButtonElement>("shoot"), box = $<HTMLDialogElement>("duet"); b.disabled = true;
  try { const { open } = await import("./duet.ts"); const p = part, t = topic, m = mine.value.trim(), pick = mineFor(t); await open(box, name(p ? "part2" : "with-me"), (side) => (p ? sequelShow(p) : first(t, m, side, pick, lead(videos, t))), (f) => { remember(t); return give(f); }, copy, watchThis, () => setTimeout(() => $("save").click(), 80), () => cite(t.slug, t.week)); box.addEventListener("close", () => { if (!busy && !calm) loop(); }, { once: true }); } catch { say(navigator.onLine ? notice.broken : notice.offline); loop(); }
  b.disabled = false;
};

// ── 저장 ──
const stop = { now: false }; $("cancel").onclick = () => (stop.now = true);
$("save").onclick = async () => {
  if (busy || !film) return; busy = true; await plain(); stop.now = false; player.stop(); document.body.classList.add("saving"); $("play").hidden = true; $("bar").hidden = false; const bar = $("bar").querySelector("progress")!, g = stage.getContext("2d")!;
  const off = [mine, $<HTMLButtonElement>("speak"), $<HTMLButtonElement>("quiet"), $<HTMLButtonElement>("shoot"), $<HTMLButtonElement>("save")]; for (const x of off) x.disabled = true;
  try {
    const made = await save(film!, (k, slow) => { bar.value = k; draw(g, film!, k * film!.dur); say(slow ? `영상 길이만큼 걸려요. 화면을 켜 두세요. ${Math.round(k * 100)}%` : `만드는 중 ${Math.round(k * 100)}%`); }, stop);
    Object.assign(window, { made: made.blob }); await hand(new File([made.blob], `${name(part ? "part2" : "signs")}.${made.ext}`, { type: made.blob.type }));
    remember(topic);
  } catch (e) { say(e instanceof Cancelled ? "그만뒀어요." : notice.notSaved((e as Error).message)); }
  busy = false; for (const x of off) x.disabled = false; $("bar").hidden = true; document.body.classList.remove("saving"); $("play").hidden = false; if (calm) player.still(film!.cover); else loop();
};
/** 휴대폰은 공유 창으로, PC는 내려받기로 건넨다. 공유 창은 누른 직후에만 열린다 */
async function give(file: File): Promise<string> {
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return "보냈어요. 사진첩이나 고른 앱에서 확인해 보세요."; } catch (e) { if ((e as Error).name === "AbortError") return "공유를 그만뒀어요. 다시 누르면 돼요."; }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return `저장했어요. 내려받기 폴더를 봐 주세요: ${file.name}${file.name.endsWith("webm") ? " 이 브라우저는 webm으로만 저장해요. 인스타그램에는 mp4가 필요할 수 있어요." : ""}`;
}
async function hand(file: File) {
  const text = button("올릴 글 복사하기", async () => say(await copy()), "plain");
  if (!matchMedia("(pointer: coarse)").matches || !navigator.canShare?.({ files: [file] })) { note.replaceChildren(await give(file), " ", text); return; }
  const b = Object.assign(document.createElement("button"), { textContent: "사진첩에 넣거나 바로 올리기" }); note.replaceChildren("영상을 다 만들었어요. ", b, text); b.onclick = () => void give(file); // 다 만든 뒤 단추를 한 번 더 누르게 한다
}
/** 찍거나 저장한 주제를 수첩에 적는다 */
function remember(t: Topic) { const done = new Set<string>(read<string[]>("done", [])); done.add(t.slug + t.week); localStorage.setItem("done", JSON.stringify([...done].slice(-60))); mark(); drawMine(); }
/** 내 수첩: 찍거나 예언을 건 주제마다, 그 뒤로 들어온 답에서 1등을 바꾼 AI가 몇인지 */
function drawMine() {
  const mine = new Map<string, { week: string; how: string }>(), put = (slug: string, week: string, how: string) => { const was = mine.get(slug); if (!was || week >= was.week) mine.set(slug, { week, how: was && was.week === week && was.how !== how ? "찍고 예언함" : how }); };
  for (const x of read<string[]>("done", [])) put(x.slice(0, -10), x.slice(-10), "찍음"); for (const v of vows()) put(v.slug, v.week, "예언함");
  const at = upcoming(topic.week, new Date()).toISOString().slice(0, 10); let changed = 0;
  const rows = [...mine].sort((a, b) => b[1].week.localeCompare(a[1].week)).slice(0, 4).map(([slug, m]) => {
    const t = all.find((x) => x.slug === slug), weeks = past[slug] ?? {}, newest = Object.keys(weeks).sort().at(-1), li = document.createElement("li"), text = document.createElement("span");
    text.append(Object.assign(document.createElement("b"), { textContent: tellOf({ slug }) }));
    if (newest && newest > m.week && weeks[m.week]) { const n = AIS.filter((_, i) => moved(weeks[m.week][i], weeks[newest][i])).length; if (n) changed++; text.append(Object.assign(document.createElement("span"), { className: n ? "new" : "", textContent: n ? `${day(m.week)} 주 뒤로 ${n}명이 1등을 바꿨어요` : `${day(newest)} 주에도 1등이 그대로예요` })); }
    else text.append(`${day(m.week)} 주에 ${m.how}. 새 답은 ${day(at)} 월요일`);
    text.append(" ", cite(slug, newest && newest > m.week ? newest : m.week)); li.append(text); if (t && list.includes(t)) li.append(Object.assign(document.createElement("a"), { href: `${BASE}t/${slug}/`, textContent: newest && newest > m.week ? "새 답으로 찍기" : "열기" })); return li;
  });
  $("book-list").replaceChildren(...rows); turned = changed; drawWager();
  $("book-note").textContent = !rows.length ? MINE_EMPTY : changed ? `수첩의 주제 ${changed}개에서 1등이 바뀌었어요. 새 답으로 한 편 더 찍을 수 있어요.` : `찍거나 건 주제 ${mine.size}개. 새 답이 들어오면 1등이 바뀌었는지 여기서 먼저 알려 드려요.`;
}
const mark = () => { const done = new Set<string>(JSON.parse(localStorage.getItem("done") ?? "[]")); for (const a of document.querySelectorAll<HTMLElement>("#sheet .go")) a.classList.toggle("done", done.has(a.dataset.slug! + topic.week)); };
async function copy(): Promise<string> { const p = part ? sequelPost(part) : post(topic, mine.value.trim(), mineFor(topic)); try { await navigator.clipboard.writeText(`${p.title}\n\n${p.body}\n\n${p.tags.map((x) => `#${x}`).join(" ")}`); return "제목과 설명을 복사했어요. 출처도 들어 있어요."; } catch { return notice.notCopied; } }
$("copy").onclick = async () => say(await copy());
$("remind").onclick = () => { const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([ics(topic.week, location.origin + BASE, upcoming(topic.week, new Date()))], { type: "text/calendar" })), download: "next-story.ics" }); a.click(); $("remind").textContent = "파일을 열면 달력에 들어가요"; };
// ── 알림: 늦어진 답, 지켜보는 영상 ──
type Track = { id: string; url: string; seen: string };
const tracks = () => read<Track[]>("tracks", []), keep = (x: Track[]) => localStorage.setItem("tracks", JSON.stringify(x));
const hits = (id: string) => cited(whole).filter((c) => c.id === id), newest = tally(videos).to;
const label = (slug: string) => all.find((t) => t.slug === slug)?.label ?? "";
const told = (id: string) => { const h = hits(id); return h.length ? `${day(h[0].week)} 주 ${h[0].ai}의 ${label(h[0].slug)} 답에 근거로 나왔어요${h.length > 1 ? ` (모두 ${h.length}번)` : ""}` : `아직 질문 ${tally(videos).questions}개의 답에 나오지 않았어요`; };
function drawTracks() {
  $("track-none").hidden = !!tracks().length;
  $("tracked").replaceChildren(...tracks().map((x) => { const li = document.createElement("li"), a = Object.assign(document.createElement("a"), { href: `https://youtu.be/${x.id}`, textContent: videos.titles[x.id] ?? x.url, target: "_blank", rel: "noreferrer" }), b = Object.assign(document.createElement("button"), { type: "button", textContent: "그만 보기", className: "plain" }), s = Object.assign(document.createElement("span"), { textContent: told(x.id) }); b.onclick = () => { keep(tracks().filter((y) => y.id !== x.id)); drawTracks(); }; const h = hits(x.id)[0]; if (h) s.append(" ", cite(h.slug, h.week)); li.append(a, s, b); return li; }));
}
/** 주소를 받아 지켜보기에 넣고, 화면에 띄울 말을 돌려준다 */
function watchThis(url: string): string | null {
  const v = videoId(url); if (!v) return null;
  keep([{ id: v.id, url: url.trim(), seen: newest }, ...tracks().filter((x) => x.id !== v.id)].slice(0, 20)); drawTracks(); return `${told(v.id)}. 이 기기에 적어 뒀어요.`;
}
$<HTMLFormElement>("track").onsubmit = (e) => {
  e.preventDefault(); const box = $<HTMLInputElement>("mine-url"), said = watchThis(box.value); $("track-note").textContent = said ?? notice.notUrl; if (said) box.value = "";
};
const banner = (s: string) => { const b = $("banner"); b.hidden = false; b.append(Object.assign(document.createElement("span"), { textContent: s })); };
const days = late(topic.week, new Date()); if (days) banner(notice.stale(topic.week, days));
const waiting = tracks().filter((x) => x.seen < newest); // 지난번에 온 뒤로 새 답이 들어왔다
if (waiting.length) { const found = waiting.filter((x) => hits(x.id).some((h) => h.week > x.seen)); banner(found.length ? `지켜보던 영상 ${found.length}편을 AI가 근거로 들었어요. ${told(found[0].id)}.` : `${day(newest)} 주의 새 답이 들어왔어요. 지켜보던 영상 ${waiting.length}편은 아직 안 나왔어요.`); keep(tracks().map((x) => ({ ...x, seen: newest }))); }
addEventListener("offline", () => say(notice.offline));
if (vows().length || read<string[]>("done", []).length) $("studio").classList.add("back"); // 다시 온 사람에게는 약속 한 줄이 영상보다 먼저 나온다
drawTracks(); drawVow(); drawRecord(); drawTrial(); drawMine(); openResults();
mark(); void build();
