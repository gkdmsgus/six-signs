// 주소마다의 제목, 설명, 공유 그림. 빌드할 때(scripts/pages.ts)와 화면에서 방이나 주제를 옮길 때(main.ts)가 같은 것을 쓴다.
import { habit, type History } from "./oracle.ts";
import { facts, hook, type Topic } from "./story.ts";
import { gaps, type Videos } from "./videos.ts";

export type Room = "studio" | "gaps" | "oracle";
/** path는 사이트 뿌리에서부터의 주소, image는 public/og/ 아래 그림 이름 */
export type Meta = { path: string; title: string; about: string; image: string };

/** 그 주소의 제목과 설명과 공유 그림. slug가 있으면 그 주제의 것 */
export function metaFor(list: Topic[], v: Videos, past: History, room: Room, slug: string | null): Meta {
  const open = new Set(gaps(v, list.map((t) => t.slug)).filter((g) => g.empty).map((g) => g.slug));
  if (room === "gaps") {
    const films = new Set(Object.values(v.log).flat(2).filter((x) => x !== null)), shorts = [...films].filter((x) => x.startsWith("s:")).length;
    return { path: "gaps/", image: "gaps", title: `숏츠 빈자리 ${open.size}개 | 팻말 들어`, about: `AI가 답의 근거로 든 유튜브 영상 ${films.size}편 가운데 숏츠는 ${shorts}편. 구글 AI가 영상을 거듭 찾는데 숏츠는 없는 주제 ${open.size}개와, 유튜브를 근거로 드는 AI가 누구인지 봅니다. 출처: GenRank.com` };
  }
  if (room === "oracle") {
    const turns = habit(past).reduce((n, x) => ({ seen: n.seen + x.seen, moved: n.moved + x.moved }), { seen: 0, moved: 0 });
    return { path: "oracle/", image: "oracle", title: "다음 주 예언, 어느 AI가 답을 바꿀까 | 팻말 들어", about: `AI가 부른 1등은 일주일 뒤 ${turns.seen}번 가운데 ${turns.moved}번 이름이 완전히 달라졌습니다. 누가 바꿀지 걸어 두면 새 답이 들어온 뒤 맞았는지 알려 주고, 그 결과로 2편을 찍습니다. 출처: GenRank.com` };
  }
  const t = list.find((x) => x.slug === slug);
  if (!t) return { path: "", image: "home", title: "팻말 들어: 빈손을 들면 팻말이 쥐어지는, AI 여섯과 숏츠 찍기", about: `카메라 앞에서 빈손을 들면 팻말이 쥐어지고, AI 여섯이 이번 주에 부른 1등을 들고 내 앞에 섭니다. 찍을 주제는 구글 AI가 영상을 거듭 찾는데 숏츠는 없는 빈자리 ${open.size}개에서 고릅니다. 출처: GenRank.com` };
  const f = facts(t);
  return { path: `t/${t.slug}/`, image: t.slug, title: `${t.label} 숏츠 만들기 | 팻말 들어`, about: `${open.has(t.slug) ? "숏츠 빈자리. " : ""}${hook(f, t.label)} ${f.now.map((x) => `${x.ai} ${x.names[0] ?? "답 없음"}`).join(", ")}. 이 답으로 AI 여섯과 같이 찍거나 세로 영상을 저장합니다. 출처: GenRank.com` };
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** 첫 HTML의 <head>에 넣는 글. site는 "https://…/six-signs/"처럼 끝에 빗금이 붙은 주소 */
export function headOf(m: Meta, site: string): string {
  const url = site + m.path;
  return `<title>${esc(m.title)}</title>
    <meta name="description" content="${esc(m.about)}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" /><meta property="og:site_name" content="팻말 들어" /><meta property="og:locale" content="ko_KR" />
    <meta property="og:url" content="${url}" /><meta property="og:title" content="${esc(m.title)}" /><meta property="og:description" content="${esc(m.about)}" />
    <meta property="og:image" content="${site}og/${m.image}.png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta name="twitter:card" content="summary_large_image" />`;
}
/** 화면에서 방이나 주제를 옮긴 뒤: 공유하거나 즐겨찾기에 넣을 때 그 주소의 제목과 그림이 따라가게 한다 */
export function applyMeta(m: Meta, site: string, doc: Document = document) {
  const set = (sel: string, attr: string, v: string) => doc.head.querySelector(sel)?.setAttribute(attr, v), url = site + m.path;
  doc.title = m.title; set('meta[name="description"]', "content", m.about); set('link[rel="canonical"]', "href", url);
  set('meta[property="og:url"]', "content", url); set('meta[property="og:title"]', "content", m.title); set('meta[property="og:description"]', "content", m.about); set('meta[property="og:image"]', "content", `${site}og/${m.image}.png`);
}
