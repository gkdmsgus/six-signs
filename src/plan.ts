// 대본 → 연출 계획. 화면도 소리도 이 계획만 보고 만든다. 숫자와 이름은 모두 story.ts에서 온다.
import { facts, josa, script, shape, sign, source, type Line, type Topic } from "./story.ts";

export const FPS = 30;
export type Cue = { kind: Line["kind"]; ai?: number; say: string; speak: string; tag?: string; rate: number; pre: number; post: number };
export type Sfx = { type: "hop" | "card" | "pop" | "empty" | "roll" | "odd" | "tick" | "tada" | "hm" | "sting" | "flip" | "chime"; t: number; p?: number; len?: number };

function rng(text: string) {
  let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h |= 0; h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// 종류마다 바탕색과 무늬가 다르다. 차분한 종이 색에 포인트 한 가지
const LOOK = {
  flip: { bg: "#eef1f6", soft: "#e2e8f1", accent: "#4a78c2", pattern: "stripe" },
  all: { bg: "#edf5ee", soft: "#dfeee2", accent: "#3f9a76", pattern: "dot" },
  odd: { bg: "#fbf1e6", soft: "#f6e4d2", accent: "#dd6f52", pattern: "plus" },
  split: { bg: "#f8f4e1", soft: "#f0e8c8", accent: "#b98a14", pattern: "check" },
  most: { bg: "#f5f0ea", soft: "#ebe2d8", accent: "#c96f5c", pattern: "dot" },
} as const;
const TONE = ["#ee8d72", "#5ea8d4", "#dfb040", "#7cb97a", "#ae8fdb", "#e08fb0"];
const STAMP = { flip: "몇 명이 같을까?", most: "몇 명이 같을까?", all: "전원 일치", odd: "한 명만 다름", split: "1등 없음" };

/** 누가 어디 앉고, 어떤 순서로 팻말을 들고, 무슨 말을 얼마나 빨리 할지 정한다 */
export function direct(t: Topic, mine = "", pick: number | null = null, lead: string | null = null) {
  const f = facts(t), kind = shape(f), rand = rng(t.slug + t.week), lines = script(t, mine, pick, lead);
  const seat = [0, 1, 2, 3, 4, 5]; for (let i = 5; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [seat[i], seat[j]] = [seat[j], seat[i]]; }
  const top = f.top?.[0] ?? null, tie = !f.top && f.groups[0][1] > 1, alone = f.groups[0][1] === 1;
  const ais = f.now.map((x, i) => {
    const names = sign(f, i);
    return { name: x.ai, seat: seat[i], sign: names.slice(0, 2), more: Math.max(0, names.length - 2), empty: !names.length, tone: names.length ? f.groups.findIndex(([n]) => n === names[0]) % TONE.length : -1, odd: kind === "odd" && !!names.length && !names.includes(top!), changed: f.changed[i], was: f.was[i].slice(0, 2), wasMore: Math.max(0, f.was[i].length - 2), votes: names };
  });
  const bySeat = [0, 1, 2, 3, 4, 5].sort((a, b) => seat[a] - seat[b]), full = bySeat.filter((i) => !ais[i].empty), none = bySeat.filter((i) => ais[i].empty);
  // 팻말 드는 순서가 종류마다 다르다
  let order: number[];
  if (kind === "odd") order = [...full.filter((i) => !ais[i].odd), ...none, ...full.filter((i) => ais[i].odd)]; // 딴소리한 AI를 맨 끝에
  else if (kind === "all") order = [...full, ...none]; // 앉은 순서대로 물결
  else if (tie) { const a = full.filter((i) => ais[i].sign[0] === f.groups[0][0]), b = full.filter((i) => ais[i].sign[0] !== f.groups[0][0]); order = []; while (a.length || b.length) { if (a.length) order.push(a.shift()!); if (b.length) order.push(b.shift()!); } order.push(...none); } // 한 표씩 주고받기
  else order = [0, 1, 2, 3, 4, 5]; // 이름 순서대로, 자리는 섞여 있어 여기저기서 든다
  const R = 2, cues: Cue[] = [];
  const reveal = new Map(lines.filter((l) => l.kind === "reveal").map((l) => [l.ai!, l]));
  for (const l of lines) {
    if (l.kind === "reveal") { if (l.ai !== 0) continue; // 여섯 줄을 한꺼번에, 정한 순서로 넣는다
      order.forEach((i, k) => {
        const a = ais[i], say = reveal.get(i)!.say, prev = k ? ais[order[k - 1]] : null, last = k === order.length - 1;
        const also = !!prev && !a.empty && !a.odd && prev.sign[0] === a.sign[0];
        const speak = a.empty ? `${josa(a.name, "은는")}, ${say}.` : `${a.name}${a.odd ? "만" : also ? "도" : ""}, ${say}.`;
        const c: Cue = { kind: "reveal", ai: i, say, tag: a.name, speak, rate: R, pre: 0.05, post: last ? 0.3 : 0.14 };
        if (kind === "all") { c.rate = R + Math.min(2, k >> 1); c.post = last ? 0.3 : [0.2, 0.14, 0.1, 0.07, 0.05][Math.min(k, 4)]; } // 점점 빨라진다
        if (kind === "odd") { if (a.odd) { c.pre = 0.85; c.rate = R - 1; c.post = 0.55; } else { c.rate = R + 1; c.post = 0.08; } } // 같은 답은 후다닥, 다른 답 앞에서 뜸을 들인다
        if (kind === "split" && !alone) c.post = last ? 0.3 : 0.2;
        cues.push(c);
      });
      continue;
    }
    const gap = { hook: [0.1, 0.2], ask: [0.3, 0.3], count: [0.3, 0.45], twist: [0.55, 0.6], end: [0.35, 2.5] }[l.kind];
    cues.push({ kind: l.kind, say: l.say, speak: l.say, rate: l.kind === "twist" ? R - 1 : R, pre: gap[0], post: gap[1] });
  }
  // 표를 모으는 판. 두 표 넘게 받은 이름 위주로 세 줄까지
  const rows = alone ? [] : f.groups.slice(0, f.groups.length > 3 ? 2 : 3).map(([name, n], r) => ({ name, n, tone: r % TONE.length }));
  return {
    kind, cues, order, ais, rows, rest: alone ? 0 : f.groups.length - rows.length, top, tie, alone,
    before: f.before?.[0] ?? null, flipped: f.flipped, moved: f.moved, named: f.named, asked: f.asked,
    label: t.label, question: t.question, source: source(t), stamp: lead ? "숏츠 0편" : STAMP[kind], look: LOOK[kind], tones: TONE,
    entry: Math.floor(rand() * 3), drift: rand() * 360, slug: t.slug, week: t.week, vow: pick,
  };
}
export type Direction = ReturnType<typeof direct>;

/** 말 한 덩이를 자막 조각으로 나눈다. 쉼표와 마침표에서 끊고, 글자 수만큼 시간을 준다 */
function subs(say: string, t0: number, t1: number) {
  const parts = say.split(/(?<=[,.?!])\s+/).filter(Boolean), total = parts.reduce((a, p) => a + p.length + 2, 0);
  let t = t0; return parts.map((p) => { const d = ((p.length + 2) / total) * (t1 - t0), s = { text: p.replace(/,$/, ""), t0: t, t1: t + d }; t += d; return s; });
}

/** 음성 길이를 받아 장면 시간, 표 날아가는 시간, 효과음 시간을 정한다 */
export function schedule(d: Direction, durs: number[]) {
  const sfx: Sfx[] = [{ type: "hop", t: 0.05 }], seatOf = d.ais.map((a) => a.seat);
  let t = 0, nth = 0;
  const tokens: { ai: number; row: number; slot: number; t0: number; t1: number }[] = [];
  const scenes = d.cues.map((c, i) => {
    const t0 = t, v0 = t0 + c.pre, v1 = v0 + durs[i]; let t1 = v1 + c.post;
    if (c.kind === "ask") sfx.push({ type: "card", t: t0 + 0.05 });
    if (c.kind === "reveal") { const a = d.ais[c.ai!];
      if (a.odd) sfx.push({ type: "roll", t: t0 + 0.05, len: c.pre - 0.1 }, { type: "odd", t: v0 - 0.04 });
      else sfx.push({ type: a.empty ? "empty" : "pop", t: v0 - 0.04, p: nth });
      nth++;
    }
    if (c.kind === "count") {
      const fly = d.rows.flatMap((r, row) => d.ais.map((a, ai) => ({ a, ai })).filter((x) => x.a.votes.includes(r.name)).sort((x, y) => seatOf[x.ai] - seatOf[y.ai]).map((x, slot) => ({ ai: x.ai, row, slot })));
      const step = Math.min(0.2, 1.5 / Math.max(1, fly.length));
      fly.forEach((k, n) => { const s = t0 + 0.3 + n * step; tokens.push({ ...k, t0: s, t1: s + 0.42 }); sfx.push({ type: "tick", t: s + 0.42, p: n }); });
      const landed = fly.length ? t0 + 0.3 + (fly.length - 1) * step + 0.42 : t0 + 0.4;
      sfx.push({ type: d.top ? "tada" : "hm", t: landed + 0.12 });
      t1 = Math.max(t1, landed + 0.9);
    }
    if (c.kind === "twist") { sfx.push({ type: "sting", t: t0 + 0.05 }); }
    if (c.kind === "end") sfx.push({ type: "chime", t: t0 + 0.1 });
    t = t1;
    const sub = c.kind === "reveal" ? [{ text: c.say, t0: v0 - 0.05, t1 }] : subs(c.say, v0, v1 + Math.min(0.3, c.post));
    return { kind: c.kind, ai: c.ai, tag: c.tag, t0, v0, v1, t1, subs: sub };
  });
  const tw = scenes.find((s) => s.kind === "twist")!, back = tw.subs[1]?.t0 ?? (tw.v0 + tw.v1) / 2; // 지난주 팻말을 보여 주다가 이번 주로 돌아오는 때
  if (d.flipped || d.moved) sfx.push({ type: "flip", t: tw.t0 + 0.3 }, { type: "flip", t: back, p: 1 });
  const landed = tokens.length ? Math.max(...tokens.map((k) => k.t1)) : scenes.find((s) => s.kind === "count")!.t0 + 0.4;
  return { ...d, W: 1080, H: 1920, fps: FPS, dur: t, scenes, tokens, sfx, back, landed, cover: Math.min(scenes[0].t1 - 0.1, Math.max(1.4, (scenes[0].subs[1]?.t0 ?? 1) + 0.5)) };
}
export type Plan = ReturnType<typeof schedule>;

/** 목소리가 없을 때 자막을 읽을 시간. 글자 수로 정한다 */
export const readTime = (c: Cue) => (c.kind === "reveal" ? Math.min(1.5, 0.72 + c.say.length * 0.045) : 0.7 + c.say.length * 0.098) * (c.rate > 3 ? 0.86 : 1);
