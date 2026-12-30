// 1등 이름(entities)과 근거 영상(citations)을 주마다 이어 붙여야 보이는 사실. 화면과 네트워크를 모른다.
import { AIS, clean } from "./story.ts";
import type { History } from "./oracle.ts";
import type { Videos } from "./videos.ts";

const bare = (x: string) => x.replace(/^s:/, "");
const key = (s: string) => clean(s).toLowerCase().replace(/gopro/g, "고프로").replace(/hero/g, "히어로").replace(/시리즈|계열|[^가-힣a-z0-9]/g, "");
/** 1등이 정말 다른 이름이 되었나. "DJI Neo"와 "DJI Neo 2"처럼 한쪽이 다른 쪽을 품으면 같은 것으로 본다. 한 주라도 1등이 없으면 null */
export function differs(a: string[], b: string[]): boolean | null { const x = a.map(key).filter(Boolean), y = b.map(key).filter(Boolean); return x.length && y.length ? !x.some((p) => y.some((q) => p.includes(q) || q.includes(p))) : null; }

/** 한 AI가 한 질문에 같은 영상을 거듭 근거로 든 기록. weeks마다 그 주의 1등 names */
export type Rerun = { slug: string; ai: number; id: string; title: string; weeks: string[]; names: string[][]; moved: number };
export type Finding = { /** 이어진 두 주에 같은 영상을 다시 근거로 들고, 두 주 모두 1등을 댄 번수 */ seen: number; /** 그중 1등이 달라진 번수 */ moved: number; questions: number; ais: string[]; from: string; to: string; best: Rerun | null };

/** 같은 영상을 다시 근거로 들었을 때 1등도 그대로였나. best는 이어진 주 동안 1등을 가장 많이 바꾼 기록 */
export function sameFilm(v: Videos, h: History, may: (slug: string) => boolean = () => true): Finding {
  const all = [...new Set(Object.keys(v.log).map((k) => k.split("|")[1]))].sort(), slugs = [...new Set(Object.keys(v.log).map((k) => k.split("|")[0]))];
  const asked = new Set<string>(), who = new Set<number>(), runs: Rerun[] = []; let seen = 0, moved = 0;
  for (const slug of slugs) for (let ai = 0; ai < AIS.length; ai++) {
    const films = (w: string) => (v.log[`${slug}|${w}`]?.[ai] ?? []).map(bare), first = (w: string) => h[slug]?.[w]?.[ai] ?? [];
    const open = new Map<string, Rerun>(); // 지금 이어지고 있는 영상
    all.forEach((w, k) => {
      const now = films(w), kept = k ? now.filter((id) => films(all[k - 1]).includes(id)) : [], d = kept.length ? differs(first(all[k - 1]), first(w)) : null;
      if (d !== null) { seen++; if (d) moved++; asked.add(slug); who.add(ai); }
      for (const id of [...open.keys()]) if (!kept.includes(id)) open.delete(id);
      for (const id of now) { const had = open.get(id); if (had) { had.weeks.push(w); had.names.push(first(w)); if (d) had.moved++; } else { const run = { slug, ai, id, title: v.titles[id] ?? "", weeks: [w], names: [first(w)], moved: 0 }; open.set(id, run); runs.push(run); } }
    });
  }
  const best = runs.filter((r) => r.moved > 1 && r.title && may(r.slug)).sort((a, b) => b.moved - a.moved || b.weeks.length - a.weeks.length || b.weeks.at(-1)!.localeCompare(a.weeks.at(-1)!))[0] ?? null;
  return { seen, moved, questions: asked.size, ais: [...who].sort().map((i) => AIS[i][1]), from: all[0], to: all.at(-1)!, best };
}
