import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { daysTo, ics, inDays } from "../src/calendar.ts";
import { direct, readTime, schedule } from "../src/plan.ts";
import { mix, SR, tidy } from "../src/sound.ts";
import { clean, facts, josa, post, script, shape, sign, spice, week, vow, type Topic } from "../src/story.ts";
import { notice } from "../src/notice.ts";
import { beats, POP, same, sequel, STAMP } from "../src/beats.ts";
import { habit, judge, lapsed, moved, odds, type History } from "../src/oracle.ts";
import { answers, empties, finding, lineup, render, shown, spot, usable, watchers, at, sameEyes } from "../src/view.ts";
import { differs, sameFilm } from "../src/finding.ts";
import { palm, Raise, thumb, Verdict, UP, DOWN } from "../src/hand.ts";
import { headOf, metaFor } from "../src/meta.ts";
import { first, second } from "../src/scene.ts";
import { cited, gap, gaps, lead, recent, shelf, span, tally, videoId, type Videos } from "../src/videos.ts";

const ids = ["openai/gpt", "anthropic/claude", "google/gemini", "serpapi/google-ai-overview", "serpapi/naver-ai-overview", "serpapi/naver-ai-mode"];
const T = (now: string[][], was: string[][]): Topic => ({ slug: "s", label: "빵", question: "어디?", week: "2026-12-20", before: "2026-12-13", now: Object.fromEntries(ids.map((k, i) => [k, now[i]])), was: Object.fromEntries(ids.map((k, i) => [k, was[i]])) });
const videos = recent(JSON.parse(readFileSync("src/videos.json", "utf8")) as Videos);
const past = JSON.parse(readFileSync("src/history.json", "utf8")) as History;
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
test("발견 문장의 숫자가 자료와 같다", () => { const x = habit(past), seen = x.reduce((n, y) => n + y.seen, 0), ch = x.reduce((n, y) => n + y.moved, 0), h = finding(all, past); assert.ok(h.includes(`${seen.toLocaleString("ko-KR")}번 가운데 <b>${ch.toLocaleString("ko-KR")}번</b>`)); assert.ok(h.includes(`일주일 만에</span> ${Math.round((ch / seen) * 100)}%가 바뀌어요`)); assert.ok(h.includes(`질문은 ${all.filter((t) => shape(facts(t)) === "all").length}개`)); });
test("첫 HTML에 주제, 답, 출처 링크가 있다", () => { const h = render(all, null, "/", videos, past); for (const t of usable(all)) assert.ok(h.includes(`/t/${t.slug}/`)); assert.match(h, /genrank\.com\/ko-kr\/q\//); assert.ok(!/undefined|NaN/.test(h)); });
test("달력 알림", () => { const f = ics("2026-12-20", "https://example.com/"); assert.match(f, /DTSTART:20261228T110000Z/); assert.ok(!/[^\r]\n/.test(f)); });
test("비밀과 문구: 키도 빈말도 이모지도 없다", () => { for (const f of ["src/main.ts", "src/view.ts", "src/film.ts", "src/duet.ts", "src/beats.ts", "src/scene.ts", "src/oracle.ts", "src/story.ts", "src/notice.ts", "src/style.css", "docs/design.md", "index.html", "README.md"]) { const s = readFileSync(f, "utf8"); assert.ok(!/Bearer |한눈에|인사이트|스마트한|심사위원/.test(s), f); assert.ok(!/\p{Extended_Pictographic}/u.test(s), f); } });
test("유튜브 주소에서 영상 번호를 꺼내고, 아닌 주소는 거른다", () => {
  assert.deepEqual(videoId("https://www.youtube.com/shorts/EDqaV6CvNNA?feature=share"), { id: "EDqaV6CvNNA", shorts: true });
  for (const u of ["https://youtu.be/xFQQXDQxCJg?si=a", "https://www.youtube.com/watch?t=334&v=xFQQXDQxCJg", "https://m.youtube.com/watch?v=xFQQXDQxCJg&t=1"]) assert.equal(videoId(u)?.id, "xFQQXDQxCJg", u);
  for (const u of ["", "https://www.youtube.com/@channel", "https://youtube.com/results?search_query=abcdefghijk", "https://example.com/watch?v=xFQQXDQxCJg"]) assert.equal(videoId(u), null, u);
});
test("AI마다 답과 인용을 센다. 답이 없으면 세지 않는다", () => {
  const w = tally({ titles: {}, log: { "a|2026-12-13": [["x"], [], null, ["y", "z"], [], []], "a|2026-12-20": [[], [], [], [], [], []] } });
  assert.deepEqual(w.by.map((x) => [x.answers, x.cited]), [[2, 1], [2, 0], [1, 0], [2, 1], [2, 0], [2, 0]]); assert.equal(w.answers, 11); assert.equal(w.to, "2026-12-20");
});
test("볼 수 없는 영상은 목록에서 빼고, 같은 영상은 한 줄로 묶는다", () => {
  const v: Videos = { titles: { aaaaaaaaaaa: "본 것" }, log: { "s|2026-12-13": [[], [], ["aaaaaaaaaaa"], [], [], []], "s|2026-12-20": [[], [], [], ["s:aaaaaaaaaaa", "bbbbbbbbbbb"], [], []] } };
  assert.equal(cited(v, "s").length, 3); assert.deepEqual(shelf(v, "s").map((x) => [x.title, x.times, x.ais.length]), [["본 것", 2, 2]]);
});
test("화면에 적은 인용 수가 자료와 같다", () => { const w = tally(videos), n = w.by.reduce((s, x) => s + x.cited, 0), h = watchers(videos, usable(all)); assert.ok(h.includes(`근거로 든 답 ${n}개`)); for (const x of w.by) assert.ok(h.includes(`답 ${x.answers}개 중 ${x.cited}개`), x.ai); });
test("빈 결과를 화면에서 알린다: 영상이 없는 주제, 만들 주제가 없는 주", () => {
  const t = usable(all)[0]; assert.ok(shown({ titles: {}, log: { [`${t.slug}|2026-12-20`]: [[], [], [], [], [], []] } }, t).includes("영상을 근거로 든 AI가 없었어요"));
  assert.ok(render([], null, "/", videos, past).includes(notice.noTopic));
});
test("비어 있는 자리마다 다음에 할 일을 적은 안내가 나온다", () => {
  const h = render(all, null, "/", videos, past, "oracle"); assert.match(h, /id="vow-none"><div class="vacant">[\s\S]*?아직 건 예언이 없어요/); assert.match(h, /id="track-none"><div class="vacant">[\s\S]*?아직 지켜보는 영상이 없어요/); assert.doesNotMatch(h, /id="record" hidden/);
  const none = shown({ titles: {}, log: { [`${all[0].slug}|2026-12-20`]: [[], [], [], [], [], []] } }, all[0]); assert.match(none, /class="vacant"/); assert.match(none, /영상을 근거로 든 AI가 없었어요/); assert.match(none, /ko-kr\/q\//);
  const m = readFileSync("src/main.ts", "utf8"); for (const k of ["vow-none", "track-none"]) assert.ok(m.includes(`$("${k}").hidden`), `${k}: 기록이 생기면 숨긴다`);
});
test("늦은 답, 느린 연결, 오류 안내가 있고 화면 코드가 쓴다", () => { assert.match(notice.stale("2026-12-20", 2), /새 답이 아직 안 왔어요\(2일 늦음\).*12월 20일/); const m = readFileSync("src/main.ts", "utf8"); for (const k of ["stale", "slow", "broken", "offline", "notUrl"]) assert.ok(m.includes(`notice.${k}`), k); });

test("빈자리: 구글 AI가 영상을 세 번 넘게 찾았고 숏츠가 없을 때만", () => {
  const row = (g: string[], o: string[]) => [["x"], [], g, o, [], []], v = (last: string[]): Videos => ({ titles: { a: "2025년 추천", b: "2026년판, 2025년과 비교" }, log: { "s|2026-12-13": row(["a"], ["b"]), "s|2026-12-20": row(last, []) } });
  const g = gap(v(["a"]), "s"); assert.deepEqual([g.asked, g.cited, g.films, g.shorts, g.old, g.empty], [4, 3, 2, 0, 1, true]); // ChatGPT가 든 영상은 세지 않는다
  assert.equal(gap(v(["s:c"]), "s").empty, false); assert.equal(gap(v([]), "s").empty, false); assert.equal(gap(v([]), "없는 질문").asked, 0);
});
test("화면의 빈자리 수와 문장이 자료와 같다", () => {
  const list = usable(all), g = gaps(videos, list.map((t) => t.slug)), h = empties(videos, list, "/"); assert.ok(h.includes(`주제 ${g.filter((x) => x.empty).length}개`)); assert.ok(g.findIndex((x) => !x.empty) >= g.filter((x) => x.empty).length || g.every((x) => x.empty));
  for (const t of list) { const s = spot(videos, t), x = gap(videos, t.slug); assert.equal(s.includes("숏츠 빈자리"), x.empty, t.label); assert.ok(s.includes(`답 ${x.asked}개`)); }
  assert.match(h, /AI가 꼭 근거로 드는 것도 아니에요/); assert.ok(empties({ titles: {}, log: { "a|2026-12-20": [[], [], [], [], [], []] } }, [], "/").includes(notice.noGap));
});
test("같이 찍는 대본: 내 1등과 같은 AI 수를 맞게 말하고, 내 1등이 없으면 그 줄을 뺀다", () => {
  const t = T([["파리 바게뜨"], A, A, B, B, []], [A, A, A, A, A, A]); assert.deepEqual(same(t, "파리바게뜨"), [true, false, false, false, false, false]); assert.deepEqual(same(t, ""), Array(6).fill(false));
  assert.ok(beats(t, "파리바게뜨", "me").some((b) => b.say === "저랑 같은 AI는 한 명입니다.")); assert.ok(beats(t, "우리 동네", "me").some((b) => b.say === "저랑 같은 답은 하나도 없네요."));
  assert.ok(!beats(t, "", "place").some((b) => b.kind === "mine")); assert.equal(beats(t, "", "me").at(-1)!.kind, "end"); for (let k = 1; k < 6; k++) assert.ok(POP(k) - POP(k - 1) > 0.8);
});
test("카메라가 막힌 때마다 안내가 있다", () => { const d = readFileSync("src/duet.ts", "utf8"); for (const k of ["camNo", "camNone", "camBusy", "camOld", "camStop"] as const) { assert.ok(notice[k].length > 20); assert.ok(d.includes(`notice.${k}`), k); } });
test("제품은 같은 계열을 하나로 센다", () => { assert.equal(clean("HOKA Bondi series"), clean("호카 본디 9")); assert.equal(clean("DJI Osmo Action 6"), clean("DJI 오즈모 액션 시리즈")); assert.notEqual(clean("DJI Neo"), clean("DJI Neo 2")); });

test("첫 화면에서 고른 주제와 처음 움직이는 영상이 같다", () => { const first = lineup(all, videos)[0]; assert.match(render(all, null, "/", videos, past), new RegExp(`data-slug="${first.slug}" aria-current="true"`)); assert.ok(gap(videos, first.slug).empty); assert.ok(!/usable\(/.test(readFileSync("src/main.ts", "utf8"))); assert.equal(lineup(all, videos).length, usable(all).length); });

const H: History = { s: { "2026-12-06": [A, A, A, A, A, []], "2026-12-13": [A, B, A, ["가", "나"], A, A], "2026-12-20": [B, B, A, B, [], A] } };
test("예언: 새 답이 없으면 기다리고, 들어오면 맞았는지 가린다", () => {
  assert.equal(judge(H, { slug: "s", week: "2026-12-20", pick: 0 }), null); assert.equal(judge(H, { slug: "없음", week: "2026-12-13", pick: 0 }), null);
  const at = (pick: number, week = "2026-12-13") => judge(H, { slug: "s", week, pick })!.hit;
  assert.equal(at(0), true); assert.equal(at(1), false); assert.equal(at(3), false); // 이름이 하나라도 겹치면 바꾼 것이 아니다
  assert.equal(at(4), null); assert.equal(at(-1), false); assert.equal(judge(H, { slug: "s", week: "2026-12-06", pick: 1 })!.next, "2026-12-13");
  assert.equal(moved(["호카 본디 9"], ["HOKA Bondi series"]), false); assert.deepEqual(odds(H, "s")[0], { seen: 2, moved: 1 }); assert.deepEqual(odds(H, "s")[5], { seen: 1, moved: 0 });
});
test("2편 대본이 결과와 같은 말을 한다", () => {
  const say = (pick: number, all = 0, next: number | null = null) => { const v = { slug: "s", week: "2026-12-13", pick }; return sequel("빵", v, judge(H, v)!, { all, hit: 1 }, next).map((b) => b.say).join(" "); };
  assert.match(say(0), /지난 예언.*ChatGPT가 답을 바꾼다고 했습니다.*12월 13일 주에는 가\..*12월 20일 주에는 나!.*제 예언이 맞았습니다.*딱 한 명/); assert.match(say(1), /빗나갔습니다. 답이 그대로/); assert.match(say(4), /무효/); assert.match(say(-1), /빗나갔습니다. 답이 바뀌었네요/);
  assert.ok(!/지금까지/.test(say(0, 1))); assert.match(say(0, 3), /3번 중 1번 맞혔습니다/); assert.match(say(0, 0, 5), /네이버 AI탭이 답을 바꿉니다/);
});
test("예언은 1편 끝과 올릴 글에 들어간다", () => { const t = usable(all)[0]; assert.match(script(t, "우리 동네", 2).at(-1)!.say, /제 1등은 우리 동네. 다음 주에는 Gemini가 답을 바꿉니다/); assert.match(post(t, "", -1).body, /제 예언: 다음 주에는 아무도/); assert.ok(beats(t, "", "me", 0).some((b) => b.say === vow(0))); assert.equal(beats(t, "", "me").some((b) => b.kind === "vow"), false); });
test("모든 주제에서 지난주로 예언을 해 볼 수 있다", () => { for (const t of all) for (let i = -1; i < 6; i++) { const j = judge(past, { slug: t.slug, week: t.before, pick: i }); assert.equal(j?.next, t.week, t.label); assert.deepEqual(j!.moved.map((x) => x === true), facts(t).changed, t.label); } });

test("연습으로 만든 영상은 예언이라고 말하지 않는다", () => { const v = { slug: "s", week: "2026-12-13", pick: 0 }, t = sequel("빵", v, judge(H, v)!, { all: 0, hit: 0 }, null, true).map((b) => b.say).join(" "); assert.match(t, /지난주 답으로 연습합니다/); assert.ok(!/제 예언|지난 예언/.test(t)); const m = readFileSync("src/main.ts", "utf8"); assert.match(m, /dataset\.done\) return/); });
test("1등을 대지 않은 주를 이름처럼 외치지 않는다", () => { const v = { slug: "s", week: "2026-12-13", pick: 4 }; assert.ok(sequel("빵", v, judge(H, v)!, { all: 0, hit: 0 }).some((b) => b.say === "12월 20일 주에는 1등을 대지 않았습니다.")); });
test("더 재지 않는 질문의 예언은 끝없이 기다리지 않는다", () => { const h: History = { ...H, old: { "2026-11-29": [A, A, A, A, A, A] } }; assert.equal(lapsed(h, { slug: "old", week: "2026-11-29", pick: 0 }), true); assert.equal(lapsed(h, { slug: "s", week: "2026-12-20", pick: 0 }), false); assert.equal(lapsed(h, { slug: "s", week: "2026-12-13", pick: 0 }), false); });
test("빈자리에서 찍는 영상은 빈자리 이야기로 시작하고, 수가 자료와 같다", () => {
  for (const t of usable(all)) { const g = gap(videos, t.slug), l = lead(videos, t), first = beats(t, "", "me", null, l)[0].say; assert.equal(l !== null, g.empty, t.label); if (l) { assert.ok(l.includes(`영상 ${g.films}편, 숏츠는 0편`)); assert.equal(first, l); assert.equal(script(t, "", null, l)[0].say, l); const d = direct(t, "", null, l), p = schedule(d, d.cues.map(readTime)); assert.ok(p.dur > 20 && p.dur < 45); } }
  const v: Videos = { titles: {}, unsure: ["b"], log: { "s|2026-12-13": [[], [], ["a"], ["b"], [], []], "s|2026-12-20": [[], [], ["a"], [], [], []] } }; assert.equal(gap(v, "s").empty, false); assert.equal(gap({ ...v, unsure: [] }, "s").empty, true);
});

test("방은 셋이고 주소마다 하나만 열린다. 메뉴가 지금 방을 가리킨다", () => {
  for (const room of ["studio", "gaps", "oracle"] as const) { const h = render(all, null, "/", videos, past, room), open = [...h.matchAll(/<div class="room[^"]*" id="(\w+)"( hidden)?>/g)].filter((m) => !m[2]).map((m) => m[1]); assert.deepEqual(open, [room]); assert.match(h, new RegExp(`data-room="${room}"[^>]*aria-current="page"`)); assert.equal(h.match(/<h1/g)!.length, 3); }
});
test("주제를 고르는 자리 바로 아래에 발견 한 문장과 그 질문의 링크, 측정 주가 있다", () => {
  for (const t of usable(all).slice(0, 6)) { const h = render(all, t.slug, "/", videos, past), pick = h.slice(h.indexOf('<div class="pick">'), h.indexOf('<div class="about">')); assert.ok(pick.includes(`<span id="spot">${spot(videos, t)}</span>`), t.label); assert.ok(pick.includes(`href="https://www.genrank.com/ko-kr/q/${t.slug}"`)); assert.match(pick, /\d+월 \d+일 주, GenRank\.com 질문 보기/); assert.ok(h.indexOf('class="screen"') < h.indexOf('class="pick"')); }
});
test("주제 전체 판의 줄마다 그 질문의 GenRank 링크가 있고, 판에 측정 주가 적혀 있다", () => {
  const h = render(all, null, "/", videos, past), menu = h.slice(h.indexOf('<ul class="menu">')); for (const t of usable(all)) assert.ok(menu.includes(`href="/t/${t.slug}/"`) && menu.includes(`href="https://www.genrank.com/ko-kr/q/${t.slug}"`), t.label);
  assert.match(h.slice(h.indexOf('id="sheet"')), /\d+월 \d+일 주에 잰 답/);
});
test("개인정보: 남는 것을 적고, 기록 지우기가 그 셋을 모두 지운다", () => {
  const h = render(all, null, "/", videos, past), m = readFileSync("src/main.ts", "utf8"); assert.match(h, /id="privacy"[\s\S]*어디로도 보내지 않고[\s\S]*id="wipe"/); assert.match(h, /id="privacy-open"/);
  for (const k of ["vows", "tracks", "done"]) { assert.ok(m.includes(`localStorage.setItem("${k}"`), k); assert.ok(new RegExp(`for \\(const k of \\[[^\\]]*"${k}"[^\\]]*\\]\\) localStorage.removeItem`).test(m), k); }
  assert.ok(readFileSync("src/duet.ts", "utf8").includes('getElementById("privacy")'));
});
test("촬영: 조금 이른 탭을 버리지 않고, 카메라가 막히면 영상만 받는 길이 있다", () => { const d = readFileSync("src/duet.ts", "utf8"); assert.match(d, /if \(left > 0\) \{[^\n]*\n\s*early = true/); assert.match(d, /early && u >= S\.hold\(at\)\) advance\(\)/); assert.match(d, /카메라 없이 영상만 받기/); assert.match(d, /prefers-reduced-motion/); });

test("새 주가 쌓여도 늘 최근 여섯 주만 세고, 말하는 주 수가 자료와 같다", () => {
  const last = tally(videos).to, next = new Date(Date.parse(last) + 7 * 86_400_000).toISOString().slice(0, 10), more: Videos = { ...videos, log: { ...videos.log, ...Object.fromEntries(Object.entries(videos.log).filter(([k]) => k.endsWith(last)).map(([k, r]) => [k.replace(last, next), r])) } };
  const w = tally(recent(more)); assert.equal(tally(more).weeks, tally(videos).weeks + 1); assert.equal(w.weeks, 6); assert.equal(w.to, next); assert.equal(span(recent(more)), "여섯 주"); assert.equal(span({ titles: {}, log: { "a|2026-12-20": [[], [], [], [], [], []] } }), "한 주");
  for (const f of ["src/view.ts", "src/videos.ts", "src/main.ts"]) assert.ok(!/여섯 주[의,] |`여섯 주 동안/.test(readFileSync(f, "utf8").replace(/\/\*\*[^*]*\*\/|\/\/.*/g, "")), f);
});
test("찍은 영상은 한 번 더 물어본 뒤에만 버린다. 이어지는 편은 번호가 되돌아가지 않는다", () => { const d = readFileSync("src/duet.ts", "utf8"), m = readFileSync("src/main.ts", "utf8"); assert.match(d, /box\.oncancel = \(e\) => \{ e\.preventDefault\(\); end\(\); \}/); assert.match(d, /저장 없이 닫을까요\?/); assert.match(m, /ep: nextEp\(\)/); assert.match(m, /"tracks", "done", "tried"/); });
test("손 들기: 턱 위로 잠깐 들고 있어야 든 것이고, 한두 번 놓치거나 가슴께로 내려와도 내린 것으로 보지 않는다", () => {
  const r = new Raise(), h = (y: number, tilt = 0) => ({ x: 800, y, tilt });
  assert.equal(r.see(h(700), 0), null); assert.equal(r.see(h(700), 100), null); assert.equal(r.see(h(700), 240), "up"); assert.ok(r.up); assert.equal(r.at!.y, 700);
  assert.equal(r.see(null, 300), null); assert.equal(r.see(h(UP + 70), 400), null); assert.ok(r.up, "든 뒤에는 조금 내려와도 그대로다");
  assert.equal(r.see(h(DOWN + 90), 500), null); assert.equal(r.see(h(DOWN + 90), 830), "down"); assert.equal(r.see(h(UP + 70), 900), null); assert.equal(r.see(h(UP + 70), 1400), null, "말하면서 하는 손짓 높이로는 들리지 않는다");
  assert.equal(r.see(h(600, 88), 1500), null); assert.equal(r.see(h(600, 88), 2000), null, "옆으로 누운 손은 세지 않는다");
  const q = new Raise(); q.see(h(700), 0); assert.equal(q.see(null, 150), null); assert.equal(q.see(h(700), 200), null); assert.equal(q.see(h(700), 360), null, "놓친 때부터 220ms가 다시 차야 한다"); assert.equal(q.see(h(700), 380), "up");
});
test("손바닥 자리: 손목과 손가락 뿌리 다섯 점의 가운데이고, 곧게 세운 손은 기울기가 0이다", () => {
  const pts = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 })); Object.assign(pts, { 0: { x: 0.8, y: 0.5 }, 5: { x: 0.76, y: 0.42 }, 9: { x: 0.8, y: 0.4 }, 13: { x: 0.84, y: 0.42 }, 17: { x: 0.88, y: 0.45 } });
  const p = palm(pts)!; assert.ok(Math.abs(p.x - 0.816 * 1080) < 1 && Math.abs(p.y - 0.438 * 1080) < 1); assert.ok(Math.abs(p.tilt) < 0.01); assert.equal(palm(pts.slice(0, 5)), null);
  pts[9] = { x: 0.9, y: 0.5 }; assert.ok(Math.abs(palm(pts)!.tilt - 90) < 0.01); assert.ok(DOWN < 1080, "내린 것으로 보는 높이가 보는 칸 안에 있다");
});
test("남은 날은 달력 날짜로 센다. 빈자리 칸의 뜻은 목록 위에 적고, 쉬는 주제는 까닭을 말한다", () => {
  assert.equal(daysTo(new Date(2027, 0, 4, 20), new Date(2026, 11, 28, 14, 30)), 7, "월요일 낮에 다음 월요일 저녁은 7일 뒤"); assert.equal(daysTo(new Date(2027, 0, 4, 20), new Date(2027, 0, 3, 23, 50)), 1); assert.equal(daysTo(new Date(2027, 0, 4, 20), new Date(2027, 0, 4, 9)), 0);
  assert.equal(inDays(7), "7일 뒤"); assert.equal(inDays(1), "내일"); assert.equal(inDays(0), "곧"); assert.doesNotMatch(readFileSync("src/main.ts", "utf8"), /Math\.ceil\(\(at\.getTime\(\)/);
  const html = empties(videos, usable(all), "/"); if (html.includes('<ol class="gaps">')) { assert.ok(html.indexOf('class="small key"') > 0 && html.indexOf('class="small key"') < html.indexOf('<ol class="gaps">'), "칸 색의 뜻이 첫 줄보다 먼저 나온다"); assert.match(html, /<span class="nw"><a href="https:\/\/www\.genrank\.com\/ko-kr\/q\//); }
  assert.match(notice.rest("2026-12-27", 3, true), /12월 27일 주에는 AI 여섯 중 3명만/); assert.match(notice.rest("2026-12-27", 6, false), /긴 상품 제목/); assert.match(readFileSync("scripts/pages.ts", "utf8"), /notice\.rest\(t\.week, f\.named, f\.named < 5\)/);
  const f = finding(all, past), big = f.match(/1등을 댄 ([\d,]+)번/)![1]; assert.ok(Number(big.replace(/,/g, "")) < 1000 || big.includes(","), "천이 넘는 수에는 쉼표");
});
// 손 마디 21개를 손 모양대로 놓는다. 손목은 0, 엄지는 1~4, 나머지 손가락은 뿌리·가운데 마디·끝 마디·끝 차례다
const fistWith = (thumbTip: { x: number; y: number } | null) => {
  const p = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 })); p[0] = { x: 0.62, y: 0.5 }; // 손목이 오른쪽, 주먹이 왼쪽으로 누운 손
  [5, 9, 13, 17].forEach((m, i) => { const y = 0.42 + i * 0.04; p[m] = { x: 0.48, y }; p[m + 1] = { x: 0.42, y }; p[m + 2] = { x: 0.45, y: y + 0.005 }; p[m + 3] = { x: 0.5, y: y + 0.005 }; }); // 네 손가락을 접었다
  p[1] = { x: 0.58, y: 0.45 }; p[2] = { x: 0.54, y: 0.42 }; p[3] = thumbTip ? { x: (0.54 + thumbTip.x) / 2, y: (0.42 + thumbTip.y) / 2 } : { x: 0.5, y: 0.43 }; p[4] = thumbTip ?? { x: 0.47, y: 0.45 };
  return p;
};
test("엄지 판정: 네 손가락을 접고 엄지만 위나 아래로 내밀어야 하고, 편 손과 그냥 쥔 주먹은 아니다", () => {
  assert.equal(thumb(fistWith({ x: 0.53, y: 0.3 })), "up"); assert.equal(thumb(fistWith({ x: 0.53, y: 0.68 })), "down"); assert.equal(thumb(fistWith(null)), null, "엄지를 감싼 주먹");
  assert.equal(thumb(fistWith({ x: 0.53, y: 0.4 })), null, "엄지가 손가락 마디보다 충분히 위로 나오지 않았다");
  const open = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 })); open[0] = { x: 0.5, y: 0.7 }; [5, 9, 13, 17].forEach((m, i) => { const x = 0.44 + i * 0.04; open[m] = { x, y: 0.55 }; open[m + 1] = { x, y: 0.47 }; open[m + 2] = { x, y: 0.42 }; open[m + 3] = { x, y: 0.38 }; }); open[2] = { x: 0.4, y: 0.6 }; open[4] = { x: 0.33, y: 0.5 };
  assert.equal(thumb(open), null, "편 손"); assert.equal(thumb(open.slice(0, 10)), null); assert.equal(palm(fistWith({ x: 0.53, y: 0.3 }))!.thumb, "up"); assert.equal(palm(fistWith(null))!.thumb, null);
});
test("엄지 판정: 0.35초 이어져야 굳고, 굳은 뒤에는 손을 내려야 다시 든 것으로 친다. 판정은 결과를 말하는 줄에서만 받는다", () => {
  const v = new Verdict(), h = (thumb: "up" | "down" | null, y = 600) => ({ x: 800, y, tilt: 80, thumb });
  assert.equal(v.see(h("up"), 0), null); assert.equal(v.see(h("up"), 200), null); assert.ok(!v.free(h("up")), "엄지를 내민 손은 손 들기가 아니다"); assert.equal(v.see(h("up"), 360), "up"); assert.equal(v.said, "up"); assert.equal(v.see(h("up"), 800), null, "같은 판정을 거듭 내지 않는다");
  assert.equal(v.see(h(null), 900), null); assert.ok(!v.free(h(null)), "엄지를 편 손으로 바꿔도 아직 내리지 않았다"); assert.equal(v.see(null, 1000), null); assert.ok(!v.free(null)); v.see(null, 1250); assert.ok(v.free(h(null)), "0.3초 내려 두면 풀린다");
  assert.equal(v.see(h("down"), 1300), null); assert.equal(v.see(h(null), 1400), null); assert.equal(v.see(h("down"), 1500), null); assert.equal(v.see(h("down"), 1700), null, "끊기면 처음부터 다시 센다"); assert.equal(v.see(h("down"), 1860), "down", "판정을 바꿀 수 있다");
  const t = usable(all)[0], s = first(t, "", "me", null), c = s.list.findIndex((b) => b.kind === "count"); s.list.forEach((_, i) => assert.equal(s.judge(i), i === c));
  for (const w of [STAMP.up, STAMP.down]) for (const ch of w) assert.ok(s.text.includes(ch), "도장 글자의 글꼴을 미리 받는다");
  const v0 = { slug: t.slug, week: t.before, pick: 0 }, two = second(t.label, v0, judge(past, v0)!, { all: 1, hit: 1 }, null); two.list.forEach((_, i) => assert.equal(two.judge(i), false));
  const d = readFileSync("src/duet.ts", "utf8"); assert.match(d, /raise\.see\(asking && !verdict\.free\(h\) \? null : h, now\)/); assert.match(d, /yes\.onclick = \(\) => judge\("up"\); no\.onclick = \(\) => judge\("down"\)/, "엄지 대신 단추로도 판정한다");
});
test("손에 쥐는 팻말: 줄마다 짧은 말이 있고, 예언과 내 1등은 그 말이 그대로 들어간다", () => {
  for (const t of usable(all)) { const s = first(t, "", "me", null, lead(videos, t)); s.list.forEach((b, i) => { const w = s.prop(i); assert.ok(w.length > 1 && w.length <= 24, `${t.label} ${b.kind} ${w}`); }); }
  const t = usable(all)[0], s = first(t, "우리 동네", "me", 2), at = (k: string) => s.prop(s.list.findIndex((b) => b.kind === k));
  assert.equal(at("mine"), "우리 동네"); assert.equal(at("vow"), "Gemini 바꾼다"); assert.equal(at("ask"), t.label); assert.equal(at("reveal"), "팻말 들어!"); assert.equal(first(t, "", "me", -1).prop(first(t, "", "me", -1).list.findIndex((b) => b.kind === "vow")), "안 바꾼다");
  const v = { slug: t.slug, week: t.before, pick: 0 }, j = judge(past, v)!, two = second(t.label, v, j, { all: 3, hit: 2 }, null); two.list.forEach((_, i) => assert.ok(two.prop(i).length > 1)); assert.equal(two.prop(two.list.findIndex((b) => b.kind === "verdict")), j.hit === null ? "무효" : j.hit ? "적중!" : "빗나감");
  const d = readFileSync("src/duet.ts", "utf8"); assert.match(d, /did === "up" && !frame\.classList\.contains\("counting"\)/); assert.match(d, /saveData/); assert.match(d, /손으로 넘기기 켜기/);
});
test("첫 화면: 다음 결과가 나오는 날과 내기가 첫 HTML에 있고, 얼굴마다 누가 누구인지 읽힌다", () => {
  const html = render(all, null, "/", videos, past); assert.match(html, /id="wager"><b class="sign">\d+월 \d+일 월요일<\/b><span id="wager-note" role="status">새 답이 와요\.<\/span> <a href="#vow" id="to-bet">누가 바꿀지 걸기<\/a>/);
  // 첫 화면은 하나씩만: 쓰는 순서 세 걸음, 골라 둔 주제 하나, 찍기 단추, 약속 한 줄. 고르는 판은 아래 한 곳뿐이고 수첩은 그 뒤다
  const studio = html.slice(html.indexOf('id="studio"'), html.indexOf('id="gaps"')), at = (s: string) => studio.indexOf(s); assert.equal(studio.match(/class="bets"/g)!.length, 1); assert.ok(!studio.includes('id="faces"') && !studio.includes('class="chips"'));
  assert.match(studio, /<ol class="how" aria-label="쓰는 순서"><li>찍기 누르기<\/li><li>빈손 들기<\/li><li>올리기<\/li><\/ol>/); assert.match(studio, /<span>오늘 찍을 주제<\/span><button type="button" id="more" aria-haspopup="dialog"><b id="topic-name">[^<]+<\/b><em>바꾸기<\/em><span id="tape"><i class="reel"[^>]*>(<b( class="on")?><\/b>)+<\/i><\/span><\/button>/);
  const order = ['class="how"', 'class="screen"', 'id="topics"', 'id="shoot"', 'id="wager"', 'id="vow"', 'id="book"', 'id="mine"'].map(at); assert.deepEqual(order, [...order].sort((a, b) => a - b)); assert.ok(order[0] > 0);
  assert.equal(html.match(/data-slug="[^"]+" aria-current="true"/g)!.length, 1, "주제 판에 지금 주제 하나만 표시");
  assert.ok(html.indexOf('id="wager"') < html.indexOf('id="vow"')); assert.match(html, /<h1>빈손을 들면 팻말이 쥐어져요<br>AI 여섯과 숏츠 찍기<\/h1>/);
  const m = readFileSync("src/main.ts", "utf8"); assert.match(m, /classList\.add\("back"\)/); assert.match(m, /지금까지 \$\{s\.all\}번 중 \$\{s\.hit\}번 맞힘/);
});
test("자료 옆 링크: 질문, 카테고리, 그리고 AI가 부른 이름마다 그 이름의 GenRank 페이지", () => {
  for (const t of usable(all)) {
    assert.match(t.cat ?? "", /^[a-z0-9-]+$/, t.label); const f = facts(t), names = new Set([...f.now.flatMap((_, i) => sign(f, i)), ...f.was.flat()]);
    for (const n of names) assert.ok(t.pages?.[n], `${t.label} ${n}`);
    const html = answers(t), links = [...html.matchAll(/href="https:\/\/www\.genrank\.com\/ko-kr\/e\/([^"]+)"/g)].map((m) => decodeURIComponent(m[1]));
    assert.ok(links.length >= f.now.filter((_, i) => sign(f, i).length).length, t.label); for (const s of links) assert.ok(Object.values(t.pages!).includes(s), s);
    assert.ok(html.includes(`href="https://www.genrank.com/ko-kr/q/${t.slug}"`) && html.includes(`href="https://www.genrank.com/ko-kr/c/${t.cat}"`));
  }
  const first = render(all, null, "/", videos, past), find = first.slice(first.indexOf('<p class="find">'), first.indexOf('<p id="part"'));
  assert.match(find, /\/ko-kr\/q\/[^"]+"[\s\S]*\/ko-kr\/c\/[^"]+"/); assert.match(first, /<details class="proof" id="answers" open>/);
  for (const [, li] of first.match(/<ol class="gaps">([\s\S]*?)<\/ol>/)![1].matchAll(/<li>([\s\S]*?)<\/li>/g)) assert.match(li, /\/ko-kr\/q\/[\s\S]*\/ko-kr\/c\//);
  assert.match(readFileSync("scripts/fetch.ts", "utf8"), /cat: now\.question!\.categories\?\.\[0\], pages: \{ \.\.\.had\[slug\], \.\.\.pages\(slug, now, was\) \}/);
});
test("주소마다 제목, 설명, 공유 그림이 다르고, 빌드와 화면 이동이 같은 것을 쓴다", () => {
  const list = usable(all), metas = [metaFor(list, videos, past, "studio", null), metaFor(list, videos, past, "gaps", null), metaFor(list, videos, past, "oracle", null), ...list.map((t) => metaFor(list, videos, past, "studio", t.slug))];
  for (const k of ["path", "title", "about", "image"] as const) assert.equal(new Set(metas.map((m) => m[k])).size, metas.length, k);
  const t = list[0], m = metaFor(list, videos, past, "studio", t.slug), head = headOf(m, "https://example.test/x/");
  assert.equal(m.path, `t/${t.slug}/`); assert.ok(m.title.startsWith(t.label)); assert.match(m.about, /출처: GenRank\.com$/);
  assert.ok(head.includes(`<meta property="og:image" content="https://example.test/x/og/${t.slug}.png" />`) && head.includes(`<link rel="canonical" href="https://example.test/x/t/${t.slug}/" />`));
  assert.match(readFileSync("scripts/pages.ts", "utf8"), /headOf\(m, SITE\)/); assert.match(readFileSync("src/main.ts", "utf8"), /applyMeta\(metaFor\(list, videos, past, room,/);
});
test("내 수첩: 첫 HTML에 있고, 찍거나 건 주제마다 그 뒤로 답을 바꾼 AI를 센다", () => {
  const html = render(all, null, "/", videos, past); assert.match(html, /<section class="book" id="book"[^>]*><h2 id="book-h">내 수첩<\/h2><p id="book-note" role="status">[^<]*1등이 바뀌었는지[^<]*<\/p><ul id="book-list"><\/ul>/);
  assert.equal(html.match(/id="mine"/g)!.length, 1, "내 1등 입력 칸과 이름이 겹치지 않는다");
  const m = readFileSync("src/main.ts", "utf8"); assert.match(m, /function remember\(t: Topic\)/); assert.match(m, /moved\(weeks\[m\.week\]\[i\], weeks\[newest\]\[i\]\)/); assert.match(m, /\(f\) => \{ remember\(t\); return give\(f\); \}/); assert.match(m, /"tracks", "done", "tried"/);
});
test("찾은 것: 같은 영상을 다시 근거로 든 번수와 1등이 달라진 번수를 따로 세어도 같다", () => {
  assert.equal(differs(["DJI Neo"], ["DJI Neo 2"]), false); assert.equal(differs(["GoPro Hero 13 Black"], ["고프로 히어로 시리즈"]), false); assert.equal(differs(["DJI Mini 4K"], ["DJI Neo"]), true); assert.equal(differs([], ["DJI Neo"]), null);
  const f = sameFilm(videos, past), weeks = [...new Set(Object.keys(videos.log).map((k) => k.split("|")[1]))].sort(); let seen = 0, turned = 0;
  for (const key of Object.keys(videos.log)) { const [slug, w] = key.split("|"), last = weeks[weeks.indexOf(w) - 1]; if (!last) continue; for (let i = 0; i < 6; i++) { const a = new Set((videos.log[`${slug}|${last}`]?.[i] ?? []).map((x) => x.replace("s:", ""))); if (!(videos.log[key][i] ?? []).some((x) => a.has(x.replace("s:", "")))) continue; const d = differs(past[slug]?.[last]?.[i] ?? [], past[slug]?.[w]?.[i] ?? []); if (d === null) continue; seen++; if (d) turned++; } }
  assert.deepEqual([f.seen, f.moved], [seen, turned]); assert.ok(f.moved > 0 && f.moved < f.seen);
  const b = f.best!; b.weeks.forEach((w, i) => { assert.ok(videos.log[`${b.slug}|${w}`][b.ai]!.some((x) => x.endsWith(b.id)), "대표 사례의 모든 주가 그 영상을 근거로 들었다"); assert.deepEqual(b.names[i], past[b.slug][w][b.ai]); });
  assert.equal(b.weeks.slice(1).filter((_, i) => differs(b.names[i], b.names[i + 1])).length, b.moved);
  const html = sameEyes(all, videos, past, "/"); assert.ok(html.includes(`${f.seen}번 가운데 <b>${f.moved}번</b>`) && html.includes(`/ko-kr/q/${b.slug}"`) && html.includes(`youtu.be/${b.id}"`));
  for (const [, li] of html.matchAll(/<li>([\s\S]*?)<\/li>/g)) assert.match(li, /\d+월 \d+일 주[\s\S]*(genrank\.com\/ko-kr\/e\/|1등을 대지 않음)/, "주마다 그 이름의 페이지 링크");
  assert.equal(sameEyes(all, { log: {}, titles: {} }, past, "/"), "", "자료가 없으면 칸을 만들지 않는다");
});
test("누른 뒤에 그리는 자료에도 GenRank 질문 링크와 측정 주가 붙는다", () => {
  const m = readFileSync("src/main.ts", "utf8"), d = readFileSync("src/duet.ts", "utf8");
  for (const [what, re] of [["연습 결과", /list, cite\(topic\.slug, topic\.week\)/], ["연습 결과의 이름", /const called = \(names: string\[\]\) => named\(topic,/], ["예언 기록", /cite\(v\.slug, j \? j\.next : v\.week\)/], ["수첩", /cite\(slug, newest && newest > m\.week \? newest : m\.week\)/], ["지켜보기", /cite\(h\.slug, h\.week\)/], ["촬영 결과", /\(\) => cite\(t\.slug, t\.week\)/], ["대본 첫 줄", /\$\("hook-from"\)\.innerHTML = askAt\(t\)/]] as const) assert.match(m, re, what);
  assert.match(d, /"영상에 쓴 답: ", cite\(\)/); const t = usable(all)[0]; assert.match(at(t), new RegExp(`/ko-kr/q/${t.slug}">\\d+월 \\d+일 주 질문 보기</a>$`));
});
test("말투: 화면에 뜨는 글은 해요체로 통일한다. 영상 대본과 올릴 글만 합니다체", () => {
  // 토스의 보이스톤 메이커가 하는 일을 따랐다: 딱딱한 어미를 해요체로, 수동을 능동으로, 뜻 없는 말을 뺀다
  const bare = (f: string) => readFileSync(f, "utf8").split("\n").filter((l) => !/^\s*(\/\/|\/\*\*|\*)/.test(l)).map((l) => l.replace(/\/\*\*.*?\*\//g, "").replace(/(?<!:)\/\/.*$/, "")).join("\n"), stiff = /[가-힣]+니다/g;
  for (const f of ["src/notice.ts", "src/view.ts", "src/duet.ts", "src/film.ts"]) assert.deepEqual(bare(f).match(stiff) ?? [], [], f);
  assert.deepEqual(bare("src/main.ts").split("\n").filter((l) => !/^function sequelPost/.test(l)).join("\n").match(stiff) ?? [], [], "main.ts"); // sequelPost는 유튜브에 올릴 글
  for (const [, cue] of bare("src/beats.ts").matchAll(/do: (?:me \? )?"([^"]+)"(?: : "([^"]+)")?/g)) assert.doesNotMatch(cue, stiff, cue); // do는 찍는 사람에게 보이는 안내, say는 소리 내어 읽는 대본
  for (const s of Object.values(notice)) assert.doesNotMatch(typeof s === "function" ? (s as (...a: never[]) => string)("2026-12-20" as never, 2 as never) : s, /되었|하였|완료|불가|실패하였/, "수동과 한자어 어미");
});
