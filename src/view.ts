// 첫 HTML. 빌드할 때 주소마다 미리 만들고(scripts/pages.ts), 브라우저에서는 main.ts가 이어받는다.
// 방이 셋이다: 찍기(studio), 빈자리(gaps), 예언(oracle). 한 번에 하나만 보인다.
import { nextLook } from "./calendar.ts";
import { notice } from "./notice.ts";
import { portrait } from "./stage.js";
import { AIS, ask, day, facts, hook, josa, pageOf, shape, shelfOf, sign, source, spice, week, type Topic } from "./story.ts";
import { sameFilm } from "./finding.ts";
import { habit, odds, type History } from "./oracle.ts";
import { gap, gaps, shelf, span, tally, type Gap, type Videos } from "./videos.ts";

export type { Room } from "./meta.ts";
import type { Room } from "./meta.ts";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const link = (t: Topic, text: string) => `<a href="${ask(t)}">${esc(text)}</a>`;
/** AI가 부른 이름. 그 이름의 GenRank.com 페이지가 있으면 링크로 */
export const named = (t: Topic, names: string[]) => names.map((n) => { const u = pageOf(t, n); return u ? `<a href="${u}">${esc(n)}</a>` : esc(n); }).join(", ");
/** 그 질문이 속한 카테고리 순위로 가는 링크 */
const shelfLink = (t: Topic, text = "카테고리 순위") => (shelfOf(t) ? ` <a class="nw" href="${shelfOf(t)}">${text}</a>` : "");
/** 자료 옆에 붙이는 짧은 링크: 그 질문과 측정 주 */
export const at = (t: Topic, w = t.week) => link(t, `${day(w)} 주 질문 보기`);
/** 고른 주제의 자료가 나온 곳: 질문 페이지(측정 주)와 카테고리 페이지 */
export const from = (t: Topic) => link(t, `${day(t.week)} 주, GenRank.com 질문 보기`) + shelfLink(t);
export const usable = (all: Topic[]) => all.filter((t) => spice(t) > 0).sort((a, b) => spice(b) - spice(a));
const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
/** 글자 옆에 붙이는 작은 그림 */
export const ICON = {
  cam: svg('<path d="M3.500 8.500h3.200l1.600-2.500h7.400l1.600 2.500h3.200v10.500h-17z"/><circle cx="12" cy="13.500" r="3.300"/>'),
  mute: svg('<path d="M4 9.500h3.500l4.500-4v13l-4.500-4H4z"/><path d="M16 9.500l4.500 5M20.500 9.500l-4.500 5"/>'),
  stop: svg('<path d="M8 6v12M16 6v12"/>'),
  again: svg('<path d="M5 12a7 7 0 1 0 2.300-5.200"/><path d="M4.500 4.500v3.500h3.500"/>'),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
};
/** 비어 있는 자리: 심심한 AI 하나와 다음에 할 일. 빈칸으로 두지 않는다. more는 이미 만든 HTML */
export const vacant = (who: number, text: string, more = "") => `<div class="vacant">${portrait(who, [0.5, 0.4], "flat")}<p>${esc(text)}${more ? ` ${more}` : ""}</p></div>`;
/** 여섯이 선반 위에 나란히 선 장식. look은 모두가 보는 쪽 */
export const row6 = (mood: string, look: [number, number] = [0, 0.2]) => `<div class="six" aria-hidden="true">${AIS.map((_, i) => portrait(i, look, mood)).join("")}</div>`;

/** 화면에 늘어놓는 순서: 빈자리를 앞에, 나머지는 이야깃거리가 많은 순서로. 첫 화면과 main.ts가 같이 쓴다 */
export function lineup(all: Topic[], v: Videos): Topic[] {
  const list = usable(all), open = gaps(v, list.map((t) => t.slug)).filter((g) => g.empty).map((g) => list.find((t) => t.slug === g.slug)!);
  return [...open, ...list.filter((t) => !open.includes(t))];
}

/** 고른 주제에서 AI 여섯이 부른 1등. 자료 옆에 질문 링크와 측정 주를 단다 */
export function answers(t: Topic): string {
  const f = facts(t);
  return `<h3>이 대본에 쓴 답</h3><p>“${esc(t.question)}” ${from(t)}</p>
<ul class="said">${f.now.map((x, i) => `<li${f.changed[i] ? ' class="new"' : ""}>${portrait(i, [0, 0.2], f.changed[i] ? "wobble" : x.names.length ? "smile" : "flat")}<b>${x.ai}</b><span>${named(t, sign(f, i)) || "1등을 대지 않음"}</span>${f.changed[i] ? `<small>지난주에는 ${named(t, f.was[i])}</small>` : ""}</li>`).join("")}</ul>
<p class="small">각 AI의 답에서 1등으로 읽힌 이름이에요. 이름을 누르면 그 이름의 GenRank.com 페이지로 가요. GenRank.com 순위도, 품질 순서도 아니에요.</p>`;
}
/** 모아 둔 주를 통틀어 일주일 만에 답을 바꾼 비율 */
export function finding(all: Topic[], h: History): string {
  const by = habit(h).sort((a, b) => b.moved / b.seen - a.moved / a.seen), [most] = by, calm = by.at(-1)!, pct = (x: { seen: number; moved: number }) => Math.round((x.moved / x.seen) * 100), w = { seen: by.reduce((n, x) => n + x.seen, 0), changed: by.reduce((n, x) => n + x.moved, 0) };
  const weeks = [...new Set(Object.values(h).flatMap((x) => Object.keys(x)))].sort();
  return `<h2>AI의 1등은 <span class="nw">일주일 만에</span> ${Math.round((w.changed / w.seen) * 100)}%가 바뀌어요</h2>` + `<p>질문 ${Object.keys(h).length}개를 ${day(weeks[0])} 주부터 ${day(weeks.at(-1)!)} 주까지 매주 똑같이 던진 기록이에요. 이어진 두 주에 모두 1등을 댄 ${w.seen.toLocaleString("ko-KR")}번 가운데 <b>${w.changed.toLocaleString("ko-KR")}번</b>은 이름이 완전히 달라졌어요. 가장 자주 바꾼 곳은 ${most.ai}(${pct(most)}%), 가장 덜 바꾼 곳은 ${calm.ai}(${pct(calm)}%)예요. 이번 주에 여섯이 모두 같은 1등을 부른 질문은 ${week(all).shapes.all}개예요.</p>
<p class="small">가장 자주 바뀐 질문: ${restless(all, h).map((t) => link(t, t.label)).join(", ")}. 링크는 그 질문의 GenRank.com 페이지예요. 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></p>`;
}

const KO = ["영", "한", "두", "세", "네", "다섯", "여섯"];
/** 데이터에서 찾은 것: 같은 영상을 다시 근거로 들고도 1등이 달라진다. 이름과 근거 영상을 주마다 이어 붙여야 보인다 */
export function sameEyes(all: Topic[], v: Videos, h: History, base: string): string {
  const f = sameFilm(v, h, (s) => all.some((t) => t.slug === s)), b = f.best, t = b && all.find((x) => x.slug === b.slug); if (!b || !t || !f.moved) return "";
  const n = b.weeks.length, every = b.moved === n - 1, open = spice(t) > 0;
  return `<section class="same" id="same"><h2>같은 영상을 보고도 1등을 바꿔요</h2>
<p>구글 AI 둘이 지난주와 <b>같은 유튜브 영상</b>을 다시 근거로 든 ${f.seen}번 가운데 <b>${f.moved}번</b>은 1등이 다른 이름이 됐어요. 근거가 그대로여도 답은 그대로가 아니에요.</p>
<div class="case">${portrait(b.ai, [0.3, 0.3], "wobble")}<p><b>${AIS[b.ai][1]}, ${esc(t.label)}</b>${KO[n] ?? n} 주 내내 <a href="https://youtu.be/${b.id}" target="_blank" rel="noreferrer">같은 영상</a>을 들면서 1등을 ${every ? "매주" : `${KO[b.moved] ?? b.moved} 번`} 바꿨어요.</p>
<ol>${b.weeks.map((w, i) => `<li><span>${day(w)} 주</span><b>${named(t, b.names[i].slice(0, 1)) || "1등을 대지 않음"}</b></li>`).join("")}</ol>
<p class="small">${link(t, `${day(b.weeks[0])} ~ ${day(b.weeks.at(-1)!)} 주, GenRank.com 질문 보기`)}${shelfLink(t)}${open ? ` <a href="${base}t/${t.slug}/">이 주제로 찍기</a>` : ""}</p></div>
<p class="small">질문 ${f.questions}개, ${day(f.from)} ~ ${day(f.to)} ${span(v)}. 두 주 모두 1등으로 읽힌 이름이 있는 답만 셌고, "DJI Neo"와 "DJI Neo 2"처럼 한쪽이 다른 쪽을 품는 이름은 같은 것으로 봤어요. 출처: <a href="https://www.genrank.com/ko-kr/sources">GenRank.com</a></p></section>`;
}
/** 여섯이 답을 가장 자주 바꾼 질문 셋 */
const restless = (all: Topic[], h: History) => { const n = (t: Topic) => odds(h, t.slug).reduce((a, x) => ({ s: a.s + x.seen, m: a.m + x.moved }), { s: 0, m: 0 }); return [...all].sort((a, b) => n(b).m / (n(b).s || 1) - n(a).m / (n(a).s || 1)).slice(0, 3); };
/** 유튜브를 근거로 드는 AI는 누구인가. 숏츠를 올리는 사람에게 필요한 사실이다 */
export function watchers(v: Videos, list: Topic[]): string {
  const w = tally(v), cited = w.by.reduce((n, x) => n + x.cited, 0), google = w.by.filter((x) => /Gemini|구글/.test(x.ai)).reduce((n, x) => n + x.cited, 0);
  const none = w.never.reduce((n, x) => n + x.answers, 0), sum = Math.max(...w.by.map((x) => x.cited / x.answers));
  return `<h2>유튜브를 근거로 드는 AI는 누구일까요</h2>
<p class="lede">유튜브 영상을 근거로 든 답 ${cited}개 가운데 <b>${google}개가 구글 AI</b>였어요. ${josa(w.never.map((x) => x.ai).join(", "), "은는")} 답 ${none}개에서 <b>한 번도</b> 들지 않았어요. <a href="https://www.genrank.com/ko-kr/sources">${day(w.to)} 주까지, GenRank.com 인용 출처 보기</a></p>
<ul class="eyes">${w.by.map((x, i) => { const k = x.cited / x.answers; return `<li class="${x.cited ? "sees" : "blind"}">${portrait(i, [0, 0.4], k > 0.1 ? "grin" : x.cited ? "smile" : "flat", !x.cited)}<b>${x.ai}</b><span>답 ${x.answers}개 중 ${x.cited}개</span><i style="--k:${(k / sum).toFixed(3)}"></i></li>`; }).join("")}</ul>
<p class="small">질문 ${w.questions}개, ${day(w.from)} ~ ${day(w.to)} ${span(v)}의 답 ${w.answers}개에 달린 출처를 셌어요. 유튜브를 가장 자주 인용한 질문: ${[...list].sort((a, b) => gap(v, b.slug).cited / (gap(v, b.slug).asked || 1) - gap(v, a.slug).cited / (gap(v, a.slug).asked || 1)).slice(0, 3).map((t) => link(t, t.label)).join(", ")}. 출처: <a href="https://www.genrank.com/ko-kr/sources">GenRank.com</a></p>`;
}
/** 답 하나가 칸 하나. 영상을 근거로 들었으면 채운다 */
const reel = (g: Gap) => `<i class="reel" role="img" aria-label="답 ${g.asked}개 중 ${g.cited}개가 영상을 근거로 듦">${g.answers.map((x) => `<b${x ? ' class="on"' : ""}></b>`).join("")}</i>`;
/** 고른 주제의 답을 필름 칸으로. 아래 한 문장(spot)과 같은 수다. 잰 답이 없으면 그리지 않는다 */
export const tape = (v: Videos, t: Topic) => { const g = gap(v, t.slug); return g.asked ? reel(g) : ""; };
/** 고른 주제가 빈자리인지 한 줄로 */
export function spot(v: Videos, t: Topic): string {
  const g = gap(v, t.slug), seen = `구글의 두 AI 답 ${g.asked}개 중 ${g.cited}개가 유튜브를 인용했`;
  return g.empty ? `<b class="flag">숏츠 빈자리</b>${seen}는데, 영상 ${g.films}편 중 숏츠는 0편.` : g.cited ? `${seen}고, 영상 ${g.films}편 중 숏츠는 ${g.shorts}편이에요.` : `구글의 두 AI 답 ${g.asked}개 중 유튜브를 인용한 답이 없어요.`;
}
/** 구글 AI가 영상을 찾는데 숏츠는 없는 주제. 줄을 누르면 그 주제로 찍으러 간다. tag는 제목의 단계 */
export function empties(v: Videos, list: Topic[], base: string, tag = "h2"): string {
  const all = gaps(v, list.map((t) => t.slug)), open = all.filter((g) => g.empty), w = tally(v), films = new Set(Object.values(v.log).flat(2).filter((x) => x !== null)), shorts = [...films].filter((x) => x.startsWith("s:")).length;
  const row = (g: Gap) => { const t = list.find((x) => x.slug === g.slug)!; return `<li><a class="go" href="${base}t/${t.slug}/"><strong>${esc(t.label)}</strong><em>이걸로 찍기</em></a>${reel(g)}<span>답 ${g.asked}개 중 ${g.cited}개가 유튜브를 인용. 나온 영상 ${g.films}편, 숏츠 ${g.shorts}편${g.old ? `, 제목이 작년인 영상 ${g.old}편` : ""}. <span class="nw">${link(t, `${day(w.to)} 주 질문`)}${shelfLink(t, "카테고리")}</span></span></li>`; };
  return `<${tag}>구글 AI는 영상을 찾는데 숏츠가 없는 주제 ${open.length}개</${tag}>
<p class="lede">AI가 답의 근거로 든 유튜브 영상 ${films.size}편 가운데 <b>숏츠는 ${shorts}편뿐</b>이에요. 아래 주제에서는 구글 AI가 영상을 거듭 찾았는데, 근거로 나온 숏츠가 한 편도 없었어요. <a href="https://www.genrank.com/ko-kr/sources">${day(w.to)} 주까지, GenRank.com 인용 출처 보기</a></p>
${open.length ? `<p class="small key"><b></b> 유튜브를 인용한 답 <b class="off"></b> 인용하지 않은 답</p><ol class="gaps">${open.slice(0, 6).map(row).join("")}</ol>${open.length > 6 ? `<details><summary>빈자리 ${open.length - 6}개 더</summary><ol class="gaps" start="7">${open.slice(6).map(row).join("")}</ol></details>` : ""}` : `<p class="empty">${notice.noGap}</p>`}
<p class="small">한 칸이 답 하나예요. ${day(w.from)} ~ ${day(w.to)} ${span(v)}, 구글 AI 개요와 Gemini의 답을 셌어요. 영상을 근거로 든 답이 세 개 이상이고 숏츠가 없으면 빈자리로 봐요. 유튜브에 숏츠가 아예 없다는 뜻은 아니고, 여기 올린다고 AI가 꼭 근거로 드는 것도 아니에요. 출처: <a href="https://www.genrank.com/ko-kr/sources">GenRank.com</a></p>`;
}
/** 여섯 얼굴 가운데 하나를 고르는 판. 아래에는 그 AI의 버릇이나 지난 팻말을 적는다 */
const board = (id: string, note: (i: number) => string, mood = "smile") => `<div class="bets" id="${id}" role="group">${AIS.map(([, ai], i) => `<button type="button" data-pick="${i}" aria-pressed="false">${portrait(i, [0, 0.2], mood)}<b>${ai}</b><small>${note(i)}</small></button>`).join("")}<button type="button" class="none" data-pick="-1" aria-pressed="false"><b>아무도 안 바꾼다</b></button></div>`;
/** 첫 화면의 약속 한 줄: 새 답이 들어오는 날과 걸어 둔 예언. 고르는 판은 아래 '버릇을 보고 걸기' 한 곳에만 둔다. 다시 온 사람에게는 이 줄이 맨 위에서 남은 날과 맞힌 기록, 수첩에서 바뀐 답을 알려 준다 */
export const WAGER = { note: "새 답이 와요.", go: "누가 바꿀지 걸기" };
export const wager = (next: string) => `<p class="wager" id="wager"><b class="sign">${day(next)} 월요일</b><span id="wager-note" role="status">${WAGER.note}</span> <a href="#vow" id="to-bet">${WAGER.go}</a></p>`;
/** 내 수첩: 찍거나 예언을 건 주제가 이 기기에 남고, 새 답이 들어오면 그 주제의 1등이 바뀌었는지 알려 준다. 목록은 main.ts가 채운다 */
export const MINE_EMPTY = "찍거나 예언을 건 주제가 여기 남아요. 월요일에 새 답이 들어오면, 그 주제의 1등이 바뀌었는지 여기서 먼저 알려 드려요.";
export const notebook = () => `<section class="book" id="book" aria-labelledby="book-h"><h2 id="book-h">내 수첩</h2><p id="book-note" role="status">${MINE_EMPTY}</p><ul id="book-list"></ul></section>`;
/** 예언 걸기: AI마다 이 질문에서 몇 번 답을 바꿨는지 보고 고른다 */
export function bets(h: History, t: Topic): string { const o = odds(h, t.slug); return board("bets", (i) => (o[i].seen ? `${o[i].seen}번 중 ${o[i].moved}번 바꿈` : "기록 없음")) + `<p class="small">이 질문에서 일주일 만에 1등 이름을 모두 바꾼 횟수예요. ${link(t, `${day(t.week)} 주까지, GenRank.com 질문 보기`)}</p>`; }
/** 지난주 팻말을 보고 지금 맞혀 보는 판. 답은 누른 뒤에 연다 */
export function trial(t: Topic): string {
  const f = facts(t); return `<h2>지난주 답으로 먼저 맞혀 보세요</h2><p>${day(t.before)} 주에 여섯이 부른 ${esc(t.label)} 1등이에요. 일주일 뒤 <b>답을 바꾼 AI</b>를 한 명 고르세요. 연습이라 기록에는 넣지 않아요. ${link(t, `${day(t.before)} 주와 ${day(t.week)} 주 질문 보기`)}</p>${board("trial", (i) => esc(f.was[i].slice(0, 2).join(", ")) || "1등을 대지 않음")}<div id="opened" role="status"></div>`;
}
/** 고른 주제의 답이 실제로 근거로 든 영상 */
export function shown(v: Videos, t: Topic): string {
  const list = shelf(v, t.slug), weeks = tally(v).weeks;
  const row = (c: (typeof list)[number]) => `<li><a href="https://youtu.be/${c.id}" target="_blank" rel="noreferrer">${esc(c.title)}</a><span>${c.shorts ? "숏츠, " : ""}${c.ais.join(", ")}가 ${c.times > 1 ? `${c.times}번 ` : ""}근거로 듦 ${link(t, `${day(c.week)} 주 질문 보기`)}</span></li>`;
  return `<h3>${esc(t.label)} 답이 근거로 든 영상${list.length ? ` ${list.length}편` : ""}</h3>${list.length ? `<ul class="films">${list.slice(0, 4).map(row).join("")}</ul>${list.length > 4 ? `<details><summary>나머지 ${list.length - 4}편</summary><ul class="films">${list.slice(4).map(row).join("")}</ul></details>` : ""}` : vacant(4, notice.noVideo(t.label, weeks), link(t, "GenRank.com 질문 보기"))}`;
}
/** 주제마다 이번 주 이야기를 몇 글자로 */
function kind(t: Topic): string {
  const f = facts(t), k = shape(f);
  return k === "flip" ? "지난주 1등이 뒤집힘" : k === "all" ? "모두 같은 1등" : k === "odd" ? "한 명만 다른 답" : k === "split" ? "1등이 갈림" : `${f.named}명 중 ${f.top![1]}명이 같은 1등`;
}
/** 찍기 방의 제목. 주제 주소로 들어오면 그 주제 이름으로 */
export const headline = (label: string | null) => (label ? `${esc(label)} 숏츠,<br>AI 여섯이랑 찍기` : "빈손을 들면 팻말이 쥐어져요<br>AI 여섯과 숏츠 찍기");

export function render(all: Topic[], slug: string | null, base: string, v: Videos, h: History, room: Room = "studio"): string {
  const list = lineup(all, v), empty = new Set(list.filter((t) => gap(v, t.slug).empty).map((t) => t.slug));
  const logo = `<a class="logo" href="${base}" data-room="studio"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="2.500" width="26" height="13" rx="4" fill="#fff" stroke="currentColor" stroke-width="2.500"/><path d="M8 31c-2-10 1-15.500 8-15.500s10 5.500 8 15.500z" fill="#57bd9b" stroke="currentColor" stroke-width="2"/><circle cx="13" cy="24" r="1.900" fill="currentColor"/><circle cx="19" cy="24" r="1.900" fill="currentColor"/></svg>팻말 들어</a>`;
  if (!list.length) return `<header class="top">${logo}</header><main><div class="room page"><h1>이번 주는 쉬어요</h1><p class="empty">${notice.noTopic}</p></div></main>`;
  const next = nextLook(list[0].week).toISOString().slice(0, 10), t = list.find((x) => x.slug === slug) ?? list[0], href = (x: Topic) => `${base}t/${x.slug}/`;
  const on = (r: Room) => (r === room ? "" : " hidden"), cur = (r: Room) => (r === room ? ' aria-current="page"' : "");
  return `<header class="top">${logo}<nav aria-label="둘러보기"><a href="${base}" data-room="studio"${cur("studio")}>찍기</a><a href="${base}gaps/" data-room="gaps"${cur("gaps")}>빈자리</a><a href="${base}oracle/" data-room="oracle" id="next-look"${cur("oracle")}>예언<b>${+next.slice(8)}일 새 답</b></a></nav></header>
<main>
<p id="banner" role="status" hidden></p><noscript><p class="empty">${notice.noScript}</p></noscript>
<div class="room studio" id="studio"${on("studio")}>
<div class="hero"><p class="kicker">내일 올릴 숏츠가 없는 밤, 카메라만 켜세요</p><h1>${headline(slug ? t.label : null)}</h1><ol class="how" aria-label="쓰는 순서"><li>찍기 누르기</li><li>빈손 들기</li><li>올리기</li></ol></div>
<div class="view"><div class="screen"><canvas id="stage" width="540" height="960" aria-label="${esc(t.label)} 영상 미리 보기"></canvas><img id="poster" src="${base}cover/${t.slug}.webp" alt="AI 여섯이 ${esc(t.label)} 1등 팻말을 든 장면" width="540" height="960"><div class="tabs" role="group" aria-label="미리 보기 고르기"><button type="button" id="with" aria-pressed="true"><span>같이 찍은 견본</span></button><button type="button" id="alone" aria-pressed="false"><span>영상만</span></button></div><button type="button" id="play" data-state="mute" aria-label="소리 켜고 보기">${ICON.mute}${ICON.stop}${ICON.again}</button></div></div>
<div class="pick"><h2 class="sr">주제 고르기</h2><div class="today" id="topics"><span>오늘 찍을 주제</span><button type="button" id="more" aria-haspopup="dialog"><b id="topic-name">${esc(t.label)}</b><em>바꾸기</em><span id="tape">${tape(v, t)}</span></button></div><p class="find"><span id="spot">${spot(v, t)}</span> <span id="from">${from(t)}</span></p><p id="part" hidden></p></div>
<div class="make"><p id="note" role="status"></p><div id="bar" hidden><progress max="1" value="0"></progress><button type="button" id="cancel">그만두기</button></div><button type="button" id="shoot">${ICON.cam}<span>AI 여섯이랑 같이 찍기</span></button><button type="button" id="save">영상만 받기</button></div>
${wager(next)}
<div class="about"><p class="line"><b>대본 첫 줄</b><span id="hook">${esc(hook(facts(t), t.label))}</span> <span class="at" id="hook-from">${at(t)}</span></p></div>
${sameEyes(all, v, h, base)}
<section class="vow" id="vow"><div class="head"><h2>버릇을 보고 걸기</h2><b class="sign">${day(next)} 월요일</b></div><p>다음 주에 답을 바꿀 AI를 한 명 고르세요. 영상 끝에 들어가고, 새 답이 들어오면 맞았는지 알려 드려요. 그 결과로 2편을 찍어요.</p><div id="betting">${bets(h, t)}</div><p class="small" id="vow-note" role="status">고르면 마지막 장면에 들어가요.</p></section>
${notebook()}
<section class="extra"><h2>내 것 넣기</h2>
<div class="field"><label for="mine">내 1등</label><input id="mine" maxlength="14" autocomplete="off" placeholder="예: ${esc(facts(t).groups[0][0])}"><p class="small">적으면 여섯 가운데 누가 나와 같은지 영상에서 말해요.</p></div>
<div class="field"><h3>목소리</h3><div class="voice"><button type="button" id="quiet" aria-pressed="true">자막과 효과음</button><button type="button" id="speak" aria-pressed="false">내 목소리 넣기</button></div><p class="small" id="voice-note">카메라 없이 받는 영상에 들어가요. 말하는 길이에 맞춰 장면이 바뀌어요.</p></div>
<button type="button" id="copy" class="plain">올릴 제목과 설명 복사하기</button></section>
<details class="proof" id="answers" open><summary><span>대본의 근거가 된 답과 영상 보기</span></summary><div id="said">${answers(t)}</div><div id="shown">${shown(v, t)}</div></details>
</div>
<div class="room page" id="gaps"${on("gaps")}>
<p class="kicker">어디에 올릴까요</p>${empties(v, list, base, "h1")}
<section class="who" id="who">${watchers(v, list)}</section>
<form id="track"><h2><label for="mine-url">올린 영상을 지켜볼까요?</label></h2><p>주소를 넣어 두면, 새 답이 들어온 뒤 다시 왔을 때 AI가 근거로 들었는지 먼저 알려 드려요. 다음 답은 ${day(next)} 월요일이에요.</p><div><input id="mine-url" inputmode="url" autocomplete="off" placeholder="유튜브 주소"><button>지켜보기</button></div><p id="track-note" role="status"></p><div id="track-none">${vacant(2, notice.noTrack)}</div><ul id="tracked"></ul></form>
</div>
<div class="room page" id="oracle"${on("oracle")}>
<p class="kicker">월요일마다 새 답이 들어와요</p><h1>다음 주, 누가 답을 바꿀까요</h1>
<p class="lede"><b class="sign">${day(next)} 월요일</b> <span id="next-note">새 답이 들어오는 날이에요. 예언을 걸어 두면 이날 맞았는지 알려 드리고, 그 결과로 2편을 찍어요.</span></p>
<p><a class="cta2" id="to-vow" href="${href(t)}">${esc(t.label)} 예언하러 가기</a></p>
<section id="record"><h2>내 예언 기록</h2><div id="vow-none">${vacant(3, notice.noVow(next))}</div><p id="score" hidden></p><ul id="vows"></ul></section>
<section id="try">${trial(t)}</section>
<section id="week">${row6("o", [0.5, -0.3])}${finding(all, h)}<p><button type="button" id="remind" class="plain">새 답이 들어오는 날 달력에 넣기</button></p></section>
</div>
</main>
<footer>${row6("smile")}<p>AI 답변 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>. ${source(t).replace("출처: GenRank.com ", "")}에 잰 답이에요. 영상에는 출처가 자동으로 들어가요.</p><p>캐릭터와 효과음은 이 작품을 위해 코드로 만들었어요. 만든 영상은 마음껏 올려도 돼요. 카메라 화면, 목소리, 예언은 이 기기를 떠나지 않아요. <button type="button" class="plain" id="privacy-open">개인정보: 이 기기에 남는 것과 지우기</button></p></footer>
<dialog id="privacy" aria-labelledby="privacy-h"><div class="bar"><h2 id="privacy-h">개인정보</h2><button type="button" class="x" id="privacy-x" aria-label="닫기">${ICON.x}</button></div>
<p>카메라 화면과 목소리는 이 기기 안에서만 영상이 돼요. 손을 들었는지도 이 기기 안에서 알아봐요. 어디로도 보내지 않고, 저장하거나 공유하는 것은 직접 누를 때뿐이에요. 계정도 없고 방문 기록도 모으지 않아요.</p>
<h3>이 브라우저에 적어 두는 것</h3><ul class="kept"><li>건 예언: 주제, 주, 고른 AI</li><li>지켜보기에 넣은 영상 주소</li><li>수첩: 찍거나 저장한 주제와 그 주</li><li>연습에서 고른 AI</li></ul>
<p class="small">브라우저의 저장 공간(localStorage)에만 있고, 아래 단추로 모두 지울 수 있어요. 글꼴은 Google Fonts에서, 손을 알아보는 모델은 Google의 MediaPipe 저장소에서 받아 와요. 받아 오기만 하고 카메라 화면은 보내지 않아요.</p>
<p><button type="button" id="wipe">기록 지우기</button></p><p id="wipe-note" role="status"></p></dialog>
<dialog id="sheet" aria-labelledby="sheet-h"><div class="bar"><h2 id="sheet-h">이번 주 주제 ${list.length}개</h2><button type="button" class="x" id="sheet-x" aria-label="닫기">${ICON.x}</button></div><p class="small">${day(t.week)} 주에 잰 답으로 만들어요. 붉은 점은 숏츠 빈자리예요. 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></p>
<ul class="menu">${list.map((x) => { const e = empty.has(x.slug), gx = gap(v, x.slug); return `<li><a class="go${e ? " open" : ""}" href="${href(x)}" data-slug="${x.slug}"${x === t ? ' aria-current="true"' : ""}><b>${esc(x.label)}</b><span>${e ? `숏츠 빈자리, 영상 ${gx.films}편 중 숏츠 0편` : kind(x)}</span></a>${link(x, "질문 보기")}</li>`; }).join("")}</ul></dialog>
<dialog id="booth" aria-label="목소리 녹음"><p id="count"></p><p id="line"></p><p id="after"></p><div><button type="button" id="stop" class="plain">그만두기</button><button type="button" id="next">시작</button></div></dialog><dialog id="duet" aria-label="AI 여섯이랑 같이 찍기"></dialog>`;
}
