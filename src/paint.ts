// 무대가 돌려준 SVG 글자를 캔버스에 그린다. 화면에 붙이지 않으므로 빠르고, 웹 글꼴이 그대로 적용된다.
// 무대가 쓰는 만큼만 안다: 네모, 원, 타원, 선, 글자, 묶음, 바탕 무늬 하나, 조명 하나.
type Look = { fill: string; stroke: string; width: number; cap: CanvasLineCap; join: CanvasLineJoin; dash: number[] };
const box = document.createElement("template"), paths = new Map<string, Path2D>();
const num = (e: Element, k: string, or = 0) => { const v = e.getAttribute(k); return v === null ? or : parseFloat(v); };

function move(g: CanvasRenderingContext2D, how: string) {
  for (const [, op, args] of how.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a = 0, b, c] = args.trim().split(/[\s,]+/).map(Number);
    if (op === "translate") g.translate(a, b ?? 0);
    else if (op === "scale") g.scale(a, b ?? a);
    else if (op === "rotate") { if (b !== undefined) { g.translate(b, c); g.rotate((a * Math.PI) / 180); g.translate(-b, -c); } else g.rotate((a * Math.PI) / 180); }
  }
}
let tile: { key: string; canvas: HTMLCanvasElement } | null = null;
function pattern(g: CanvasRenderingContext2D, defs: Element): CanvasPattern | null {
  const p = defs.querySelector("pattern"); if (!p) return null;
  const size = num(p, "width"), key = p.innerHTML;
  if (tile?.key !== key) { const c = document.createElement("canvas"); c.width = c.height = size; walk(c.getContext("2d")!, p, BASE); tile = { key, canvas: c }; }
  const made = g.createPattern(tile.canvas, "repeat"), at = p.getAttribute("patternTransform")?.match(/translate\(([-\d.]+)[ ,]([-\d.]+)\)/);
  if (at) made?.setTransform(new DOMMatrix([1, 0, 0, 1, +at[1], +at[2]]));
  return made;
}
const BASE: Look = { fill: "#000", stroke: "none", width: 1, cap: "butt", join: "miter", dash: [] };

function walk(g: CanvasRenderingContext2D, parent: Element, from: Look, back: CanvasPattern | null = null) {
  for (const e of parent.children) {
    const tag = e.tagName; if (tag === "defs") { back = pattern(g, e); continue; }
    if (tag === "mask") continue;
    const a = (k: string) => e.getAttribute(k), look: Look = { fill: a("fill") ?? from.fill, stroke: a("stroke") ?? from.stroke, width: num(e, "stroke-width", from.width), cap: (a("stroke-linecap") as CanvasLineCap) ?? from.cap, join: (a("stroke-linejoin") as CanvasLineJoin) ?? from.join, dash: a("stroke-dasharray")?.split(/[\s,]+/).map(Number) ?? from.dash };
    const op = num(e, "opacity", 1); if (op <= 0) continue;
    const how = a("transform"), mask = a("mask"), deep = !!how || op < 1;
    if (deep) g.save(); if (op < 1) g.globalAlpha *= op; if (how) move(g, how);
    if (tag === "g") walk(g, e, look, back);
    else if (mask) { // 한 명만 비추는 조명
      const c = parent.querySelector(`#${mask.slice(5, -1)} circle`)!, x = num(c, "cx"), y = num(c, "cy"), r = num(c, "r"), l = g.createRadialGradient(x, y, 0, x, y, r);
      l.addColorStop(0, `${look.fill}00`); l.addColorStop(0.72, `${look.fill}00`); l.addColorStop(1, look.fill); g.fillStyle = l; g.fillRect(0, 0, num(e, "width"), num(e, "height"));
    } else if (tag === "text") {
      g.font = `${a("font-weight")} ${a("font-size")}px ${a("font-family")}, sans-serif`; g.textAlign = ({ start: "left", end: "right" } as Record<string, CanvasTextAlign>)[a("text-anchor") ?? ""] ?? "center"; g.textBaseline = "middle";
      const x = num(e, "x"), y = num(e, "y") + num(e, "font-size") * 0.045, s = e.textContent!; // 캔버스의 가운데 기준이 SVG보다 살짝 높다
      if (look.stroke !== "none") { g.lineJoin = "round"; g.setLineDash([]); g.lineWidth = look.width; g.strokeStyle = look.stroke; g.strokeText(s, x, y); }
      g.fillStyle = look.fill; g.fillText(s, x, y);
    } else {
      let p: Path2D;
      if (tag === "path") { const d = a("d")!; p = paths.get(d) ?? new Path2D(d); if (/^M[^A-Z]*[CQ].*Z/i.test(d) && d.length > 60 && paths.size < 400) paths.set(d, p); }
      else { p = new Path2D(); if (tag === "rect") p.roundRect(num(e, "x"), num(e, "y"), num(e, "width"), num(e, "height"), num(e, "rx")); else if (tag === "circle") p.arc(num(e, "cx"), num(e, "cy"), Math.max(0, num(e, "r")), 0, 7); else p.ellipse(num(e, "cx"), num(e, "cy"), Math.max(0, num(e, "rx")), Math.max(0, num(e, "ry")), 0, 0, 7); }
      if (look.fill !== "none") { g.fillStyle = look.fill.startsWith("url(") ? back ?? "transparent" : look.fill; g.fill(p); }
      if (look.stroke !== "none") { g.strokeStyle = look.stroke; g.lineWidth = look.width; g.lineCap = look.cap; g.lineJoin = look.join; g.setLineDash(look.dash); g.stroke(p); }
    }
    if (deep) g.restore();
  }
}
/** 1080×1920 그림을 캔버스 크기에 맞춰 그린다 */
export function paint(g: CanvasRenderingContext2D, svg: string) {
  box.innerHTML = `<svg>${svg}</svg>`;
  g.setTransform(g.canvas.width / 1080, 0, 0, g.canvas.height / 1920, 0, 0); g.globalAlpha = 1;
  walk(g, box.content.firstElementChild!, BASE);
}
