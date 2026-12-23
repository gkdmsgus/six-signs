// 첫 HTML. 빌드할 때 주소마다 미리 만들고(scripts/pages.ts), 브라우저에서는 main.ts가 이어받는다.
import { nextLook } from "./calendar.ts";
import { notice } from "./notice.ts";
import { portrait } from "./stage.js";
import { ask, day, facts, hook, josa, sign, source, spice, week, type Topic } from "./story.ts";
import { shelf, tally, type Videos } from "./videos.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const link = (t: Topic, text: string) => `<a href="${ask(t)}">${esc(text)}</a>`;
export const usable = (all: Topic[]) => all.filter((t) => spice(t) > 0).sort((a, b) => spice(b) - spice(a));

/** 고른 주제에서 AI 여섯이 부른 1등. 자료 옆에 질문 링크와 측정 주를 단다 */
export function answers(t: Topic): string {
  const f = facts(t);
  return `<h2>${esc(t.label)}, AI들이 한 답</h2><p>“${esc(t.question)}” ${link(t, `${day(t.week)} 주, GenRank.com 질문 보기`)}</p>
<ul class="said">${f.now.map((x, i) => `<li${f.changed[i] ? ' class="new"' : ""}><b>${x.ai}</b><span>${esc(sign(f, i).join(", ")) || "1등을 대지 않음"}</span>${f.changed[i] ? `<small>지난주에는 ${esc(f.was[i].join(", "))}</small>` : ""}</li>`).join("")}</ul>
<p class="small">각 AI의 답에서 1등으로 읽힌 이름입니다. GenRank.com 순위가 아니고, 품질 순서도 아닙니다.</p>`;
}
export function finding(all: Topic[]): string {
  const w = week(all), [most] = w.by, calm = w.by.at(-1)!, pct = (x: { seen: number; changed: number }) => Math.round((x.changed / x.seen) * 100), t = all[0];
  return `<h2>AI의 1등은 일주일 뒤 열에 ${["영", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟", "아홉", "열"][Math.round((w.changed / w.seen) * 10)]}꼴로 바뀝니다</h2>` + `<p>질문 ${all.length}개를 ${day(t.before)} 주와 ${day(t.week)} 주에 똑같이 던진 기록을 견줬습니다. 두 주 모두 1등을 부른 ${w.seen}번 가운데 <b>${w.changed}번</b>은 이름이 완전히 달라졌습니다. 가장 자주 바꾼 곳은 ${most.ai}(${pct(most)}%), 가장 덜 바꾼 곳은 ${calm.ai}(${pct(calm)}%)입니다. 여섯이 모두 같은 1등을 부른 질문은 ${w.shapes.all}개뿐입니다.</p>
<p class="small">바뀐 답이 영상의 이야깃거리가 됩니다. 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></p>`;
}

/** 유튜브를 근거로 드는 AI는 누구인가. 숏츠를 올리는 사람에게 필요한 사실이라 만들기 바로 아래에 둔다 */
export function watchers(v: Videos): string {
  const w = tally(v), cited = w.by.reduce((n, x) => n + x.cited, 0), google = w.by.filter((x) => /Gemini|구글/.test(x.ai)).reduce((n, x) => n + x.cited, 0);
  const none = w.never.reduce((n, x) => n + x.answers, 0), sum = Math.max(...w.by.map((x) => x.cited / x.answers));
  return `<h2>내 숏츠를 올리면 어느 AI가 볼까</h2>
<p class="lede">유튜브 영상을 근거로 든 답 ${cited}개 가운데 <b>${google}개가 구글 AI</b>였습니다. ${josa(w.never.map((x) => x.ai).join(", "), "은는")} 답 ${none}개에서 <b>한 번도</b> 들지 않았습니다.</p>
<ul class="eyes">${w.by.map((x, i) => { const k = x.cited / x.answers; return `<li class="${x.cited ? "sees" : "blind"}">${portrait(i, [0, 0.4], k > 0.1 ? "grin" : x.cited ? "smile" : "flat", !x.cited)}<b>${x.ai}</b><span>답 ${x.answers}개 중 ${x.cited}개</span><i style="--k:${(k / sum).toFixed(3)}"></i></li>`; }).join("")}</ul>
<p class="small">질문 ${w.questions}개, ${day(w.from)} ~ ${day(w.to)} 여섯 주의 답 ${w.answers}개에 달린 출처를 셌습니다. 출처: <a href="https://www.genrank.com/ko-kr/sources">GenRank.com</a>, 질문마다의 링크는 아래 영상 옆에 있습니다.</p>`;
}
const tip = (v: Videos) => { const w = tally(v), all = w.by.reduce((n, x) => n + x.cited, 0), google = w.by.filter((x) => /Gemini|구글/.test(x.ai)).reduce((n, x) => n + x.cited, 0); return all ? `<a class="tip" href="#who">유튜브를 근거로 든 답, ${Math.round((google / all) * 100)}%가 구글 AI</a>` : ""; };
/** 고른 주제의 답이 실제로 근거로 든 영상 */
export function shown(v: Videos, t: Topic): string {
  const list = shelf(v, t.slug), weeks = tally(v).weeks;
  const row = (c: (typeof list)[number]) => `<li><a href="https://youtu.be/${c.id}" target="_blank" rel="noreferrer">${esc(c.title)}</a><span>${c.shorts ? "숏츠, " : ""}${c.ais.join(", ")}가 ${c.times > 1 ? `${c.times}번 ` : ""}근거로 듦 ${link(t, `${day(c.week)} 주 질문 보기`)}</span></li>`;
  return `<h3>${esc(t.label)} 답이 근거로 든 영상${list.length ? ` ${list.length}편` : ""}</h3>${list.length ? `<ul class="films">${list.slice(0, 4).map(row).join("")}</ul>${list.length > 4 ? `<details><summary>나머지 ${list.length - 4}편</summary><ul class="films">${list.slice(4).map(row).join("")}</ul></details>` : ""}` : `<p class="empty">${esc(notice.noVideo(t.label, weeks))} ${link(t, "GenRank.com 질문 보기")}</p>`}`;
}

export function render(all: Topic[], slug: string | null, base: string, v: Videos): string {
  const list = usable(all);
  if (!list.length) return `<header><a class="logo" href="${base}">팻말 들어</a></header><main class="sheet"><h1>이번 주는 쉽니다</h1><p class="empty">${notice.noTopic}</p></main>`;
  const next = nextLook(list[0].week).toISOString().slice(0, 10), t = list.find((x) => x.slug === slug) ?? list[0], href = (x: Topic) => `${base}t/${x.slug}/`;
  return `<header><a class="logo" href="${base}">팻말 들어</a><nav><a href="#who">누가 볼까</a><a href="#week">이번 주 이야기</a></nav></header>
<main>
<p id="banner" role="status" hidden></p><noscript><p class="empty">${notice.noScript}</p></noscript>
<div class="intro"><h1>${slug ? `${esc(t.label)} 숏츠 한 편 만들기` : "숏츠 올릴 게 없는 날, AI 여섯이 팻말을 듭니다"}</h1>
<p>AI들이 이번 주에 부른 1등이 세로 영상이 됩니다. 골라서 저장하고 바로 올리세요.</p>${tip(v)}</div>
<div class="studio">
<div class="screen"><canvas id="stage" width="540" height="960" aria-label="${esc(t.label)} 영상 미리 보기"></canvas><img id="poster" src="${base}cover/${t.slug}.webp" alt="AI 여섯이 ${esc(t.label)} 1등 팻말을 든 장면" width="540" height="960"><button id="play" aria-label="소리와 함께 재생">소리 켜고 보기</button></div>
<div class="desk">
<section class="first"><h2>주제</h2><div class="chips" id="topics">${list.map((x, i) => `<a href="${href(x)}" data-slug="${x.slug}"${x === t ? ' aria-current="true"' : ""}${i > 8 && x !== t ? " data-far" : ""}>${esc(x.label)}</a>`).join("")}<button id="more">${list.length - 9}개 더</button></div><p id="hook">${esc(hook(facts(t), t.label))}</p><p class="small" id="from">${link(t, `${day(t.week)} 주, GenRank.com 질문 보기`)}</p></section>
<section><h2><label for="mine">내 1등은?</label></h2><input id="mine" maxlength="14" autocomplete="off" placeholder="예: ${esc(facts(t).groups[0][0])}"><p class="small">적으면 마지막 장면에 들어가요.</p></section>
<section><h2>목소리</h2><div class="voice"><button id="quiet" aria-pressed="true">자막과 효과음</button><button id="speak" aria-pressed="false">내 목소리 넣기</button></div><p class="small" id="voice-note">내 목소리를 넣으면 말하는 길이에 맞춰 장면이 바뀝니다.</p></section>
<div class="make"><button id="save">영상 저장하기</button><div id="bar" hidden><progress max="1" value="0"></progress><button id="cancel">그만두기</button></div><p id="note" role="status"></p></div><button id="copy" class="plain">올릴 제목과 설명 복사</button>
</div></div>
<section class="sheet" id="who">${watchers(v)}
<div id="shown">${shown(v, t)}</div>
<form id="track"><h3><label for="mine-url">올린 영상을 지켜볼까요?</label></h3><p>주소를 넣어 두면, 새 답이 들어온 뒤 다시 왔을 때 AI가 근거로 들었는지 먼저 알려 드립니다. 다음 답은 ${day(next)} 월요일입니다.</p><div><input id="mine-url" inputmode="url" autocomplete="off" placeholder="https://youtube.com/shorts/…"><button>지켜보기</button></div><p id="track-note" role="status"></p><ul id="tracked"></ul></form></section>
<section class="sheet" id="answers">${answers(t)}</section>
<section class="sheet" id="week">${finding(all)}<h3>이번 주 이야기 ${list.length}개</h3><ul class="stories">${list.map((x) => `<li><a href="${href(x)}">${esc(hook(facts(x), x.label))}</a> <small>${link(x, `${day(x.week)} 주 질문`)}</small></li>`).join("")}</ul><p><button id="remind" class="plain">다음 주 새 이야기 달력에 넣기</button></p></section>
</main>
<footer><p>AI 답변 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>. ${source(t).replace("출처: GenRank.com ", "")}에 잰 답입니다. 영상에는 출처가 자동으로 들어갑니다.</p><p>캐릭터, 효과음은 이 작품을 위해 코드로 만들었습니다. 만든 영상은 자유롭게 올려도 됩니다. 녹음한 목소리는 이 기기를 떠나지 않습니다.</p></footer>
<dialog id="booth"><p id="count"></p><p id="line"></p><p id="after"></p><div><button id="stop" class="plain">그만두기</button><button id="next">시작</button></div></dialog>`;
}
