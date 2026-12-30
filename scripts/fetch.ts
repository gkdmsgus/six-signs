// 질문마다 가장 새 주와 그 전 주의 AI 답을 받아 1등으로 부른 이름(1등)만 남긴다. 원문은 data/에 두고 올리지 않는다.
// 매주 월요일 03:00 UTC에 .github/workflows/deploy.yml의 예약 작업이 npm run data로 부른다. 이미 받은 주는 다시 받지 않고, 새로 잰 주만 받아 src/*.json을 갱신한다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { AIS, clean, type Topic } from "../src/story.ts";
import { videoId, type Videos } from "../src/videos.ts";
import type { History } from "../src/oracle.ts";

const TOPICS: [string, string][] = [
  ["restaurant-brands-best-general-3", "햄버거"], ["restaurant-brands-best-general", "치킨 순위"], ["restaurant-brands-best-general-2", "피자"], ["restaurant-brands-best-general-4", "떡볶이"],
  ["cafes-best-general", "카페 순위"], ["restaurant-brands-best-general-6", "마라탕"], ["cafes-best-general-5", "빵집"], ["entertainment-best-general-10", "테마파크"],
  ["tv-reality-best-general", "연애 프로그램"], ["korean-films-all-time-ko", "한국 영화"], ["sneakers-everyday-wear-ko", "스니커즈"],
  ["restaurant-brands-best-general-5", "족발 보쌈"], ["music-streaming-apps-ko", "음악 앱"], ["video-streaming-apps-ko", "영상 앱"], ["tv-kdramas-best-general-2", "로코 드라마"],
  ["tv-reality-best-general-2", "서바이벌 예능"], ["beauty-skincare-best-general-4", "기초 화장품"], ["telecom-best-general-4", "알뜰폰"], ["houseplants-easiest-care-ko", "쉬운 화분"],
  ["sports-fishing-best-general-5", "낚시 입문 장비"], ["sports-fishing-best-general-2", "붕어 낚싯대"],
  ["action-cameras-vlogging-sports-ko", "액션캠"], ["electronics-peripherals-best-general-3", "버티컬 마우스"], ["electronics-cameras-best-general", "미러리스 카메라"], ["electronics-drones-best-general", "입문용 드론"],
  ["sports-camping-best-general", "캠핑 텐트"], ["sports-camping-best-general-2", "캠핑 의자"], ["sports-camping-best-general-3", "캠핑 난로"], ["sports-cycling-best-general", "로드자전거"],
  ["running-shoes-beginners-ko", "입문 러닝화"], ["sports-running-best-general-3", "쿠션 러닝화"], ["sports-fitness-best-general", "접이식 러닝머신"], ["home-appliances-small-best-food-disposer", "음식물처리기"],
  ["home-vacuums-best-cordless-stick", "무선청소기"], ["beauty-suncare-best-tone-up", "톤업 선크림"],
];
const sunday = (back: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - d.getUTCDay() - back * 7); return d.toISOString().slice(0, 10); };
type Raw = { question?: { text: string; categories?: string[] }; responses?: { model_id: string; response_text: string | null; entities: { name: string; rank: number; slug?: string }[]; citations?: { url: string; title?: string }[] }[] };

async function get(slug: string, week: string): Promise<Raw> {
  const f = `data/${slug}.${week}.json`;
  if (existsSync(f)) return JSON.parse(readFileSync(f, "utf8"));
  const key = process.env.GENRANK_API_KEY;
  if (!key) throw new Error("GENRANK_API_KEY가 없습니다");
  for (let i = 0; i < 4; i++) {
    const r = await fetch(`https://www.genrank.com/api/v2/questions/${slug}/results?language=ko&week=${week}`, { headers: { Authorization: `Bearer ${key}` } });
    await new Promise((k) => setTimeout(k, r.status === 429 ? 30_000 : 2_100)); // 1분에 30번까지
    if (r.status === 429 || r.status >= 500) continue;
    const t = await r.text(); writeFileSync(f, t); return JSON.parse(t);
  }
  throw new Error(`받지 못했습니다: ${slug} ${week}`);
}
// 물은 것과 종류가 다른 이름. 드라마를 물었는데 방송하는 앱이 1등으로 읽히는 식이다
const DROP: Record<string, RegExp> = { "tv-kdramas-best-general-2": /넷플릭스|TVING|티빙|웨이브|Disney|디즈니/, "cafes-best-general": /Study|스터디/, "tv-reality-best-general-2": /넷플릭스|TVING|티빙|웨이브/ };
const firsts = (j: Raw, slug: string) => Object.fromEntries((j.responses ?? []).filter((r) => r.response_text).map((r) => {
  return [r.model_id, [...new Set(r.entities.filter((e) => e.rank === 1).map((e) => clean(e.name)).filter((n) => !DROP[slug]?.test(n)))]];
}));

/** 1등으로 읽힌 이름마다 그 이름의 GenRank.com 페이지(/e/…). 화면에서 이름 옆에 링크로 단다 */
const pages = (slug: string, ...weeks: Raw[]) => { const out: Record<string, string> = {}; for (const j of weeks) for (const r of j.responses ?? []) if (r.response_text) for (const e of r.entities) if (e.rank === 1 && e.slug && !DROP[slug]?.test(clean(e.name))) out[clean(e.name)] ??= e.slug; return Object.fromEntries(Object.entries(out).sort()); };
mkdirSync("data", { recursive: true });
// 지난 주들의 이름 페이지는 적어 둔 것을 이어 쓴다. 지난 답을 다시 부르지 않는다
const had: Record<string, Record<string, string>> = existsSync("src/topics.json") ? Object.fromEntries((JSON.parse(readFileSync("src/topics.json", "utf8")) as Topic[]).map((t) => [t.slug, t.pages ?? {}])) : {};
const [week, before] = [sunday(0), sunday(1)], out: Topic[] = [];
for (const [slug, label] of TOPICS) {
  const now = await get(slug, week), was = await get(slug, before);
  if (!now.responses?.length || !was.responses?.length) { console.log("재지 않은 주가 있어 뺌:", slug); continue; }
  out.push({ slug, label, question: now.question!.text, week, before, now: firsts(now, slug), was: firsts(was, slug), cat: now.question!.categories?.[0], pages: { ...had[slug], ...pages(slug, now, was) } });
}
if (out.length < 12) throw new Error("받은 주제가 모자라 저장하지 않았습니다");
writeFileSync("src/topics.json", JSON.stringify(out, null, 1) + "\n");

// 주마다 여섯이 부른 1등. 예언이 맞았는지 가리는 데 쓴다. 이미 적어 둔 주는 다시 받지 않는다
const past: History = existsSync("src/history.json") ? JSON.parse(readFileSync("src/history.json", "utf8")) : {};
for (const [slug] of TOPICS) for (let back = 5; back >= 0; back--) { // 화면에서 빠진 주제도 걸어 둔 예언은 가려야 한다
  const w = sunday(back); if (past[slug]?.[w]) continue;
  const j = await get(slug, w); if (!j.responses?.length) continue;
  const f = firsts(j, slug); (past[slug] ??= {})[w] = AIS.map(([re]) => f[Object.keys(f).find((k) => re.test(k)) ?? ""] ?? []);
}
writeFileSync("src/history.json", "{\n" + Object.entries(past).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(Object.fromEntries(Object.entries(v).sort()))}`).join(",\n") + "\n}\n");

// 근거로 든 유튜브 영상: 여섯 주를 모으고, 이미 적어 둔 주는 다시 받지 않는다
const book: Videos = existsSync("src/videos.json") ? JSON.parse(readFileSync("src/videos.json", "utf8")) : { log: {}, titles: {} }, known = new Set(Object.keys(book.log));
for (const { slug } of out) for (let back = 5; back >= 0; back--) {
  const w = sunday(back), key = `${slug}|${w}`; if (book.log[key]) continue;
  const all = (await get(slug, w)).responses ?? []; if (!all.length) continue;
  book.log[key] = AIS.map(([re]) => { const r = all.find((x) => re.test(x.model_id) && x.response_text); if (!r) return null;
    return [...new Set((r.citations ?? []).flatMap((c) => { const v = videoId(c.url); if (!v) return []; if (c.title && !/^(www\.)?youtube\.com$|^- YouTube$/.test(c.title)) book.titles[v.id] ??= c.title.replace(/ - YouTube$/, ""); return [(v.shorts ? "s:" : "") + v.id]; }))]; });
}
// 숏츠인데 일반 주소로 인용되기도 한다. 새로 적은 영상은 /shorts/ 주소가 그대로 열리는지로 가린다
const fresh = new Set([...(book.unsure ?? []), ...Object.entries(book.log).filter(([k]) => !known.has(k)).flatMap(([, r]) => r.flat()).filter((x): x is string => !!x && !x.startsWith("s:"))]), unsure: string[] = [];
for (const id of fresh) {
  const got = (await fetch(`https://www.youtube.com/shorts/${id}`, { method: "HEAD", redirect: "manual" }).catch(() => null))?.status ?? 0;
  if (got === 200) for (const r of Object.values(book.log)) r.forEach((ids, i) => { if (ids) r[i] = ids.map((x) => (x === id ? `s:${id}` : x)); });
  else if (got < 300 || got >= 400) unsure.push(id); // 확인하지 못했으면 다음 주에 다시 묻고, 그동안 빈자리로 세지 않는다
}
// 답에 제목이 없는 영상은 유튜브에 묻고, 지금 볼 수 없는 영상은 제목을 비워 화면에서 뺀다
for (const id of new Set(Object.values(book.log).flat(2).filter((x) => x !== null).map((x) => x.replace(/^s:/, "")))) {
  if (book.titles[id]) continue;
  const r = await fetch(`https://www.youtube.com/oembed?format=json&url=https://youtu.be/${id}`).catch(() => null);
  if (r?.ok) book.titles[id] = ((await r.json()) as { title: string }).title;
}
writeFileSync("src/videos.json", JSON.stringify({ log: Object.fromEntries(Object.entries(book.log).sort()), titles: book.titles, ...(unsure.length ? { unsure } : {}) }, null, 1).replace(/\n\s{3,}/g, " ").replace(/ \]/g, "]") + "\n");
console.log(`주제 ${out.length}개, ${week}`);
