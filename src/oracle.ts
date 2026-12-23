// 다음 주에 누가 답을 바꿀지 걸어 두고, 새 주의 답이 들어오면 맞았는지 가린다. 화면과 네트워크를 모른다.
import { AIS, clean } from "./story.ts";

/** history[질문][주][AI 순서] = 그 주에 부른 1등 */
export type History = Record<string, Record<string, string[][]>>;
/** pick은 AI 순서. -1은 "아무도 안 바꾼다". ep는 몇 편에서 건 예언인지 */
export type Vow = { slug: string; week: string; pick: number; ep?: number };
export type Judged = { week: string; next: string; was: string[][]; now: string[][]; moved: (boolean | null)[]; hit: boolean | null };

/** 두 주의 이름이 하나도 겹치지 않으면 바꾼 것이다. 한 주라도 1등을 대지 않았으면 가릴 수 없다 */
export function moved(a: string[], b: string[]): boolean | null { const x = a.map(clean), y = b.map(clean); return x.length && y.length ? !x.some((n) => y.includes(n)) : null; }
/** 예언한 주 다음에 잰 답으로 가린다. 아직 새 답이 없으면 null */
export function judge(h: History, v: Vow): Judged | null {
  const weeks = h[v.slug], next = Object.keys(weeks ?? {}).sort().find((w) => w > v.week); if (!next || !weeks[v.week]) return null;
  const was = weeks[v.week].map((x) => x.map(clean)), now = weeks[next].map((x) => x.map(clean)), m = AIS.map((_, i) => moved(was[i], now[i]));
  return { week: v.week, next, was, now, moved: m, hit: v.pick >= 0 ? m[v.pick] : m.every((x) => x === null) ? null : !m.includes(true) };
}
/** 새 주가 세 번 지나도록 그 질문의 새 답이 없으면 더 기다리지 않는다 */
export const lapsed = (h: History, v: Vow) => { const last = Object.values(h).flatMap((x) => Object.keys(x)).sort().at(-1) ?? v.week; return !judge(h, v) && Date.parse(last) - Date.parse(v.week) >= 21 * 86_400_000; };
/** 이 질문에서 AI마다 지금까지 몇 번 중 몇 번 답을 바꿨나 */
export function odds(h: History, slug: string): { seen: number; moved: number }[] {
  const w = Object.keys(h[slug] ?? {}).sort();
  return AIS.map((_, i) => { const m = w.slice(1).map((x, k) => moved(h[slug][w[k]][i], h[slug][x][i])).filter((x) => x !== null); return { seen: m.length, moved: m.filter(Boolean).length }; });
}
/** 모든 질문을 합친 것 */
export function habit(h: History) { const all = Object.keys(h).map((s) => odds(h, s)); return AIS.map(([, ai], i) => ({ ai, seen: all.reduce((n, o) => n + o[i].seen, 0), moved: all.reduce((n, o) => n + o[i].moved, 0) })); }
