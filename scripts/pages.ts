// 빌드가 끝난 뒤 첫 화면과 주제마다의 페이지를 HTML로 미리 만든다. 검색엔진과 공유 미리보기가 읽는다.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { facts, hook, type Topic } from "../src/story.ts";
import { gaps, type Videos } from "../src/videos.ts";
import type { History } from "../src/oracle.ts";
import { render, usable } from "../src/view.ts";

const videos = JSON.parse(readFileSync("src/videos.json", "utf8")) as Videos;
const BASE = "/six-signs/", SITE = `https://gkdmsgus.github.io${BASE}`, all = JSON.parse(readFileSync("src/topics.json", "utf8")) as Topic[], shell = readFileSync("dist/index.html", "utf8");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"), urls: string[] = [];
const past = JSON.parse(readFileSync("src/history.json", "utf8")) as History;
const open = new Set(gaps(videos, usable(all).map((t) => t.slug)).filter((g) => g.empty).map((g) => g.slug));
function write(path: string, slug: string | null, title: string, about: string, image: string) {
  const url = SITE + path, head = `<title>${esc(title)}</title>
    <meta name="description" content="${esc(about)}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" /><meta property="og:site_name" content="팻말 들어" /><meta property="og:locale" content="ko_KR" />
    <meta property="og:url" content="${url}" /><meta property="og:title" content="${esc(title)}" /><meta property="og:description" content="${esc(about)}" />
    <meta property="og:image" content="${SITE}og/${image}.png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta name="twitter:card" content="summary_large_image" />`;
  const html = shell.replace(/<!--head-->[\s\S]*<!--\/head-->/, () => head).replace('<div id="app"></div>', () => `<div id="app">${render(all, slug, BASE, videos, past)}</div>`);
  if (!html.includes(url) || !html.includes('id="save"')) throw new Error(`페이지를 만들지 못했습니다: ${path}`);
  mkdirSync(`dist/${path}`, { recursive: true }); writeFileSync(`dist/${path}index.html`, html); urls.push(url);
}
write("", null, "팻말 들어: 숏츠 빈자리를 찾아 AI 여섯과 같이 찍기", `구글 AI가 영상을 거듭 찾는데 근거로 나온 숏츠는 없는 주제 ${open.size}개. 하나 골라 카메라를 켜면 AI 여섯이 이번 주에 부른 1등을 들고 내 앞에 섭니다. 출처: GenRank.com`, "home");
for (const t of usable(all)) { const f = facts(t); write(`t/${t.slug}/`, t.slug, `${t.label} 숏츠 만들기 | 팻말 들어`, `${open.has(t.slug) ? "숏츠 빈자리. " : ""}${hook(f, t.label)} ${f.now.map((x) => `${x.ai} ${x.names[0] ?? "답 없음"}`).join(", ")}. 이 답으로 AI 여섯과 같이 찍거나 세로 영상을 저장합니다. 출처: GenRank.com`, t.slug); }
const lost = `<header><a class="logo" href="${BASE}">팻말 들어</a></header><main class="sheet"><h1>찾는 쪽이 없습니다</h1><p>이번 주에 만들 수 있는 주제입니다.</p><ul class="stories">${usable(all).map((t) => `<li><a href="${BASE}t/${t.slug}/">${esc(t.label)}</a></li>`).join("")}</ul></main>`;
writeFileSync("dist/404.html", shell.replace(/<!--head-->[\s\S]*<!--\/head-->/, () => '<title>찾는 쪽이 없습니다 | 팻말 들어</title><meta name="robots" content="noindex" />').replace(/<script type="module"[^>]*><\/script>/, "").replace('<div id="app"></div>', () => `<div id="app">${lost}</div>`));
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`);
console.log(`페이지 ${urls.length}개`);
