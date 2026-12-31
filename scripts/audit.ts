// 빌드해서 나온 모든 페이지를 점검한다. 하나라도 이상하면 실패한다.
import { existsSync, globSync, readFileSync } from "node:fs";

const BASE = "/six-signs/", SITE = `https://gkdmsgus.github.io${BASE}`;
const pages = globSync("dist/**/index.html").map((p) => p.replaceAll("\\", "/"));
const bad: string[] = [];
const seen = new Map<string, string>(); let rested = 0;
for (const p of pages) {
  const t = readFileSync(p, "utf8"), no = (why: string) => bad.push(`${p}: ${why}`);
  const pick = (re: RegExp) => t.match(re)?.[1] ?? "";
  for (const [what, v] of [["제목", pick(/<title>(.*?)<\/title>/)], ["설명", pick(/name="description" content="(.*?)"/)]]) {
    if (!v) no(`${what} 없음`);
    else if (seen.has(what + v)) no(`${what}이 ${seen.get(what + v)}와 같음`);
    seen.set(what + v, p);
  }
  const og = pick(/og:image" content="(.*?)"/);
  if (!og.startsWith(SITE) || !existsSync(`dist/${og.slice(SITE.length)}`)) no(`공유 그림 없음 ${og}`);
  // 주제마다 제 공유 그림을 쓴다
  const id = p.match(/^dist\/t\/([^/]+)\//)?.[1];
  if (id && og !== `${SITE}og/${id}.png`) no(`공유 그림이 그 주제 것이 아님 ${og}`);
  if (pick(/rel="canonical" href="(.*?)"/) !== SITE + p.slice(5, -10)) no("대표 주소가 다름");
  const text = t.slice(t.indexOf('<div id="app">')).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  if (text.length < 300) no(`첫 HTML의 글이 ${text.length}자뿐`);
  if (/undefined|NaN|\[object/.test(text)) no("깨진 글자");
  if (!/https:\/\/www\.genrank\.com\/ko-kr\/q\//.test(t) && !/최근 9주 답에서는 나오지 않았습니다/.test(t)) no("GenRank 질문 링크 없음");
  if (/noindex/.test(t)) no("검색을 막음");
  // 이번 주에 쉬는 주제의 쪽: 영상 도구가 없고, 쉬는 까닭과 측정 주, 그 질문의 GenRank 링크, 이번 주에 찍을 주제가 있다
  if (!t.includes('id="save"')) {
    if (!id || !/이번 주에 쉬어요/.test(text) || !/\d+월 \d+일 주에는/.test(text) || !/출처: GenRank\.com \d+월 \d+일 주 질문/.test(text) || !t.includes('<html class="fonts"') || (t.match(/href="\/six-signs\/t\//g)?.length ?? 0) < 8) no("쉬는 주제의 안내가 모자람");
    for (const [, h] of t.matchAll(/(?:href|src)="(\/six-signs\/[^"#?]*)/g)) { const f = `dist/${decodeURIComponent(h.slice(BASE.length))}`; if (!existsSync(f.endsWith("/") ? `${f}index.html` : f)) no(`끊긴 링크 ${h}`); }
    rested++; continue;
  }
  // 찍기 방: 영상 바로 아래 주제를 고르는 자리에, 발견 한 문장과 그 질문의 GenRank 링크와 측정 주가 붙어 있다
  const pickAt = t.indexOf('<div class="pick">'), spotAt = t.slice(pickAt, t.indexOf('<div class="about">'));
  const chosen = id ?? t.match(/data-slug="([^"]+)" aria-current="true"/)?.[1] ?? "";
  if (pickAt < t.indexOf('class="screen"')) no("영상이 주제보다 뒤에 있음");
  if (!/<span id="spot">[^<]*(<b class="flag">숏츠 빈자리<\/b>)?구글의 두 AI 답 \d+개[^<]*<\/span>/.test(spotAt)) no("주제 옆에 발견 문장 없음");
  if (!spotAt.includes(`href="https://www.genrank.com/ko-kr/q/${chosen}"`) || !/\d+월 \d+일 주/.test(spotAt.replace(/<[^>]+>/g, ""))) no("발견 문장 옆에 그 질문의 링크나 측정 주가 없음");
  // 자료 옆 링크는 세 가지다: 질문(/q/), 카테고리(/c/), 그리고 AI가 부른 이름마다 그 이름의 페이지(/e/)
  if (!/href="https:\/\/www\.genrank\.com\/ko-kr\/c\/[^"]+"/.test(spotAt)) no("발견 문장 옆에 카테고리 링크가 없음");
  const saidAt = t.match(/<ul class="said">([\s\S]*?)<\/ul>/)?.[1] ?? ""; for (const [, li] of saidAt.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)) if (!/1등을 대지 않음/.test(li) && !/href="https:\/\/www\.genrank\.com\/ko-kr\/e\/[^"]+"/.test(li)) no("AI가 부른 이름에 그 이름의 GenRank 페이지 링크가 없음");
  // 찾은 것: 수, 주마다의 이름과 그 이름의 페이지, 질문 링크가 한 칸에 있고, 찍기 단추보다 뒤에 온다
  const same = t.match(/<section class="same" id="same">[\s\S]*?<\/section>/)?.[0] ?? ""; if (same) { if (!/\d+번 가운데 <b>\d+번<\/b>/.test(same) || !/ko-kr\/q\//.test(same) || !/youtu\.be\//.test(same) || t.indexOf('id="same"') < t.indexOf('id="shoot"')) no("찾은 것에 수나 링크가 모자람"); for (const [, li] of same.matchAll(/<li>([\s\S]*?)<\/li>/g)) if (!/ko-kr\/e\/|1등을 대지 않음/.test(li)) no("찾은 것의 이름에 링크 없음"); }
  if (!/id="hook-from"><a href="https:\/\/www\.genrank\.com\/ko-kr\/q\//.test(t)) no("대본 첫 줄 옆에 질문 링크 없음");
  if (!/<details class="proof" id="answers" open>/.test(t)) no("답과 근거 영상이 접혀 있음");
  // 접어 둔 곳을 빼고도, 수가 나오는 묶음마다 질문 링크가 있다
  const openText = t.replace(/<details[\s\S]*?<\/details>/g, ""), q = /href="https:\/\/www\.genrank\.com\/ko-kr\/q\/[^"]+"/;
  for (const [what, re] of [["예언 걸기", /id="betting">[\s\S]*?<\/section>/], ["연습", /id="try">[\s\S]*?<\/section>/], ["빈자리 목록", /<ol class="gaps">[\s\S]*?<\/ol>/]] as const) { const part = openText.match(re)?.[0] ?? ""; if (!q.test(part)) no(`${what}에 질문 링크 없음`); }
  for (const [, li] of (openText.match(/<ol class="gaps">([\s\S]*?)<\/ol>/)?.[1] ?? "").matchAll(/<li>([\s\S]*?)<\/li>/g)) if (!q.test(li) || !/\d+월 \d+일 주/.test(li)) no("빈자리 줄에 질문 링크나 측정 주 없음");
  for (const [, li] of (t.match(/<ul class="menu">([\s\S]*?)<\/ul>/)?.[1] ?? "").matchAll(/<li>([\s\S]*?)<\/li>/g)) if (!q.test(li)) no("주제 판의 줄에 질문 링크 없음");
  // 첫 화면의 한 줄 목적과 다시 올 까닭
  if (!/<h1>(빈손을 들면 팻말이 쥐어져요<br>AI 여섯과 숏츠 찍기|[^<]+ 숏츠,<br>AI 여섯이랑 찍기)</.test(t)) no("찍기 방의 제목이 없음");
  if (!/id="next-look"[^>]*>예언<b>\d+일 새 답<\/b>/.test(t)) no("메뉴에 다음 답이 들어오는 날이 없음");
  if (!/id="wager"><b class="sign">\d+월 \d+일 월요일<\/b>[\s\S]*?id="to-bet"/.test(t)) no("첫 화면에 다음 답이 들어오는 날과 예언으로 가는 길이 없음");
  if (!/<ol class="how"[^>]*>(<li>[^<]+<\/li>){3}<\/ol>/.test(t) || !/id="more"[^>]*><b id="topic-name">[^<]+<\/b>/.test(t)) no("첫 화면에 쓰는 순서나 골라 둔 주제가 없음");
  { const s = t.slice(t.indexOf('id="studio"'), t.indexOf('id="gaps"')); if ((s.match(/class="bets"/g)?.length ?? 0) !== 1 || s.indexOf('id="shoot"') > s.indexOf('id="vow"') || s.indexOf('id="vow"') > s.indexOf('id="book"')) no("찍기 방의 차례가 다름: 찍기 단추, 예언 판 하나, 수첩"); }
  // 처음 온 사람에게 비어 있는 자리(예언 기록, 지켜보는 영상)는 빈칸이 아니라 안내로 보인다. 필름 칸의 수는 옆 문장의 답 수와 같다
  if (!/id="vow-none"><div class="vacant">[\s\S]*?아직 건 예언이 없어요/.test(t) || !/id="track-none"><div class="vacant">[\s\S]*?아직 지켜보는 영상이 없어요/.test(t)) no("비어 있는 자리에 안내가 없음");
  { const n = Number(spotAt.match(/구글의 두 AI 답 (\d+)개/)?.[1] ?? 0), cells = (spotAt.match(/<span id="tape">([\s\S]*?)<\/span>/)?.[1].match(/<b[ >]/g) ?? []).length; if (cells !== n) no(`필름 칸 ${cells}개가 답 ${n}개와 다름`); }
  if (!/id="book"[\s\S]*?내 수첩[\s\S]*?1등이 바뀌었는지/.test(t)) no("첫 화면에 내 수첩이 없음");
  // 방 셋 가운데 그 주소의 방 하나만 열려 있다
  const want = p === "dist/gaps/index.html" ? "gaps" : p === "dist/oracle/index.html" ? "oracle" : "studio", shownRooms = [...t.matchAll(/<div class="room[^"]*" id="(\w+)"( hidden)?>/g)].filter((m) => !m[2]).map((m) => m[1]);
  if (shownRooms.join() !== want) no(`열린 방이 ${shownRooms.join() || "없음"}, ${want}이어야 함`);
  if (!new RegExp(`data-room="${want}"[^>]*aria-current="page"`).test(t)) no("메뉴에 지금 방 표시가 없음");
  if (!/출처: <a href="https:\/\/www\.genrank\.com\/ko-kr/.test(t)) no("출처 표시 없음");
  // AI 답에서 옮긴 문장 옆에는 어느 주, 어느 질문인지와 GenRank 질문 링크가 있다
  for (const [, li] of (t.match(/<ul class="quotes">([\s\S]*?)<\/ul>/)?.[1] ?? "").matchAll(/<li>([\s\S]*?)<\/li>/g)) {
    const plain = li.replace(/<!-- -->/g, "");
    if (!/href="https:\/\/www\.genrank\.com\/ko-kr\/q\/[^"]+"/.test(li) || !/\d+월 \d+일 주/.test(plain)) no(`인용문 옆에 주나 GenRank 링크 없음: ${plain.replace(/<[^>]+>/g, "").slice(0, 40)}`);
  }
  for (const [, h] of t.matchAll(/(?:href|src)="(\/six-signs\/[^"#?]*)/g)) {
    const f = `dist/${decodeURIComponent(h.slice(BASE.length))}`;
    if (!existsSync(f.endsWith("/") ? `${f}index.html` : f)) no(`끊긴 링크 ${h}`);
  }
}
// 없는 주소에 나오는 쪽: 검색에 올리지 않고, 고를 주제를 보여 준다
const gone = existsSync("dist/404.html") ? readFileSync("dist/404.html", "utf8") : "";
if (!/noindex/.test(gone) || !/찾는 쪽이 없어요/.test(gone) || (gone.match(/href="\/six-signs\/t\//g)?.length ?? 0) < 8) bad.push("404.html이 없거나 안내가 모자람");
for (const need of ["dist/index.html", "dist/gaps/index.html", "dist/oracle/index.html"]) if (!pages.includes(need)) bad.push(`${need} 없음`);
if (pages.length < 12) bad.push(`페이지가 ${pages.length}개뿐`);
const map = readFileSync("dist/sitemap.xml", "utf8").match(/<loc>/g)?.length ?? 0;
if (map !== pages.length - rested) bad.push(`사이트맵 ${map}개, 영상을 만드는 페이지 ${pages.length - rested}개`); // 쉬는 주제의 안내는 사이트맵에 넣지 않는다
for (const f of globSync("dist/assets/*.js")) if (/api\/v2|Bearer |GENRANK/.test(readFileSync(f, "utf8"))) bad.push(`${f}: 화면 코드에 API 흔적`);
if (bad.length) { console.error(`이상 ${bad.length}건\n${bad.slice(0, 20).join("\n")}`); process.exit(1); }
console.log(`페이지 ${pages.length}개 점검(쉬는 주제 안내 ${rested}개 포함), 이상 없음`);
