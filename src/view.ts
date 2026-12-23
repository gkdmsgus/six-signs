// 첫 HTML. 빌드할 때 주소마다 미리 만들고(scripts/pages.ts), 브라우저에서는 main.ts가 이어받는다.
import { nextLook } from "./calendar.ts";
import { notice } from "./notice.ts";
import { portrait } from "./stage.js";
import { AIS, ask, day, facts, hook, josa, sign, source, spice, week, type Topic } from "./story.ts";
import { habit, odds, type History } from "./oracle.ts";
import { gap, gaps, shelf, tally, type Gap, type Videos } from "./videos.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const link = (t: Topic, text: string) => `<a href="${ask(t)}">${esc(text)}</a>`;
export const usable = (all: Topic[]) => all.filter((t) => spice(t) > 0).sort((a, b) => spice(b) - spice(a));

/** 화면에 늘어놓는 순서: 빈자리를 앞에, 나머지는 이야깃거리가 많은 순서로. 첫 화면과 main.ts가 같이 쓴다 */
export function lineup(all: Topic[], v: Videos): Topic[] {
  const list = usable(all), open = gaps(v, list.map((t) => t.slug)).filter((g) => g.empty).map((g) => list.find((t) => t.slug === g.slug)!);
  return [...open, ...list.filter((t) => !open.includes(t))];
}

/** 고른 주제에서 AI 여섯이 부른 1등. 자료 옆에 질문 링크와 측정 주를 단다 */
export function answers(t: Topic): string {
  const f = facts(t);
  return `<h2>이 대본에 쓴 답</h2><p>“${esc(t.question)}” ${link(t, `${day(t.week)} 주, GenRank.com 질문 보기`)}</p>
<ul class="said">${f.now.map((x, i) => `<li${f.changed[i] ? ' class="new"' : ""}><b>${x.ai}</b><span>${esc(sign(f, i).join(", ")) || "1등을 대지 않음"}</span>${f.changed[i] ? `<small>지난주에는 ${esc(f.was[i].join(", "))}</small>` : ""}</li>`).join("")}</ul>
<p class="small">각 AI의 답에서 1등으로 읽힌 이름입니다. GenRank.com 순위가 아니고, 품질 순서도 아닙니다.</p>`;
}
/** 여섯 주를 통틀어 일주일 만에 답을 바꾼 비율 */
export function finding(all: Topic[], h: History): string {
  const by = habit(h).sort((a, b) => b.moved / b.seen - a.moved / a.seen), [most] = by, calm = by.at(-1)!, pct = (x: { seen: number; moved: number }) => Math.round((x.moved / x.seen) * 100), w = { seen: by.reduce((n, x) => n + x.seen, 0), changed: by.reduce((n, x) => n + x.moved, 0) };
  const weeks = [...new Set(Object.values(h).flatMap((x) => Object.keys(x)))].sort();
  return `<h2>AI의 1등은 일주일 뒤 열에 ${["영", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟", "아홉", "열"][Math.round((w.changed / w.seen) * 10)]}꼴로 바뀝니다</h2>` + `<p>질문 ${Object.keys(h).length}개를 ${day(weeks[0])} 주부터 ${day(weeks.at(-1)!)} 주까지 매주 똑같이 던진 기록입니다. 이어진 두 주에 모두 1등을 댄 ${w.seen}번 가운데 <b>${w.changed}번</b>은 이름이 완전히 달라졌습니다. 가장 자주 바꾼 곳은 ${most.ai}(${pct(most)}%), 가장 덜 바꾼 곳은 ${calm.ai}(${pct(calm)}%)입니다. 이번 주에 여섯이 모두 같은 1등을 부른 질문은 ${week(all).shapes.all}개입니다.</p>
<p class="small">그래서 예언이 어렵습니다. 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></p>`;
}

/** 유튜브를 근거로 드는 AI는 누구인가. 숏츠를 올리는 사람에게 필요한 사실이라 만들기 바로 아래에 둔다 */
export function watchers(v: Videos): string {
  const w = tally(v), cited = w.by.reduce((n, x) => n + x.cited, 0), google = w.by.filter((x) => /Gemini|구글/.test(x.ai)).reduce((n, x) => n + x.cited, 0);
  const none = w.never.reduce((n, x) => n + x.answers, 0), sum = Math.max(...w.by.map((x) => x.cited / x.answers));
  return `<h2>유튜브를 근거로 드는 AI는 누구일까</h2>
<p class="lede">유튜브 영상을 근거로 든 답 ${cited}개 가운데 <b>${google}개가 구글 AI</b>였습니다. ${josa(w.never.map((x) => x.ai).join(", "), "은는")} 답 ${none}개에서 <b>한 번도</b> 들지 않았습니다.</p>
<ul class="eyes">${w.by.map((x, i) => { const k = x.cited / x.answers; return `<li class="${x.cited ? "sees" : "blind"}">${portrait(i, [0, 0.4], k > 0.1 ? "grin" : x.cited ? "smile" : "flat", !x.cited)}<b>${x.ai}</b><span>답 ${x.answers}개 중 ${x.cited}개</span><i style="--k:${(k / sum).toFixed(3)}"></i></li>`; }).join("")}</ul>
<p class="small">질문 ${w.questions}개, ${day(w.from)} ~ ${day(w.to)} 여섯 주의 답 ${w.answers}개에 달린 출처를 셌습니다. 출처: <a href="https://www.genrank.com/ko-kr/sources">GenRank.com</a>, 질문마다의 링크는 아래 영상 옆에 있습니다.</p>`;
}
/** 답 하나가 칸 하나. 영상을 근거로 들었으면 채운다 */
const reel = (g: Gap) => `<i class="reel" role="img" aria-label="답 ${g.asked}개 중 ${g.cited}개가 영상을 근거로 듦">${g.answers.map((x) => `<b${x ? ' class="on"' : ""}></b>`).join("")}</i>`;
/** 고른 주제가 빈자리인지 한 줄로 */
export function spot(v: Videos, t: Topic): string {
  const g = gap(v, t.slug), seen = `구글 AI 답 ${g.asked}개 중 ${g.cited}개가 유튜브를 근거로 들었`;
  return g.empty ? `<b class="flag">숏츠 빈자리</b>${seen}는데, 영상 ${g.films}편 중 숏츠는 0편입니다.` : g.cited ? `${seen}고, 영상 ${g.films}편 중 숏츠는 ${g.shorts}편입니다.` : `구글 AI의 답 ${g.asked}개 중 영상을 근거로 든 답이 없습니다.`;
}
/** 구글 AI가 영상을 찾는데 숏츠는 없는 주제. 여기서 바로 만들거나 찍는다 */
export function empties(v: Videos, list: Topic[], base: string): string {
  const all = gaps(v, list.map((t) => t.slug)), open = all.filter((g) => g.empty), w = tally(v), films = new Set(Object.values(v.log).flat(2).filter((x) => x !== null)), shorts = [...films].filter((x) => x.startsWith("s:")).length;
  const row = (g: Gap) => { const t = list.find((x) => x.slug === g.slug)!; return `<li><a href="${base}t/${t.slug}/"><strong>${esc(t.label)}</strong></a>${reel(g)}<span>답 ${g.asked}개 중 ${g.cited}개가 유튜브를 인용. 나온 영상 ${g.films}편, 숏츠 ${g.shorts}편${g.old ? `, 제목이 작년인 영상 ${g.old}편` : ""}. ${link(t, `${day(w.to)} 주 질문`)}</span></li>`; };
  return `<h2>구글 AI는 영상을 찾는데 숏츠가 없는 주제 ${open.length}개</h2>
<p class="lede">AI가 답의 근거로 든 유튜브 영상 ${films.size}편 가운데 <b>숏츠는 ${shorts}편뿐</b>입니다. 아래 주제에서는 구글 AI가 영상을 거듭 찾았는데, 근거로 나온 숏츠가 한 편도 없었습니다.</p>
${open.length ? `<ol class="gaps">${open.slice(0, 6).map(row).join("")}</ol>${open.length > 6 ? `<details><summary>빈자리 ${open.length - 6}개 더</summary><ol class="gaps" start="7">${open.slice(6).map(row).join("")}</ol></details>` : ""}` : `<p class="empty">${notice.noGap}</p>`}
<p class="small">한 칸이 답 하나입니다. ${day(w.from)} ~ ${day(w.to)} 여섯 주, 구글 AI 개요와 Gemini의 답을 셌습니다. 영상을 근거로 든 답이 세 개 이상이고 숏츠가 없으면 빈자리로 봅니다. 유튜브에 숏츠가 아예 없다는 뜻은 아니고, 여기 올린다고 AI가 꼭 근거로 드는 것도 아닙니다. 출처: <a href="https://www.genrank.com/ko-kr/sources">GenRank.com</a></p>`;
}
/** 여섯 얼굴 가운데 하나를 고르는 판. 아래에는 그 AI의 버릇이나 지난 팻말을 적는다 */
const board = (id: string, note: (i: number) => string, mood = "smile") => `<div class="bets" id="${id}" role="group">${AIS.map(([, ai], i) => `<button type="button" data-pick="${i}" aria-pressed="false">${portrait(i, [0, 0.2], mood)}<b>${ai}</b><small>${note(i)}</small></button>`).join("")}<button type="button" class="none" data-pick="-1" aria-pressed="false"><b>아무도 안 바꾼다</b></button></div>`;
/** 예언 걸기: AI마다 이 질문에서 몇 번 답을 바꿨는지 보고 고른다 */
export function bets(h: History, t: Topic): string { const o = odds(h, t.slug); return board("bets", (i) => (o[i].seen ? `${o[i].seen}번 중 ${o[i].moved}번 바꿈` : "기록 없음")); }
/** 지난주 팻말을 보고 지금 맞혀 보는 판. 답은 누른 뒤에 연다 */
export function trial(t: Topic): string {
  const f = facts(t); return `<h2>지난주로 먼저 맞혀 보세요</h2><p>${day(t.before)} 주에 여섯이 부른 ${esc(t.label)} 1등입니다. 일주일 뒤 <b>답을 바꾼 AI</b>를 한 명 고르세요. ${link(t, `${day(t.before)} 주와 ${day(t.week)} 주 질문 보기`)}</p>${board("trial", (i) => esc(f.was[i].slice(0, 2).join(", ")) || "1등을 대지 않음")}<div id="opened" role="status"></div>`;
}
/** 고른 주제의 답이 실제로 근거로 든 영상 */
export function shown(v: Videos, t: Topic): string {
  const list = shelf(v, t.slug), weeks = tally(v).weeks;
  const row = (c: (typeof list)[number]) => `<li><a href="https://youtu.be/${c.id}" target="_blank" rel="noreferrer">${esc(c.title)}</a><span>${c.shorts ? "숏츠, " : ""}${c.ais.join(", ")}가 ${c.times > 1 ? `${c.times}번 ` : ""}근거로 듦 ${link(t, `${day(c.week)} 주 질문 보기`)}</span></li>`;
  return `<h3>${esc(t.label)} 답이 근거로 든 영상${list.length ? ` ${list.length}편` : ""}</h3>${list.length ? `<ul class="films">${list.slice(0, 4).map(row).join("")}</ul>${list.length > 4 ? `<details><summary>나머지 ${list.length - 4}편</summary><ul class="films">${list.slice(4).map(row).join("")}</ul></details>` : ""}` : `<p class="empty">${esc(notice.noVideo(t.label, weeks))} ${link(t, "GenRank.com 질문 보기")}</p>`}`;
}

export function render(all: Topic[], slug: string | null, base: string, v: Videos, h: History): string {
  const list = lineup(all, v), empty = new Set(list.filter((t) => gap(v, t.slug).empty).map((t) => t.slug));
  if (!list.length) return `<header><a class="logo" href="${base}">팻말 들어</a></header><main class="sheet"><h1>이번 주는 쉽니다</h1><p class="empty">${notice.noTopic}</p></main>`;
  const next = nextLook(list[0].week).toISOString().slice(0, 10), t = list.find((x) => x.slug === slug) ?? list[0], href = (x: Topic) => `${base}t/${x.slug}/`;
  return `<header><a class="logo" href="${base}">팻말 들어</a><nav><a href="#oracle">예언</a><a href="#gaps">빈자리</a></nav></header>
<main>
<p id="banner" role="status" hidden></p><noscript><p class="empty">${notice.noScript}</p></noscript>
<div class="intro"><h1>${slug ? `${esc(t.label)} 숏츠 한 편 만들기` : "구글 AI는 영상을 찾는데 <br>숏츠가 없는 자리"}</h1>
<p>내일 올릴 숏츠가 없는 일요일 밤, 빈자리를 골라 AI 여섯과 같이 찍으세요.</p>
<a id="next-look" href="#vow"><b>${day(next)} 월요일</b><span>예언하면 이날 맞혔는지 알려 드려요</span></a></div>
<div class="studio">
<div class="view"><div class="tabs" role="group" aria-label="미리 보기 고르기"><button id="with" aria-pressed="true">같이 찍기</button><button id="alone" aria-pressed="false">영상만</button></div><div class="screen"><canvas id="stage" width="540" height="960" aria-label="${esc(t.label)} 영상 미리 보기"></canvas><img id="poster" src="${base}cover/${t.slug}.webp" alt="AI 여섯이 ${esc(t.label)} 1등 팻말을 든 장면" width="540" height="960"><button id="play" aria-label="소리와 함께 재생">소리 켜고 보기</button></div></div>
<div class="desk">
<section class="first"><h2>주제</h2><div class="chips" id="topics">${list.map((x, i) => `<a href="${href(x)}" data-slug="${x.slug}"${x === t ? ' aria-current="true"' : ""}${i > 6 && x !== t ? " data-far" : ""}${empty.has(x.slug) ? ' class="open"' : ""}>${esc(x.label)}</a>`).join("")}<button id="more">${list.length - 7}개 더</button></div><p id="hook">${esc(hook(facts(t), t.label))}</p><p id="spot">${spot(v, t)}</p><p class="small" id="from">${link(t, `${day(t.week)} 주, GenRank.com 질문 보기`)}</p><p id="part" hidden></p></section>
<section class="vow" id="vow"><h2>다음 주 예언</h2><p>누가 답을 바꿀까요? 맞았는지 ${day(next)} 월요일에 알려 드립니다.</p><div id="betting">${bets(h, t)}</div><p class="small" id="vow-note" role="status">고르면 마지막 장면에 들어가요.</p></section>
<section><h2><label for="mine">내 1등은?</label></h2><input id="mine" maxlength="14" autocomplete="off" placeholder="예: ${esc(facts(t).groups[0][0])}"><p class="small">적으면 마지막 장면에 들어가요.</p></section>
<section><h2>목소리</h2><div class="voice"><button id="quiet" aria-pressed="true">자막과 효과음</button><button id="speak" aria-pressed="false">내 목소리 넣기</button></div><p class="small" id="voice-note">내 목소리를 넣으면 말하는 길이에 맞춰 장면이 바뀝니다.</p></section>
<div class="make"><button id="shoot">AI 여섯이랑 같이 찍기</button><button id="save">영상만 저장</button><div id="bar" hidden><progress max="1" value="0"></progress><button id="cancel">그만두기</button></div><p id="note" role="status"></p></div><button id="copy" class="plain">올릴 제목과 설명 복사</button>
</div></div>
<section class="sheet" id="oracle"><div id="try">${trial(t)}</div><div id="record" hidden><h3>내 예언 기록</h3><p id="score"></p><ul id="vows"></ul></div></section>
<section class="sheet" id="gaps">${empties(v, list, base)}</section>
<section class="sheet" id="who">${watchers(v)}
<div id="shown">${shown(v, t)}</div>
<form id="track"><h3><label for="mine-url">올린 영상을 지켜볼까요?</label></h3><p>주소를 넣어 두면, 새 답이 들어온 뒤 다시 왔을 때 AI가 근거로 들었는지 먼저 알려 드립니다. 다음 답은 ${day(next)} 월요일입니다.</p><div><input id="mine-url" inputmode="url" autocomplete="off" placeholder="유튜브 주소"><button>지켜보기</button></div><p id="track-note" role="status"></p><ul id="tracked"></ul></form></section>
<section class="sheet" id="answers"><details><summary>대본의 근거가 된 답과 GenRank.com 링크 보기</summary><div id="said">${answers(t)}</div></details></section>
<section class="sheet" id="week">${finding(all, h)}<h3>이번 주 이야기 ${list.length}개</h3><ul class="stories">${list.map((x) => `<li><a href="${href(x)}">${esc(hook(facts(x), x.label))}</a> <small>${link(x, `${day(x.week)} 주 질문`)}</small></li>`).join("")}</ul><p><button id="remind" class="plain">다음 주 새 이야기 달력에 넣기</button></p></section>
</main>
<footer><p>AI 답변 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>. ${source(t).replace("출처: GenRank.com ", "")}에 잰 답입니다. 영상에는 출처가 자동으로 들어갑니다.</p><p>캐릭터, 효과음은 이 작품을 위해 코드로 만들었습니다. 만든 영상은 자유롭게 올려도 됩니다. 녹음한 목소리는 이 기기를 떠나지 않습니다.</p></footer>
<dialog id="booth"><p id="count"></p><p id="line"></p><p id="after"></p><div><button id="stop" class="plain">그만두기</button><button id="next">시작</button></div></dialog><dialog id="duet" aria-label="AI 여섯이랑 같이 찍기"></dialog>`;
}
