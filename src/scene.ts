// 말할 줄마다 여섯이 어떻게 움직이는지. 카메라 위에 세울 때와 카메라 없이 영상으로 만들 때 같이 쓴다.
import { beats, POP, same, sequel, STAMP, type Beat, type Side, type Vote } from "./beats.ts";
import type { Judged, Vow } from "./oracle.ts";
import { direct, type Sfx } from "./plan.ts";
import { actor, credit, ease, myBoard, words } from "./stage.js";
import { AIS, day, source, type Topic } from "./story.ts";

type Look = [number, number];
/** 자리. 카메라가 있으면 얼굴 아래에 작게, 없으면 화면 가운데에 크게 */
const PLACE = { cam: { x: [194, 494, 794], y: [1078, 1386], s: 0.78, words: 436, credit: 1532 }, film: { x: [194, 494, 794], y: [850, 1235], s: 1, words: 500, credit: 1440 } };
const at3 = (side: Side) => (side === "film" ? PLACE.film : PLACE.cam);
const GREY = "#c9ccd6", TONE = ["#ee8d72", "#5ea8d4", "#dfb040", "#7cb97a", "#ae8fdb", "#e08fb0"];
export type Show = {
  list: Beat[]; text: string;
  /** 이 줄을 넘기기 전에 기다릴 초 */
  hold(at: number): number;
  /** at번째 줄이 시작된 지 u초의 그림. now는 숨쉬기와 깜빡임에 쓰는 시계 */
  frame(at: number, u: number, now: number, side: Side, lift: number, holding?: boolean, vote?: Vote | null): string;
  /** at번째 줄에서 엄지 판정을 받는지. 받는 줄에서는 엄지를 올리거나 내리면 여섯이 반응한다 */
  judge(at: number): boolean;
  /** at번째 줄에 손을 들면 손에 쥐어지는 팻말의 글 */
  prop(at: number): string;
  sounds(at: number): Sfx[];
};
const bet = (pick: number | null) => (pick === null || pick < 0 ? "안 바꾼다" : `${AIS[pick][1]} 바꾼다`);
const fidget = (x: number): Look => [x < 494 ? -0.8 : 0.8, 0.45];

/** 1편: 이번 주 답 */
export function first(t: Topic, mine: string, side: Side, pick: number | null, lead: string | null = null): Show {
  const list = beats(t, mine, side, pick, lead), d = direct(t, mine), mates = same(t, mine), rv = list.findIndex((b) => b.kind === "reveal"), top = d.top;
  return {
    list, text: JSON.stringify(d) + list.map((b) => b.say + b.do).join("") + mine + t.label + "내 1등 지난주 외 팻말 들어! 숏츠 0편은? 제각각 모두 그대로 명 바꿈 안 바꾼다 여러분은" + STAMP.up + STAMP.down,
    hold: (at) => (at === rv ? POP(5) : 0),
    judge: (at) => list[at].kind === "count",
    prop(at) {
      const k = list[at].kind, n = d.ais.filter((a) => a.changed).length;
      return k === "hook" ? (lead ? "숏츠 0편" : "1등은?") : k === "ask" ? t.label : k === "reveal" ? "팻말 들어!" : k === "count" ? top ?? "제각각" : k === "twist" ? (n ? `${n}명 바꿈` : "모두 그대로") : k === "mine" ? mine : k === "vow" ? bet(pick) : "여러분은?";
    },
    frame(at, u, now, side, lift, holding = false, vote = null) {
      const G = at3(side), seat = d.ais.map((a) => [G.x[a.seat % 3], G.y[a.seat > 2 ? 1 : 0]] as const);
      const b = list[at], turn = at > rv ? 9 : at < rv ? -1 : Math.min(5, Math.floor((u - POP(0)) / (POP(1) - POP(0)))), who = at === rv && u < POP(5) + 1 ? d.order[turn] ?? -1 : -1;
      const one = (i: number) => {
        const a = d.ais[i], [x, y] = seat[i], nth = d.order.indexOf(i), since = at > rv ? 9 : at === rv ? u - POP(nth) : -1, on = who === i;
        let look: Look = side === "me" ? [(494 - x) / 420, -0.95] : [0, -0.2], mood = "smile", hop = 0, old = false, squash = 0;
        const jump = (from: number, h: number) => { hop += h * ease.bump((u - from) / 0.36); };
        if (who >= 0) { const [sx, sy] = seat[who]; look = on ? [0, -0.6] : [Math.sign(sx - x) * 0.9, sy === y ? 0 : Math.sign(sy - y) * 0.7]; if (on) { mood = a.empty ? "flat" : a.odd ? "wobble" : "talk"; jump(POP(nth), a.empty ? 0 : 36); if (!a.empty) squash = -0.14 * ease.bump((u - POP(nth)) / 0.3); } else if (since > 0) mood = a.empty ? "flat" : "smile"; else if (d.ais[who].odd) mood = "o"; }
        if (b.kind === "hook") { mood = "grin"; jump(0.1 + a.seat * 0.07, 30); }
        if (b.kind === "count") {
          const win = !!top && a.votes.includes(top), v = vote ? u - vote.u0 : -1; mood = win ? "joy" : top && !a.empty ? "wobble" : "flat"; if (win) jump(0.15 + a.seat * 0.06, 44);
          if (vote && v >= 0 && !a.empty) { // 엄지 판정: 내 편이 된 쪽은 뛰고, 아닌 쪽은 놀랐다가 풀이 죽는다. 1등이 갈린 주에는 올리면 모두 뛰고 내리면 모두 풀이 죽는다
            if (top ? win === (vote.way === "up") : vote.way === "up") { mood = "joy"; jump(vote.u0 + 0.08 + a.seat * 0.05, 52); jump(vote.u0 + 0.62 + a.seat * 0.05, 30); }
            else { mood = v < 0.45 ? "o" : "flat"; look = [0, 0.9]; squash = 0.1 * ease.out(v / 0.4); }
          }
        }
        if (b.kind === "twist") { if (a.changed) { old = u > 0.35 && u < 2.6; mood = "wobble"; look = fidget(x); jump(0.3, 18); } else mood = d.moved ? "o" : "grin"; }
        if (b.kind === "mine") { if (mates[i]) { mood = "joy"; jump(0.4, 44); jump(1.0, 26); } else { mood = a.empty ? "flat" : "wobble"; look = u > 1.2 ? fidget(x) : [0, -0.95]; } }
        if (b.kind === "vow") { // 예언에 걸린 한 명을 모두가 쳐다본다
          if (pick === i) { mood = "wobble"; look = fidget(x); jump(0.3, 30); } else if (pick! >= 0) { const [px, py] = seat[pick!]; mood = "o"; look = [Math.sign(px - x) * 0.9, Math.sign(py - y) * 0.7]; } else { mood = "smile"; jump(0.2 + a.seat * 0.06, 20); }
        }
        if (b.kind === "end") { mood = "grin"; jump((u % 1.5) - a.seat * 0.09, 24); }
        if (at === rv && !a.empty) squash += 0.13 * ease.bump((u - POP(nth) + 0.2) / 0.22); // 들기 직전에 한 번 움츠린다
        const names = old ? a.was : a.sign, big = on ? 1 + 0.16 * ease.out((u - POP(nth)) / 0.2) : 1;
        return actor(i, { x, y: y + lift, s: G.s * big, look, mood, pop: since < 0 ? 0 : ease.back(since / 0.32), names, more: old ? a.wasMore : a.more, tone: a.tone < 0 ? GREY : d.tones[a.tone], old, empty: a.empty, hop, squash, name: a.name, lit: on || (b.kind === "vow" && pick === i), t: now });
      };
      const order = [0, 1, 2, 3, 4, 5].sort((p, q) => (p === who ? 1 : q === who ? -1 : d.ais[p].seat - d.ais[q].seat)), y = G.words, k = ease.back(u / 0.16);
      let top2 = "";
      if (b.kind === "mine" && !holding) top2 = myBoard(mine, y - 84, ease.back(u / 0.35), now) + (u > 0.7 ? words(b.say, y + 52, { size: 58, max: 1, k: ease.back((u - 0.7) / 0.16) }) : "");
      else if (b.kind !== "reveal") top2 = words(b.say, y, { size: b.kind === "ask" || b.kind === "end" ? 78 : 66, k, tag: b.kind === "ask" ? "GenRank.com이 AI에게 물은 질문" : b.kind === "vow" ? "다음 주 예언" : b.kind === "end" ? "댓글로 알려 주세요" : "", bg: b.kind === "end" || b.kind === "vow" ? "#c4482f" : "#2b3350" });
      return order.map(one).join("") + top2 + credit(source(t), G.credit);
    },
    sounds(at) {
      const k = list[at].kind;
      if (k === "reveal") return d.order.map((i, n) => ({ type: d.ais[i].empty ? "empty" : d.ais[i].odd ? "odd" : "pop", t: POP(n), p: n }));
      return k === "hook" ? [{ type: "hop", t: 0.1 }] : k === "ask" ? [{ type: "card", t: 0.05 }] : k === "count" ? [{ type: top ? "tada" : "hm", t: 0.15 }] : k === "twist" ? (d.moved ? [{ type: "flip", t: 0.35 }, { type: "flip", t: 2.6, p: 1 }] : []) : k === "mine" ? [{ type: "card", t: 0.1 }, { type: mates.some(Boolean) ? "tada" : "hm", t: 0.7 }] : k === "vow" ? [{ type: "sting", t: 0.05 }] : [{ type: "chime", t: 0.1 }];
    },
  };
}

/** 2편: 지난 예언이 맞았나 */
export function second(label: string, v: Vow, j: Judged, score: { all: number; hit: number }, next: number | null, trial = false): Show {
  const list = sequel(label, v, j, score, next, trial), one = v.pick >= 0, FLIP = 1.05, TURN = (i: number) => 0.7 + i * 0.28;
  const names = [...new Set(j.now.flat())], tone = (x: string[]) => (x.length ? TONE[names.indexOf(x[0]) % 6] : GREY), when = `출처: GenRank.com ${j.week.slice(0, 4)}년 ${day(j.week)} 주, ${day(j.next)} 주`;
  const step = (k: string) => list.findIndex((b) => b.kind === k), changed = j.moved.flatMap((m, i) => (m ? [i] : []));
  return {
    list, text: JSON.stringify([label, j.was, j.now, list, AIS.map(([, ai]) => ai), when]) + "예언 편 연습 다음 주 외…0123456789 두구두구 무효 적중! 빗나감 명 바꿈 번 중 안 바꾼다 다음 편에!",
    hold: (at) => (list[at].kind === "after" ? FLIP + 0.5 : list[at].kind === "others" ? TURN(changed.length) + 0.2 : 0),
    judge: () => false,
    prop(at) {
      const k = list[at].kind;
      return k === "recall" ? "지난 예언" : k === "before" ? "지난주" : k === "after" ? "두구두구" : k === "verdict" ? (j.hit === null ? "무효" : j.hit ? "적중!" : "빗나감") : k === "others" ? `${changed.length}명 바꿈` : k === "mine" ? `${score.all}번 중 ${score.hit}번` : k === "vow" ? bet(next) : "다음 편에!";
    },
    frame(at, u, now, side, lift) {
      const G = at3(side), b = list[at], seat = AIS.map((_, i) => [G.x[i % 3], G.y[i > 2 ? 1 : 0]] as const);
      const actors = AIS.map(([, name], i) => {
        const [x, y] = seat[i], mine = !one || i === v.pick, m = j.moved[i];
        let look: Look = side === "me" ? [(494 - x) / 420, -0.95] : [0, -0.1], mood = "smile", hop = 0, since = -1, old = false, lit = one && mine;
        const jump = (from: number, h: number) => { hop += h * ease.bump((u - from) / 0.36); };
        const stare = (k: number) => { const [px, py] = seat[k]; look = k === i ? look : [Math.sign(px - x) * 0.9, Math.sign(py - y) * 0.7]; };
        if (at > step("before") && mine) since = 9;
        if (b.kind === "recall") { mood = "grin"; if (mine) jump(0.2 + (one ? 0 : i * 0.06), 36); else if (one) stare(v.pick); }
        if (b.kind === "before") { old = true; if (mine) { since = u - 0.2 - (one ? 0 : i * 0.1); mood = "talk"; } else stare(v.pick); }
        if (b.kind === "after") { old = u < FLIP; if (mine) { mood = old ? "wobble" : m ? "o" : "grin"; if (old) look = [Math.sin(u * 9) * 0.8, 0.1]; else jump(FLIP, 40); } else { stare(v.pick); mood = old ? "smile" : m === null ? "smile" : "o"; } }
        if (b.kind === "verdict") { mood = j.hit === null ? "flat" : j.hit ? "joy" : mine ? "grin" : "wobble"; if (j.hit) { jump(0.1 + i * 0.05, 48); jump(0.62 + i * 0.05, 30); } }
        if (b.kind === "others") { const k = changed.indexOf(i), t0 = k < 0 ? 0 : TURN(k); if (!mine) { since = u - 0.05 - i * 0.05; old = k >= 0 && u < t0 + 0.12; } lit = k >= 0 && u >= t0; mood = lit ? "o" : "smile"; if (k >= 0) jump(t0, 30); }
        if (at > step("others")) { since = 9; lit = false; }
        if (b.kind === "mine") { mood = "joy"; jump(0.2 + i * 0.05, 30); }
        if (b.kind === "vow") { lit = next === i; if (next === i) { mood = "wobble"; look = fidget(x); jump(0.3, 30); } else if (next! >= 0) { mood = "o"; stare(next!); } }
        if (b.kind === "end") { mood = "grin"; jump((u % 1.5) - i * 0.09, 24); }
        const say = old ? j.was[i] : j.now[i];
        return actor(i, { x, y: y + lift, s: G.s, look, mood, pop: since < 0 ? 0 : ease.back(since / 0.32), names: say.slice(0, 2), more: Math.max(0, say.length - 2), tone: tone(say), old: old ? day(j.week) : false, empty: !say.length, hop, name, lit, t: now });
      });
      const hide = b.kind === "after" && one && u < FLIP, say = hide ? `${day(j.next)} 주에는…` : b.say, k = ease.back((b.kind === "after" && u >= FLIP ? u - FLIP : u) / 0.16);
      const good = b.kind === "verdict" && j.hit;
      return actors.join("") + words(say, G.words, { size: b.kind === "verdict" || b.kind === "end" || b.kind === "after" ? 80 : 64, k, fill: good ? "#c4482f" : undefined, tag: b.kind === "recall" ? (trial ? "연습" : `예언 ${(v.ep ?? 1) + 1}편`) : b.kind === "vow" ? "다음 예언" : b.kind === "end" ? "댓글로 알려 주세요" : "", bg: b.kind === "recall" ? "#2b3350" : "#c4482f" }) + credit(when, G.credit);
    },
    sounds(at) {
      const k = list[at].kind;
      return k === "recall" ? [{ type: "hop", t: 0.1 }] : k === "before" ? [{ type: "pop", t: 0.2 }] : k === "after" ? [{ type: "roll", t: 0.1, len: 0.85 }, { type: "flip", t: FLIP }, { type: "pop", t: FLIP + 0.12, p: 4 }] : k === "verdict" ? [{ type: j.hit ? "tada" : "hm", t: 0.08 }] : k === "others" ? changed.map((_, n) => ({ type: "flip", t: TURN(n) })) : k === "mine" ? [{ type: "card", t: 0.1 }] : k === "vow" ? [{ type: "sting", t: 0.05 }] : [{ type: "chime", t: 0.1 }];
    },
  };
}
