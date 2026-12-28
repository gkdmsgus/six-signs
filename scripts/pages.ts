// 빌드가 끝난 뒤 첫 화면과 주제마다의 페이지를 HTML로 미리 만든다. 검색엔진과 공유 미리보기가 읽는다.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ask, day, facts, josa, type Topic } from "../src/story.ts";
import { notice } from "../src/notice.ts";
import { headOf, metaFor } from "../src/meta.ts";
import { recent, type Videos } from "../src/videos.ts";
import { type History } from "../src/oracle.ts";
import { render, usable, type Room } from "../src/view.ts";

const videos = recent(JSON.parse(readFileSync("src/videos.json", "utf8")) as Videos);
const BASE = "/six-signs/", SITE = `https://gkdmsgus.github.io${BASE}`, all = JSON.parse(readFileSync("src/topics.json", "utf8")) as Topic[], shell = readFileSync("dist/index.html", "utf8");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"), urls: string[] = [];
const past = JSON.parse(readFileSync("src/history.json", "utf8")) as History;
function write(room: Room, slug: string | null) {
  const m = metaFor(list, videos, past, room, slug), html = shell.replace(/<!--head-->[\s\S]*<!--\/head-->/, () => headOf(m, SITE)).replace('<div id="app"></div>', () => `<div id="app">${render(all, slug, BASE, videos, past, room)}</div>`);
  if (!html.includes(SITE + m.path) || !html.includes('id="save"')) throw new Error(`페이지를 만들지 못했습니다: ${m.path}`);
  mkdirSync(`dist/${m.path}`, { recursive: true }); writeFileSync(`dist/${m.path}index.html`, html); urls.push(SITE + m.path);
}
// 첫 화면, 주제마다 한 쪽, 그리고 제 주소가 있는 방 둘(빈자리, 예언). 제목과 설명과 공유 그림은 src/meta.ts의 metaFor()가 쪽마다 따로 낸다
const list = usable(all);
write("studio", null); for (const t of list) write("studio", t.slug); write("gaps", null); write("oracle", null);
// 이번 주에 쉬는 주제도 제 주소에 까닭을 적은 쪽을 둔다. 지난주에 나눈 링크가 빈 쪽으로 떨어지지 않게. 영상을 만들 것이 없어 스크립트는 뺀다
// 스크립트가 없는 쪽이라 글꼴 표시(.fonts)를 처음부터 붙여 둔다. 주제는 누르기 쉬운 단추 모양으로
const still = (html: string) => html.replace("<html ", '<html class="fonts" ').replace(/<script type="module"[^>]*><\/script>/, "");
const choices = `<ul class="stories pick">${list.map((t) => `<li><a href="${BASE}t/${t.slug}/">${esc(t.label)}</a></li>`).join("")}</ul>`, others = `<h2>이번 주에 찍을 수 있는 주제</h2>${choices}`;
let rested = 0;
for (const t of all.filter((x) => !list.includes(x))) {
  const f = facts(t), why = notice.rest(t.week, f.named, f.named < 5), m = { path: `t/${t.slug}/`, image: t.slug, title: `${t.label}, 이번 주는 쉬어요 | 팻말 들어`, about: `${josa(t.label, "은는")} 이번 주에 쉬어요. ${why} 다음 월요일에 새 답이 들어오면 다시 열려요. 출처: GenRank.com` };
  const body = `<header class="top"><a class="logo" href="${BASE}">팻말 들어</a></header><main><div class="room page"><p class="kicker">이번 주에 쉬는 주제</p><h1>${esc(josa(t.label, "은는"))} <span class="nw">이번 주에 쉬어요</span></h1><p class="lede">${why} 다음 월요일에 새 답이 들어오면 다시 열려요.</p><p class="small">출처: <a href="${ask(t)}">GenRank.com ${day(t.week)} 주 질문</a></p>${others}</div></main>`;
  mkdirSync(`dist/${m.path}`, { recursive: true }); writeFileSync(`dist/${m.path}index.html`, still(shell).replace(/<!--head-->[\s\S]*<!--\/head-->/, () => headOf(m, SITE)).replace('<div id="app"></div>', () => `<div id="app">${body}</div>`)); rested++;
}
const lost = `<header class="top"><a class="logo" href="${BASE}">팻말 들어</a></header><main><div class="room page"><h1>찾는 쪽이 없어요</h1><p class="lede">주소가 바뀌었거나, 1등을 댄 AI가 모자라 이번 주에 쉬는 주제일 수 있어요. 이번 주에 찍을 수 있는 주제예요.</p>${choices}</div></main>`;
writeFileSync("dist/404.html", still(shell).replace(/<!--head-->[\s\S]*<!--\/head-->/, () => '<title>찾는 쪽이 없어요 | 팻말 들어</title><meta name="robots" content="noindex" />').replace('<div id="app"></div>', () => `<div id="app">${lost}</div>`));
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`);
console.log(`페이지 ${urls.length}개, 쉬는 주제 안내 ${rested}개`);
