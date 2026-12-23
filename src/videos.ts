// AI가 답의 근거로 든 유튜브 영상을 센다. 화면과 네트워크를 모른다.
import { AIS, type Topic } from "./story.ts";

/** log["질문|주"][AI 순서]: 답이 없으면 null, 있으면 근거로 든 영상 번호들. 숏츠는 s:로 시작한다 */
export type Videos = { log: Record<string, (string[] | null)[]>; titles: Record<string, string>; unsure?: string[] };
export type Cited = { id: string; shorts: boolean; title: string; ai: string; slug: string; week: string };

/** 유튜브 주소에서 영상 번호를 꺼낸다. 영상 주소가 아니면 null */
export function videoId(url: string): { id: string; shorts: boolean } | null {
  const m = url.trim().match(/(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|(shorts)\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/);
  return m ? { id: m[2], shorts: !!m[1] } : null;
}
/** 자료는 계속 쌓이지만 화면에서는 늘 최근 여섯 주만 센다 */
export function recent(v: Videos, n = 6): Videos { const keep = new Set([...new Set(Object.keys(v.log).map((k) => k.split("|")[1]))].sort().slice(-n)); return { ...v, log: Object.fromEntries(Object.entries(v.log).filter(([k]) => keep.has(k.split("|")[1]))) }; }
/** 자료에 들어 있는 주 수를 우리말로 */
export const span = (v: Videos) => `${["", "한", "두", "세", "네", "다섯", "여섯"][tally(v).weeks] ?? tally(v).weeks} 주`;
/** AI마다 답 몇 개 가운데 몇 개가 유튜브 영상을 근거로 들었나 */
export function tally(v: Videos) {
  const by = AIS.map(([, ai]) => ({ ai, answers: 0, cited: 0 })), weeks = new Set<string>(), asked = new Set<string>();
  for (const [key, row] of Object.entries(v.log)) { const [slug, week] = key.split("|"); weeks.add(week); asked.add(slug); row.forEach((ids, i) => { if (ids) { by[i].answers++; if (ids.length) by[i].cited++; } }); }
  const list = [...weeks].sort();
  return { by, watch: by.filter((x) => x.cited), never: by.filter((x) => !x.cited), answers: by.reduce((n, x) => n + x.answers, 0), questions: asked.size, weeks: list.length, from: list[0], to: list.at(-1)! };
}
/** 근거로 나온 영상을 새 주부터. 질문을 주면 그 질문만 */
export function cited(v: Videos, slug?: string): Cited[] {
  return Object.entries(v.log).flatMap(([key, row]) => { const [s, week] = key.split("|"); return slug && s !== slug ? [] : row.flatMap((ids, i) => (ids ?? []).map((x) => { const id = x.replace(/^s:/, ""); return { id, shorts: x.startsWith("s:"), title: v.titles[id] ?? "", ai: AIS[i][1], slug: s, week }; })); }).sort((a, b) => b.week.localeCompare(a.week));
}
/** 같은 영상은 한 줄로 묶는다. 지금 볼 수 없는 영상(제목 없음)은 뺀다 */
export function shelf(v: Videos, slug: string): (Cited & { ais: string[]; times: number })[] {
  const out = new Map<string, Cited & { ais: string[]; times: number }>();
  for (const c of cited(v, slug)) { if (!c.title) continue; const had = out.get(c.id); if (had) { had.times++; if (!had.ais.includes(c.ai)) had.ais.push(c.ai); } else out.set(c.id, { ...c, ais: [c.ai], times: 1 }); }
  return [...out.values()].sort((a, b) => b.week.localeCompare(a.week) || b.times - a.times);
}

const EYES = AIS.map(([, ai], i) => (/Gemini|구글/.test(ai) ? i : -1)).filter((i) => i >= 0);
export type Gap = { slug: string; answers: boolean[]; asked: number; cited: number; films: number; shorts: number; old: number; empty: boolean };
/** 구글 AI 둘이 이 질문에 답하며 영상을 몇 번 근거로 들었고, 그중 숏츠는 몇 편인가. 영상은 세 번 넘게 찾았는데 숏츠가 없으면 빈자리다 */
export function gap(v: Videos, slug: string): Gap {
  const rows = Object.entries(v.log).filter(([k]) => k.startsWith(`${slug}|`)).sort(([a], [b]) => a.localeCompare(b)), answers = rows.flatMap(([, r]) => EYES.flatMap((i) => (r[i] ? [r[i]!.length > 0] : [])));
  const ids = new Set(rows.flatMap(([, r]) => EYES.flatMap((i) => r[i] ?? []))), year = Number(rows.at(-1)?.[0].split("|")[1].slice(0, 4) ?? 0), shorts = [...ids].filter((x) => x.startsWith("s:")).length, cited = answers.filter(Boolean).length;
  const old = [...ids].filter((x) => { const s = v.titles[x.replace(/^s:/, "")] ?? ""; return s.includes(String(year - 1)) && !s.includes(String(year)); }).length;
  return { slug, answers, asked: answers.length, cited, films: ids.size, shorts, old, empty: cited >= 3 && !shorts && ![...ids].some((x) => v.unsure?.includes(x)) }; // 숏츠인지 확인하지 못한 영상이 있으면 빈자리라고 하지 않는다
}
/** 빈자리에서 찍는 영상의 첫마디. 빈자리가 아니면 null */
export function lead(v: Videos, t: Topic): string | null { const g = gap(v, t.slug); return g.empty ? `${span(v)} 동안 구글 AI가 근거로 든 ${t.label} 영상 ${g.films}편, 숏츠는 0편. 그래서 찍었습니다.` : null; }
/** 빈자리부터, 영상을 자주 찾는 순서로 */
export const gaps = (v: Videos, slugs: string[]): Gap[] => slugs.map((s) => gap(v, s)).sort((a, b) => Number(b.empty) - Number(a.empty) || b.cited / b.asked - a.cited / a.asked || b.films - a.films);
