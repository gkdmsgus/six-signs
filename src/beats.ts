// 카메라 앞에서 말할 대본. 한 번 누를 때마다 한 줄씩 넘어간다. 화면과 네트워크를 모른다.
import type { Judged, Vow } from "./oracle.ts";
import { AIS, clean, day, facts, josa, script, vow, type Line, type Topic } from "./story.ts";

/** 앞 카메라, 뒤 카메라, 카메라 없이 */
export type Side = "me" | "place" | "film";
export type Beat = { kind: Line["kind"] | "mine" | "vow" | "recall" | "before" | "after" | "verdict" | "others"; say: string; do: string };
/** 엄지 판정. 결과를 말하는 줄에서 엄지를 올리거나 내리면 이 글이 도장으로 찍히고 여섯이 반응한다. u0은 그 줄이 시작된 뒤 판정한 때(초) */
export type Vote = { way: "up" | "down"; u0: number };
export const STAMP = { up: "인정!", down: "난 반대" } as const;
const N = ["", "한", "두", "세", "네", "다섯", "여섯"];
const plain = (s: string) => clean(s).replace(/\s/g, "").toLowerCase();
/** 나와 같은 1등을 부른 AI */
export function same(t: Topic, mine: string): boolean[] {
  const m = plain(mine); return facts(t).now.map((x) => !!m && x.names.some((n) => { const p = plain(n); return p === m || (m.length > 1 && p.length > 1 && (p.includes(m) || m.includes(p))); }));
}
export function beats(t: Topic, mine: string, side: Side, pick: number | null = null, lead: string | null = null): Beat[] {
  const by = (k: Line["kind"]) => script(t).find((l) => l.kind === k)!.say, n = same(t, mine).filter(Boolean).length;
  const me = side === "me";
  return [
    { kind: "hook", say: lead ?? by("hook"), do: me ? "카메라를 보고 말하세요. 여섯이 나를 올려다봐요" : "가게나 물건을 비추고 말하세요" },
    { kind: "ask", say: by("ask"), do: "질문을 그대로 읽으세요" },
    { kind: "reveal", say: "", do: me ? "여섯이 차례로 팻말을 들어요. 손을 든 채로 표정을 지어 주세요" : "여섯이 차례로 팻말을 들어요. 천천히 다가가 보세요" },
    { kind: "count", say: by("count"), do: "결과를 말하고, 엄지를 올리거나 내려 보세요" },
    { kind: "twist", say: by("twist"), do: "답이 바뀐 AI가 지난주 팻말을 보여 줘요" },
    ...(mine ? [{ kind: "mine" as const, say: n ? `저랑 같은 AI는 ${N[n]} 명입니다.` : "저랑 같은 답은 하나도 없네요.", do: "내 1등을 말하고 이유를 한마디 붙이세요" }] : []),
    ...(pick !== null ? [{ kind: "vow" as const, say: vow(pick), do: "예언을 말하세요. 다음 주에 맞았는지 알려 드려요" }] : []),
    { kind: "end", say: pick !== null ? "여러분은 누가 바꿀 것 같아요?" : "여러분의 1등은 뭔가요?", do: "마지막 한마디. 다 말했으면 한 번 더 들거나 누르세요" },
  ];
}
/** 2편 대본: 지난 예언을 꺼내고, 새 답을 열어 보고, 맞았는지 말한다 */
export function sequel(label: string, v: Vow, j: Judged, score: { all: number; hit: number }, next: number | null = null, trial = false): Beat[] {
  const one = v.pick >= 0, ai = one ? AIS[v.pick][1] : "", names = (x: string[]) => x.slice(0, 2).join(", "), n = j.moved.filter(Boolean).length;
  return [
    { kind: "recall", say: `${trial ? "지난주 답으로 연습합니다." : "지난 예언,"} ${label}에서 ${one ? `${josa(ai, "이가")} 답을 바꾼다고` : "아무도 답을 안 바꾼다고"} ${trial ? "골랐습니다." : "했습니다."}`, do: "지난 영상 이야기를 꺼내세요" },
    { kind: "before", say: one ? (j.was[v.pick].length ? `${day(j.week)} 주에는 ${names(j.was[v.pick])}.` : `${day(j.week)} 주에는 1등을 대지 않았습니다.`) : `${day(j.week)} 주에 여섯이 든 팻말입니다.`, do: "지난 팻말을 읽으세요" },
    { kind: "after", say: one ? (j.now[v.pick].length ? `${day(j.next)} 주에는 ${names(j.now[v.pick])}!` : `${day(j.next)} 주에는 1등을 대지 않았습니다.`) : `그리고 ${day(j.next)} 주의 팻말입니다.`, do: "뜸을 들이세요. 팻말이 뒤집혀요" },
    { kind: "verdict", say: j.hit === null ? "1등을 대지 않아서 이번 예언은 무효입니다." : j.hit ? (trial ? "맞혔습니다!" : "제 예언이 맞았습니다!") : one ? "빗나갔습니다. 답이 그대로네요." : "빗나갔습니다. 답이 바뀌었네요.", do: j.hit ? "마음껏 자랑하세요" : "표정으로 말하세요" },
    { kind: "others", say: n ? `답을 완전히 바꾼 AI는 ${n === 1 ? "딱 " : "모두 "}${N[n]} 명입니다.` : "답을 완전히 바꾼 AI는 없습니다.", do: "여섯의 새 팻말을 하나씩 짚어 주세요" },
    ...(score.all > 1 ? [{ kind: "mine" as const, say: `지금까지 ${score.all}번 중 ${score.hit}번 맞혔습니다.`, do: "내 기록을 말하세요" }] : []),
    ...(next !== null ? [{ kind: "vow" as const, say: vow(next), do: "다음 예언을 거세요. 다음 편이 돼요" }] : []),
    { kind: "end", say: next !== null ? "맞는지 다음 주에 확인할게요." : "다음 주에는 누가 바꿀까요?", do: "마지막 한마디. 다 말했으면 한 번 더 들거나 누르세요" },
  ];
}
/** 차례로 드는 장면에서 k번째 팻말이 나오는 때(초) */
export const POP = (k: number) => 0.35 + k * 0.86;
