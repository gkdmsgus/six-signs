// 카메라 앞에서 말할 대본. 한 번 누를 때마다 한 줄씩 넘어간다. 화면과 네트워크를 모른다.
import { clean, facts, script, type Line, type Topic } from "./story.ts";

export type Side = "me" | "place";
export type Beat = { kind: Line["kind"] | "mine"; say: string; do: string };
const plain = (s: string) => clean(s).replace(/\s/g, "").toLowerCase();
/** 나와 같은 1등을 부른 AI */
export function same(t: Topic, mine: string): boolean[] {
  const m = plain(mine); return facts(t).now.map((x) => !!m && x.names.some((n) => { const p = plain(n); return p === m || (m.length > 1 && p.length > 1 && (p.includes(m) || m.includes(p))); }));
}
export function beats(t: Topic, mine: string, side: Side): Beat[] {
  const by = (k: Line["kind"]) => script(t).find((l) => l.kind === k)!.say, n = same(t, mine).filter(Boolean).length, N = ["", "한", "두", "세", "네", "다섯", "여섯"];
  const me = side === "me";
  return [
    { kind: "hook", say: by("hook"), do: me ? "카메라를 보고 말하세요. 여섯이 나를 올려다봅니다" : "가게나 물건을 비추고 말하세요" },
    { kind: "ask", say: by("ask"), do: "질문을 그대로 읽으세요" },
    { kind: "reveal", say: "", do: me ? "여섯이 차례로 팻말을 듭니다. 표정으로 받아 주세요" : "여섯이 차례로 팻말을 듭니다. 천천히 다가가 보세요" },
    { kind: "count", say: by("count"), do: "결과를 말하세요" },
    { kind: "twist", say: by("twist"), do: "답이 바뀐 AI가 지난주 팻말을 보여 줍니다" },
    ...(mine ? [{ kind: "mine" as const, say: n ? `저랑 같은 AI는 ${N[n]} 명입니다.` : "저랑 같은 답은 하나도 없네요.", do: "내 1등을 말하고 이유를 한마디 붙이세요" }] : []),
    { kind: "end", say: "여러분의 1등은 뭔가요?", do: "마지막 한마디. 다 말했으면 한 번 더 누르세요" },
  ];
}
/** 차례로 드는 장면에서 k번째 팻말이 나오는 때(초) */
export const POP = (k: number) => 0.35 + k * 1.05;
