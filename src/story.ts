// AI 여섯의 답을 세어 숏츠 대본으로 바꾼다. 화면과 네트워크를 모른다.
export type Topic = { slug: string; label: string; question: string; week: string; before: string; now: Record<string, string[]>; was: Record<string, string[]>; /** 카테고리 페이지(/c/…)와, 이름마다의 페이지(/e/…) */ cat?: string; pages?: Record<string, string> };
export type Line = { say: string; kind: "hook" | "ask" | "reveal" | "count" | "twist" | "end"; ai?: number };

export const AIS: [RegExp, string][] = [[/gpt/, "ChatGPT"], [/claude/, "Claude"], [/gemini/, "Gemini"], [/google-ai-overview/, "구글 AI 개요"], [/naver-ai-overview/, "네이버 AI 브리핑"], [/naver-ai-mode/, "네이버 AI탭"]];
const N = ["영", "한", "두", "세", "네", "다섯", "여섯"], DAY = (w: string) => `${+w.slice(5, 7)}월 ${+w.slice(8)}일`;
// 같은 곳인데 이름이 둘로 갈라진 것. 새로 보이면 여기에 더한다
const SAME: Record<string, string> = { "메가엠지씨커피": "메가커피", "메가MGC커피": "메가커피", "제너시스BBQ": "BBQ", "롯데월드 어드벤처": "롯데월드", "동대문 엽기떡볶이": "엽기떡볶이" };
// 제품은 같은 계열을 한글과 영문, 세대 번호로 다르게 적는다. 계열 이름 하나로 센다
const LINE: [RegExp, string][] = [[/^(DJI )?(오즈모|osmo) ?(액션|action)/i, "DJI 오즈모 액션"], [/^(호카|hoka)( 오네오네)? ?(본디|bondi)/i, "호카 본디"], [/^(호카|hoka)( 오네오네)? ?(클리프톤|clifton)/i, "호카 클리프톤"], [/^(아식스|asics) ?(젤[- ]?|gel[- ]?)(님버스|nimbus)/i, "아식스 젤 님버스"], [/^(아식스|asics) ?(노바블라스트|novablast)/i, "아식스 노바블라스트"], [/^(나이키|nike) ?(페가수스|pegasus)/i, "나이키 페가수스"], [/^(삼성|samsung)(전자)? ?(비스포크|bespoke) ?(ai )?(제트|jet)/i, "삼성 비스포크 제트"], [/^(로지텍|logitech)? ?(lift|리프트)\b/i, "로지텍 Lift"], [/^(캐논|canon) (eos )?r50$/i, "캐논 EOS R50"], [/^헬리녹스 체어 ?원/, "헬리녹스 체어원"], [/^헬리녹스 체어 ?제로/, "헬리녹스 체어제로"], [/^미닉스 더 ?플렌더/, "미닉스 더플렌더"], [/^코웨이 제로/, "코웨이 제로"], [/^메리다 스컬트라/, "메리다 스컬트라"], [/^자이언트 컨텐드/, "자이언트 컨텐드"], [/^블랙스미스 말리/, "블랙스미스 말리"], [/^(신일 SFH-1200|shinil fan heater 1200)/i, "신일 SFH-1200"]];
export const clean = (s: string) => { const n = s.replace(/\s*[(（][^)）]*[)）]/g, "").replace(/\s+/g, " ").trim(); return SAME[n] ?? LINE.find(([re]) => re.test(n))?.[1] ?? n; };
export function josa(word: string, pair: "은는" | "이가" | "을를" | "이었였") {
  const c = word.replace(/[^가-힣]/g, "").at(-1), last = word.at(-1)!;
  const has = c && last === c ? (c.charCodeAt(0) - 0xac00) % 28 > 0 : /[LMNRlmnr013678]$/.test(last);
  return word + (pair === "이었였" ? (has ? "이었" : "였") : pair[has ? 0 : 1]);
}

/** 한 AI가 1등을 여럿 부르기도 한다. 그때는 부른 이름 모두에 한 표씩 준다 */
export function facts(t: Topic) {
  const pick = (m: Topic["now"], re: RegExp) => m[Object.keys(m).find((x) => re.test(x)) ?? ""] ?? [];
  const now = AIS.map(([re, ai]) => ({ ai, names: pick(t.now, re) })), was = AIS.map(([re]) => pick(t.was, re));
  const tally = (all: string[][]) => { const by = new Map<string, number>(); for (const ns of all) for (const n of new Set(ns)) by.set(n, (by.get(n) ?? 0) + 1); return [...by].sort((a, b) => b[1] - a[1]); };
  const groups = tally(now.map((x) => x.names)), old = tally(was);
  const lead = (g: [string, number][]) => (g[0] && g[0][1] >= 2 && g[0][1] > (g[1]?.[1] ?? 0) ? g[0] : null); // 동점이면 1등이 없다
  const top = lead(groups), before = lead(old);
  const votes = (g: [string, number][], n: string) => g.find(([x]) => x === n)?.[1] ?? 0;
  // 지난주 이름과 하나도 겹치지 않을 때만 답을 바꾼 것으로 센다
  const changed = now.map((x, i) => !!x.names.length && !!was[i].length && !x.names.some((n) => was[i].includes(n)));
  return {
    now, was, changed, groups, top, before,
    asked: AIS.filter(([re]) => Object.keys(t.now).some((k) => re.test(k))).length, // 질문을 받은 AI. 1등을 대지 않은 곳도 센다
    named: now.filter((x) => x.names.length).length,
    moved: changed.filter(Boolean).length,
    // 지난주 1등의 표가 줄고 이번 주에 다른 1등이 섰을 때만 뒤집혔다고 말한다
    flipped: !!top && !!before && top[0] !== before[0] && votes(groups, before[0]) < before[1] && top[1] > votes(old, top[0]),
  };
}
export type Facts = ReturnType<typeof facts>;
/** 팻말에 적을 이름. 여럿이면 가장 표가 많은 것을 앞에 둔다 */
export const sign = (f: Facts, i: number) => [...f.now[i].names].sort((a, b) => f.groups.findIndex(([n]) => n === a) - f.groups.findIndex(([n]) => n === b));

/** 얼마나 이야깃거리가 되나. 0이면 영상으로 만들지 않는다 */
export function spice(t: Topic): number {
  const f = facts(t);
  if (f.named < 5 || f.groups.some(([n]) => n.length > 18)) return 0; // 이름을 댄 AI가 적거나, 이름이 아니라 긴 상품 제목이다
  const n = f.top?.[1] ?? 0;
  return (n === f.named ? 3 : f.named - n === 1 ? 4 : f.top ? 2 : f.groups[0][1] > 1 ? 4 : 1.5) + f.moved * 0.5 + (f.flipped ? 4 : 0);
}

/** 이야기 종류. 영상이 이것에 따라 연출을 바꾼다 */
export function shape(f: Facts): "flip" | "all" | "odd" | "split" | "most" {
  const n = f.top?.[1] ?? 0;
  return f.flipped ? "flip" : !f.top ? "split" : n === f.named ? "all" : f.named - n === 1 ? "odd" : "most";
}
// 물은 쪽은 GenRank.com이다. 우리가 물은 것처럼 들리지 않게 AI를 주어로 쓴다
export function hook(f: Facts, label: string): string {
  const all = N[f.asked], some = f.named < f.asked, n = f.top?.[1] ?? 0, but = "는데";
  const who = `AI ${all} 명이 ${label} 질문을 받았`;
  if (n === f.named) return some ? `${who}는데, 1등을 댄 ${N[n]} 명이 전부 똑같습니다.` : `${who}는데, 전부 똑같은 1등을 골랐습니다.`;
  if (f.top && f.named - n === 1) return some ? `${who}${but}, 1등을 댄 ${N[f.named]} 명 중 딱 한 명만 딴소리를 합니다.` : `${who}${but}, 딱 한 명만 딴소리를 합니다.`;
  if (!f.top) return `${who}${but}, 1등을 못 정했습니다.`;
  return `${who}습니다. 몇 명이나 같은 1등을 골랐을까요?`;
}
function count(f: Facts): string {
  const [[name, n], second] = f.groups;
  if (n === 1) return "같은 1등을 고른 AI가 한 쌍도 없습니다.";
  if (!f.top) return `${name} ${N[n]} 표, ${second[0]} ${N[second[1]]} 표. 동점입니다.`;
  return n === f.named ? `${josa(name, "이가")} ${N[n]} 표를 다 가져갔습니다.` : `1등으로 가장 많이 나온 건 ${name}, ${N[n]} 표입니다.`;
}
function twist(f: Facts): string {
  if (f.flipped) return `그런데 지난주 1등은 ${josa(f.before![0], "이었였")}습니다. 일주일 만에 뒤집혔어요.`;
  if (f.moved >= 2) return `그런데 이 중 ${N[f.moved]} 명은, 지난주에 다른 답을 했습니다.`;
  if (f.moved === 1) return "이 중 한 명은 지난주와 답이 완전히 달라졌습니다.";
  return `지난주에도 같은 질문을 받았는데, 답을 완전히 바꾼 AI는 없었습니다.`;
}

/** 예언 한 줄. -1은 아무도 안 바꾼다 */
export const vow = (pick: number) => (pick < 0 ? "다음 주에는 아무도 답을 안 바꿉니다." : `다음 주에는 ${josa(AIS[pick][1], "이가")} 답을 바꿉니다.`);
/** 영상 대본. mine은 만드는 사람이 고른 1등 */
export function script(t: Topic, mine = "", pick: number | null = null, lead: string | null = null): Line[] {
  const f = facts(t);
  return [
    { kind: "hook", say: lead ?? hook(f, t.label) },
    { kind: "ask", say: t.question },
    ...f.now.map((x, i): Line => ({ kind: "reveal", ai: i, say: sign(f, i).slice(0, 2).join(", ") || "1등을 대지 않았습니다" })),
    { kind: "count", say: count(f) },
    { kind: "twist", say: twist(f) },
    { kind: "end", say: pick !== null ? `${mine ? `제 1등은 ${mine}. ` : ""}${vow(pick)} 여러분은요?` : mine ? `제 1등은 ${mine}. 여러분은요?` : "여러분의 1등은 뭔가요?" },
  ];
}
export const source = (t: Topic) => `출처: GenRank.com ${t.week.slice(0, 4)}년 ${DAY(t.week)} 주`;
export function post(t: Topic, mine = "", pick: number | null = null) {
  const f = facts(t);
  return { title: hook(f, t.label).replace(/\.$/, ""), body: `질문: ${t.question}\n\n${mine ? `제 1등: ${mine}\n` : ""}${pick !== null ? `제 예언: ${vow(pick)}\n` : ""}${f.now.map((x, i) => `${x.ai}: ${sign(f, i).join(", ") || "1등을 대지 않음"}`).join("\n")}\n\n각 AI의 답에서 1등으로 읽힌 이름을 셌습니다. 1등을 여럿 부른 AI는 모두 셌습니다. GenRank.com 순위가 아닙니다. AI가 부른 이름이라 품질 순서도 아닙니다.\n${source(t)}\nhttps://www.genrank.com/ko-kr/q/${t.slug}`, tags: [t.label.replace(/\s/g, ""), "AI추천", "AI비교"] };
}

/** 모든 주제를 합쳐서 본 이번 주. 두 주 모두 1등을 부른 경우만 센다 */
export function week(topics: Topic[]) {
  const by = AIS.map(([, ai]) => ({ ai, seen: 0, changed: 0 })), shapes = { flip: 0, all: 0, odd: 0, split: 0, most: 0 };
  for (const t of topics) { const f = facts(t); shapes[shape(f)]++; f.now.forEach((x, i) => { if (x.names.length && f.was[i].length) { by[i].seen++; if (f.changed[i]) by[i].changed++; } }); }
  const seen = by.reduce((n, x) => n + x.seen, 0), changed = by.reduce((n, x) => n + x.changed, 0);
  return { seen, changed, shapes, by: by.sort((a, b) => b.changed / b.seen - a.changed / a.seen) };
}
export const ask = (t: Topic) => `https://www.genrank.com/ko-kr/q/${t.slug}`;
/** 그 질문이 속한 GenRank.com 카테고리 순위 */
export const shelfOf = (t: Topic) => (t.cat ? `https://www.genrank.com/ko-kr/c/${t.cat}` : null);
/** AI가 부른 이름의 GenRank.com 페이지. 없으면 null */
export const pageOf = (t: Topic, name: string) => (t.pages?.[name] ? `https://www.genrank.com/ko-kr/e/${encodeURIComponent(t.pages[name])}` : null);
export const day = DAY;
