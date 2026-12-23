// AI가 답의 근거로 든 유튜브 영상을 센다. 화면과 네트워크를 모른다.
import { AIS } from "./story.ts";

/** log["질문|주"][AI 순서]: 답이 없으면 null, 있으면 근거로 든 영상 번호들. 숏츠는 s:로 시작한다 */
export type Videos = { log: Record<string, (string[] | null)[]>; titles: Record<string, string> };
export type Cited = { id: string; shorts: boolean; title: string; ai: string; slug: string; week: string };

/** 유튜브 주소에서 영상 번호를 꺼낸다. 영상 주소가 아니면 null */
export function videoId(url: string): { id: string; shorts: boolean } | null {
  const m = url.trim().match(/(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|(shorts)\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/);
  return m ? { id: m[2], shorts: !!m[1] } : null;
}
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
