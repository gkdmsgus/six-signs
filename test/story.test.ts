import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ics } from "../src/calendar.ts";
import { direct, readTime, schedule } from "../src/plan.ts";
import { mix, SR, tidy } from "../src/sound.ts";
import { clean, facts, josa, post, script, shape, spice, week, type Topic } from "../src/story.ts";
import { finding, render, usable } from "../src/view.ts";

const ids = ["openai/gpt", "anthropic/claude", "google/gemini", "serpapi/google-ai-overview", "serpapi/naver-ai-overview", "serpapi/naver-ai-mode"];
const T = (now: string[][], was: string[][]): Topic => ({ slug: "s", label: "빵", question: "어디?", week: "2026-12-20", before: "2026-12-13", now: Object.fromEntries(ids.map((k, i) => [k, now[i]])), was: Object.fromEntries(ids.map((k, i) => [k, was[i]])) });
const A = ["가"], B = ["나"], C = ["다"], all = JSON.parse(readFileSync("src/topics.json", "utf8")) as Topic[], text = (t: Topic) => script(t).map((l) => l.say).join(" ");

test("이름이 갈라진 브랜드를 하나로 센다", () => { assert.equal(clean("메가엠지씨커피"), "메가커피"); assert.equal(clean("BBQ (제너시스BBQ)"), "BBQ"); });
test("1등을 여럿 부르면 모두 한 표씩", () => assert.deepEqual(facts(T([["가", "나"], A, A, A, A, B], [A, A, A, A, A, A])).groups, [["가", 5], ["나", 2]]));
test("동점이면 뒤집혔다고 하지 않는다", () => { const t = T([A, A, A, B, B, B], [B, B, B, B, B, A]); assert.equal(facts(t).flipped, false); assert.match(text(t), /동점/); });
test("정말 바뀌었을 때만 뒤집혔다고 한다", () => assert.match(text(T([A, A, A, A, B, C], [B, B, B, B, A, C])), /지난주 1등은 나였습니다. 일주일 만에 뒤집혔어요/));
test("1등을 대지 않은 AI도 질문을 받은 수에 넣는다", () => assert.match(text(T([A, A, A, A, B, []], [A, A, A, A, B, []])), /AI 여섯 명이 .* 1등을 댄 다섯 명 중 딱 한 명만/));
test("이름을 댄 AI가 적으면 만들지 않는다", () => assert.equal(spice(T([A, A, A, [], [], []], [A, A, A, A, A, A])), 0));
test("내 1등은 마지막 장면과 올릴 글에 들어간다", () => { const t = usable(all)[0]; assert.equal(script(t, "우리 동네").at(-1)!.say, "제 1등은 우리 동네. 여러분은요?"); assert.match(post(t, "우리 동네").body, /제 1등: 우리 동네/); });
test("조사", () => { assert.equal(josa("피자", "을를"), "피자를"); assert.equal(josa("BBQ", "이가"), "BBQ가"); });
test("우리가 물은 것처럼, GenRank 순위인 것처럼 말하지 않는다", () => { for (const t of usable(all)) { assert.ok(!/물었|GenRank 순위/.test(text(t)), t.label); assert.match(post(t).body, /GenRank\.com 순위가 아닙니다/); assert.match(post(t).body, /ko-kr\/q\//); } });
test("모든 주제의 영상 계획이 선다: 20~45초, 장면이 이어지고 소리가 끝을 넘지 않는다", () => {
  for (const t of usable(all)) { const d = direct(t), p = schedule(d, d.cues.map(readTime)); assert.ok(p.dur > 20 && p.dur < 45, `${t.label} ${p.dur}`); p.scenes.reduce((e, s) => { assert.ok(Math.abs(s.t0 - e) < 1e-6 && s.t1 > s.t0); return s.t1; }, 0); assert.ok(p.sfx.every((e) => e.t < p.dur)); }
});
test("목소리가 길어지면 장면도 길어진다", () => { const d = direct(all[0]), base = d.cues.map(readTime); assert.ok(schedule(d, base.map((x) => x + 1)).dur > schedule(d, base).dur + d.cues.length - 1); });
test("소리가 찌그러지지 않는다", () => { const x = mix(2, [], [{ type: "tada", t: 0.2 }, { type: "pop", t: 0.3 }], { key: 0, bpm: 100, bed: true, stops: [] }); assert.ok(x.every((v) => Math.abs(v) <= 1)); assert.ok(x.some((v) => Math.abs(v) > 0.05)); });
test("무음만 녹음되면 빈 소리", () => assert.equal(tidy(new Float32Array(SR)).length, 0));
test("발견 문장의 숫자가 자료와 같다", () => { const w = week(all); assert.ok(finding(all).includes(`${w.seen}번 가운데 <b>${w.changed}번</b>`)); const n = ["영", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟", "아홉", "열"].findIndex((x) => finding(all).includes(`열에 ${x}꼴`)); assert.ok(Math.abs(n / 10 - w.changed / w.seen) <= 0.05); assert.equal(w.shapes.all, all.filter((t) => shape(facts(t)) === "all").length); });
test("첫 HTML에 주제, 답, 출처 링크가 있다", () => { const h = render(all, null, "/"); for (const t of usable(all)) assert.ok(h.includes(`/t/${t.slug}/`)); assert.match(h, /genrank\.com\/ko-kr\/q\//); assert.ok(!/undefined|NaN/.test(h)); });
test("달력 알림", () => { const f = ics("2026-12-20", "https://example.com/"); assert.match(f, /DTSTART:20261228T110000Z/); assert.ok(!/[^\r]\n/.test(f)); });
test("비밀과 문구: 키도 빈말도 이모지도 없다", () => { for (const f of ["src/main.ts", "src/view.ts", "src/film.ts", "src/story.ts", "index.html", "README.md"]) { const s = readFileSync(f, "utf8"); assert.ok(!/Bearer |한눈에|인사이트|스마트한|심사위원/.test(s), f); assert.ok(!/\p{Extended_Pictographic}/u.test(s), f); } });
