// 무대. init(plan) 한 번, 그다음 frame(t)를 부르면 t초의 그림을 SVG 글자로 돌려준다. 같은 t는 언제나 같은 그림이다(시계와 난수를 쓰지 않는다).
const W = 1080, H = 1920, INK = "#2b3350", CX = 494;
// 숏츠·릴스 버튼이 가리는 곳(위 220, 아래 400, 오른쪽 130)을 뺀 안전한 칸. 중요한 것은 모두 이 안에 둔다
const SAFE = { l: 48, r: 944, t: 228, b: 1514 };
const COLS = [194, 494, 794], ROWS = [770, 1145], S = 2.8;
const BODY = ["#57bd9b", "#ee9b6b", "#79a4ec", "#f1c65a", "#8cc672", "#a98fdc"];
const SHAPE = ["M10 34C6 14 22 6 32 6S58 14 54 34 46 58 32 58 13 52 10 34Z", "M12 14Q32 2 52 14 62 34 50 52 32 62 14 52 2 34 12 14Z", "M32 5L58 32 32 59 6 32Z", "M12 8H52Q58 8 58 14V50Q58 56 52 56H12Q6 56 6 50V14Q6 8 12 8Z", "M32 6C50 6 58 20 58 34V56H6V34C6 20 14 6 32 6Z", "M8 20Q8 8 20 8H44Q56 8 56 20V44Q56 56 44 56H20L8 61Z"];
const SHINE = [[21, 16], [22, 14], [27, 17], [17, 15], [21, 16], [18, 15]];
let P, K;

// ── 작은 도구 ──
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const eo = (k) => 1 - (1 - cl(k)) ** 3, eio = (k) => ((k = cl(k)) < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const back = (k) => { k = cl(k); const c = 2.4; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; }; // 살짝 넘쳤다 돌아오는 움직임
const bump = (k) => (k <= 0 || k >= 1 ? 0 : Math.sin(Math.PI * k));
const rnd = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + 13.7) * 43758.5453; return x - Math.floor(x); };
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const n1 = (x) => Math.round(x * 10) / 10;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const tint = (a, b, k) => "#" + hex(a).map((v, i) => Math.round(lerp(v, hex(b)[i], k)).toString(16).padStart(2, "0")).join("");
let ruler; const cv = { set font(f) { (ruler ??= document.createElement("canvas").getContext("2d")).font = f; }, measureText: (s) => ruler.measureText(s) }, FAM = { J: '400 SIZEpx "Jua"', N: '800 SIZEpx "Noto Sans KR"' };
const wid = (s, size, f = "J") => { cv.font = FAM[f].replace("SIZE", size); return cv.measureText(s).width; };
function wrap(text, maxW, size, f) {
  const lines = []; let cur = "";
  for (const w of text.split(" ")) { const next = cur ? cur + " " + w : w; if (!cur || wid(next, size, f) <= maxW) cur = next; else { lines.push(cur); cur = w; } }
  return lines.concat(cur);
}
const memo = new Map();
/** 칸에 들어가는 가장 큰 글자 크기와 줄 나눔 */
function fit(text, maxW, max, min, maxLines = 1, f = "J") {
  const key = [text, maxW, max, min, maxLines, f].join("|"); if (memo.has(key)) return memo.get(key);
  let out;
  for (let size = max; size >= min && !out; size -= 2) { const lines = wrap(text, maxW, size, f); if (lines.length <= maxLines && lines.every((l) => wid(l, size, f) <= maxW)) out = { lines, size }; }
  out ??= { lines: wrap(text, maxW, min, f).slice(0, maxLines), size: min, over: true };
  memo.set(key, out); return out;
}
/** 들어가면 그 크기를, 안 들어가면 null을 준다. 다음 줄 수로 다시 해 볼 때 쓴다 */
const tryFit = (text, maxW, max, min, n) => { const lines = wrap(text, maxW, min, "J"); return lines.length <= n && lines.every((l) => wid(l, min) <= maxW) ? fit(text, maxW, max, min, n) : null; };
const T = (x, y, s, o) => `<text x="${n1(x)}" y="${n1(y)}" font-family="${o.f === "N" ? "'Noto Sans KR'" : "Jua"}" font-weight="${o.f === "N" ? 800 : 400}" font-size="${o.size}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? "middle"}" dominant-baseline="central"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw}" stroke-linejoin="round" paint-order="stroke"` : ""}${o.op != null ? ` opacity="${n1(o.op)}"` : ""}>${esc(s)}</text>`;
const lines = (x, y, ft, o, lh = 1.16) => ft.lines.map((l, i) => T(x, y + (i - (ft.lines.length - 1) / 2) * ft.size * lh, l, { ...o, size: ft.size })).join("");
const G = (inner, x, y, sx = 1, sy = sx, rot = 0, op = 1) => `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(rot)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})"${op < 1 ? ` opacity="${op.toFixed(2)}"` : ""}>${inner}</g>`;
const pill = (x, y, s, o) => { const w = wid(s, o.size, o.f ?? "N") + o.size * 1.1, h = o.size * 1.62; return `<rect x="${n1(x - w / 2)}" y="${n1(y - h / 2)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(h / 2)}" fill="${o.bg}"${o.line ? ` stroke="${o.line}" stroke-width="4"` : ""}/>` + T(x, y + 1, s, { f: "N", ...o, fill: o.fill ?? "#fff" }); };
const card = (x, y, w, h) => `<rect x="${x}" y="${y + 9}" width="${w}" height="${h}" rx="30" fill="${INK}" opacity=".13"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="30" fill="#fff" stroke="${INK}" stroke-width="5"/>`;
const crown = (x, y, s, rot = 0) => G(`<path d="M-26 14L-30-12-13 2 0-18 13 2 30-12 26 14Z" fill="#f1c65a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="0" cy="-20" r="5" fill="#ee9b6b" stroke="${INK}" stroke-width="3"/>`, x, y, s, s, rot);
const pos = (a) => [COLS[a.seat % 3], ROWS[Math.floor(a.seat / 3)]];
const at = (keys, t) => { let k = keys[0]; for (const x of keys) if (x.t <= t) k = x; else break; return k; };
const scene = (kind) => P.scenes.find((s) => s.kind === kind);

// ── 준비: 글꼴을 기다리고, 캐릭터마다 시선·표정·뜀 시간표를 만든다 ──
export async function init(plan) {
  P = plan; memo.clear();
  const fixed = "AI명에게 같은 질문 GenRank.com이 물은 지난주 이번 주 1등 그 외 이름 개 표 동점 고른 한 쌍도 없음 와 답이 완전히 달라진 댓글로 알려 주세요 각 의 답에서 으로 읽힌 을 센 결과 0123456789 ?·…";
  const text = [...new Set(JSON.stringify(plan) + fixed)].join("");
  const got = await Promise.all([document.fonts.load('400 40px "Jua"', text), document.fonts.load('800 40px "Noto Sans KR"', text)]);
  await document.fonts.ready;
  const ask = scene("ask"), count = scene("count"), tw = scene("twist"), end = scene("end"), reveals = P.scenes.filter((s) => s.kind === "reveal");
  const A = P.ais, popAt = A.map((_, i) => reveals.find((s) => s.ai === i).v0 - 0.04), oddOne = A.findIndex((a) => a.odd), shown = P.flipped || P.moved > 0;
  const toward = (a, x, y) => { const [cx, cy] = pos(a), d = Math.hypot(x - cx, y - cy); return d < 40 ? [0, 0] : [(x - cx) / d, (y - cy) / d]; };
  const chars = A.map((a, i) => {
    const gaze = [{ t: -1, v: [0, 0] }], mood = [{ t: -1, m: "grin" }], hops = [], see = (t, v) => gaze.push({ t, v }), feel = (t, m) => mood.push({ t, m }), isTop = P.top && a.votes.includes(P.top);
    see(ask.t0 + 0.05, toward(a, CX, 400)); feel(ask.t0, "smile");
    for (const s of reveals) {
      const j = s.ai, b = A[j], [bx, by] = pos(b);
      if (b.odd) for (let u = s.t0 + 0.1, n = 0; u < s.v0 - 0.15; u += 0.2, n++) see(u, [(n + i) % 2 ? 0.9 : -0.9, 0.1]); // 뜸 들이는 동안 눈치 보기
      if (j === i) { see(popAt[i], [0, a.empty ? 0.2 : -0.7]); see(popAt[i] + 0.45, [0, 0]); feel(popAt[i], a.empty ? "flat" : a.odd ? "wobble" : "talk"); if (!a.empty && !a.odd) feel(s.v1, "grin"); if (!a.empty) hops.push({ t: popAt[i], h: 34, d: 0.36 }); }
      else { see(popAt[j] + 0.03 * a.seat, toward(a, bx, by - (b.empty ? 0 : 140))); if (b.odd) { feel(popAt[j] + 0.1, "o"); hops.push({ t: popAt[j] + 0.08, h: 16, d: 0.26 }); } else if (mood.at(-1).m === "grin" && s.t0 > popAt[i]) feel(s.t0, "smile"); }
    }
    see(count.t0 + 0.05 + 0.03 * a.seat, toward(a, CX, 400)); feel(count.t0, a.odd ? "flat" : a.empty ? "flat" : "smile");
    if (P.alone) for (let u = P.landed + 0.2, n = 0; u < tw.t0; u += 0.42, n++) see(u, [(n + a.seat) % 2 ? 0.95 : -0.95, 0]); // 서로 두리번
    if (P.top) { feel(P.landed + 0.1, isTop ? "joy" : a.empty ? "flat" : "wobble"); if (isTop) hops.push({ t: P.landed + 0.1 + (P.kind === "all" ? a.seat * 0.07 : 0), h: 42, d: 0.4 }, { t: P.landed + 0.62 + (P.kind === "all" ? a.seat * 0.07 : 0), h: 26, d: 0.32 }); }
    else if (!a.empty) feel(P.landed + 0.1, P.tie ? "o" : "flat");
    const first = A.findIndex((x) => x.changed);
    if (P.flipped) { see(tw.t0 + 0.2, toward(a, CX, 400)); feel(tw.t0 + 0.3, "o"); feel(P.back + 0.5, isTop ? "grin" : "smile"); }
    else if (P.moved) { if (a.changed) { see(tw.t0 + 0.3, [a.seat % 3 === 0 ? 0.8 : -0.8, 0.55]); feel(tw.t0 + 0.3, "wobble"); } else { see(tw.t0 + 0.3 + 0.03 * a.seat, toward(a, ...pos(A[first]))); feel(tw.t0 + 0.35, "o"); } }
    else { see(tw.t0 + 0.2, [0, 0]); feel(tw.t0 + 0.2, "joy"); hops.push({ t: tw.v0 + 0.2, h: 10, d: 0.3 }, { t: tw.v0 + 0.6, h: 10, d: 0.3 }); }
    if (shown) hops.push({ t: tw.t0 + 0.32, h: 20, d: 0.28 });
    see(end.t0, [0, 0]); feel(end.t0, "grin");
    if (P.vow !== null && P.vow >= 0) { if (i === P.vow) { see(end.t0 + 0.5, [0.8, 0.4]); feel(end.t0 + 0.5, "wobble"); } else { see(end.t0 + 0.5 + 0.03 * a.seat, toward(a, ...pos(A[P.vow]))); feel(end.t0 + 0.5, "o"); } } // 예언에 걸린 한 명을 모두가 쳐다본다
    for (let u = end.t0 + 0.25 + a.seat * 0.09; u < P.dur - 0.3; u += 1.25) hops.push({ t: u, h: 26, d: 0.36 });
    gaze.sort((x, y) => x.t - y.t); mood.sort((x, y) => x.t - y.t);
    return { gaze, mood, hops, pop: popAt[i], shade: tint(BODY[i], INK, 0.38), light: tint(BODY[i], "#ffffff", 0.55) };
  });
  // 지난주 팻말로 뒤집히는 AI: 뒤집힌 이야기면 모두, 아니면 답을 바꾼 AI만
  const flips = A.map((a) => (P.flipped ? true : P.moved ? a.changed : false));
  K = { ask, count, tw, end, reveals, chars, popAt, oddOne, flips, hook: P.scenes[0], odd: oddOne < 0 ? null : reveals.find((s) => s.ai === oddOne), cur: (t) => P.scenes.find((s) => t < s.t1) ?? P.scenes.at(-1) };
  if (!got[0].length || !got[1].length) throw new Error("글꼴을 불러오지 못했습니다");
}

// ── 캐릭터 ──
const EXTRA = [
  (c) => `<path d="M32 7C30 1 24-2 20 0c1 6 6 8 12 7Z M32 7C34 1 40-2 44 0c-1 6-6 8-12 7Z" fill="#7fcf8f" stroke="${c.shade}" stroke-width="1.6" stroke-linejoin="round"/>`, // 새싹
  (c, i) => `<circle cx="14" cy="11" r="6.5" fill="${BODY[i]}" stroke="${c.shade}" stroke-width="2"/><circle cx="50" cy="11" r="6.5" fill="${BODY[i]}" stroke="${c.shade}" stroke-width="2"/><circle cx="14" cy="11" r="3" fill="${c.light}"/><circle cx="50" cy="11" r="3" fill="${c.light}"/>`, // 귀
  (c) => `<path d="M32 6V-2" stroke="${c.shade}" stroke-width="2" stroke-linecap="round"/><circle cx="32" cy="-4" r="3.6" fill="#f1c65a" stroke="${c.shade}" stroke-width="1.6"/>`, // 더듬이
  () => "", // 안경은 눈 위에 그린다
  (c) => `<path d="M27 8q-1-6-6-7M32 7V-1M37 8q1-6 6-7" stroke="${c.shade}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`, // 머리털
  (c) => `<path d="M47 9l-8-5v9Zm0 0l8-5v9Z" fill="#f29bb4" stroke="${c.shade}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="47" cy="9" r="2.4" fill="#f29bb4" stroke="${c.shade}" stroke-width="1.4"/>`, // 리본
];
function face(i, c, g, open, m, t) {
  const wide = m === "o", R = wide ? 7.4 : 6.5, pr = wide ? 2.8 : 3.6, e = INK, gx = g[0] * 2.4, gy = g[1] * 2.1; let s = "";
  for (const ex of [23, 42]) {
    if (m === "joy") s += `<path d="M${ex - 5.5} 31q5.5-7 11 0" stroke="${e}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    else if (open < 0.3) s += `<path d="M${ex - 5.5} 29q5.5 3.500 11 0" stroke="${e}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    else s += `<ellipse cx="${ex}" cy="29" rx="${R}" ry="${n1(R * open)}" fill="#fff"/><ellipse cx="${n1(ex + gx)}" cy="${n1(29 + gy)}" rx="${pr}" ry="${n1(pr * Math.min(1, open * 1.15))}" fill="${e}"/><circle cx="${n1(ex + gx + 1.2)}" cy="${n1(27.800 + gy)}" r="1.1" fill="#fff"/>`;
  }
  if (i === 3) s += `<circle cx="23" cy="29" r="8.800" fill="none" stroke="${e}" stroke-width="1.5"/><circle cx="42" cy="29" r="8.800" fill="none" stroke="${e}" stroke-width="1.5"/><path d="M31.800 29h1.400" stroke="${e}" stroke-width="1.5"/>`;
  if (wide) s += `<path d="M17 18.500q5-3.500 10-1M38 17.500q5-2.500 10 1" stroke="${e}" stroke-width="1.800" fill="none" stroke-linecap="round"/>`;
  const blush = m === "wobble" ? 0.75 : 0.42;
  s += `<ellipse cx="14.500" cy="38" rx="4.200" ry="2.600" fill="#ff8f8f" opacity="${blush}"/><ellipse cx="50.500" cy="38" rx="4.200" ry="2.600" fill="#ff8f8f" opacity="${blush}"/>`;
  if (m === "smile") s += `<path d="M27 41.500q5.500 5 11 0" stroke="${e}" stroke-width="2.400" fill="none" stroke-linecap="round"/>`;
  else if (m === "grin" || m === "joy") s += `<path d="M26 40.500h13q-.5 8-6.500 8t-6.500-8Z" fill="${e}" stroke="${e}" stroke-width="1.600" stroke-linejoin="round"/><path d="M29 46q3.500-2.500 7 0-1.500 2.500-3.500 2.500T29 46Z" fill="#ff9f9f"/>`;
  else if (m === "o") s += `<ellipse cx="32.500" cy="44" rx="3.600" ry="4.600" fill="${e}"/>`;
  else if (m === "talk") s += `<ellipse cx="32.500" cy="43.500" rx="4.400" ry="${n1(1.6 + 3.4 * Math.abs(Math.sin(t * 13)))}" fill="${e}"/>`;
  else if (m === "wobble") s += `<path d="M26 43.500q2.200-3 4.400 0t4.400 0 4.400 0" stroke="${e}" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M54 14q4 6.500 0 8.500-4-2 0-8.500Z" fill="#a9d8f2" stroke="#6fb2d6" stroke-width="1"/>`;
  else s += `<path d="M28 43.500h9" stroke="${e}" stroke-width="2.400" stroke-linecap="round"/>`;
  return s;
}
const blob = (i, c) => `${EXTRA[i](c, i)}<path d="${SHAPE[i]}" fill="${BODY[i]}" stroke="${c.shade}" stroke-width="2.200" stroke-linejoin="round"/><ellipse cx="${SHINE[i][0]}" cy="${SHINE[i][1]}" rx="6" ry="3.200" fill="#fff" opacity=".3" transform="rotate(-24 ${SHINE[i][0]} ${SHINE[i][1]})"/>`;
/** 표로 쓰는 작은 얼굴 */
const mini = (i, x, y, size) => G(`${blob(i, K.chars[i])}<circle cx="23" cy="30" r="3.600" fill="${INK}"/><circle cx="42" cy="30" r="3.600" fill="${INK}"/><path d="M28 41q4.500 4 9 0" stroke="${INK}" stroke-width="2.600" fill="none" stroke-linecap="round"/>`, x - size / 2, y - size / 2, size / 64);

const board = (a, old) => plate(old ? a.was : a.sign, old ? a.wasMore : a.more, a.tone < 0 || old ? "#c9ccd6" : P.tones[a.tone], old);
function plate(names, more, tone, old) {
  if (!names.length) return `<rect x="-134" y="-52" width="268" height="104" rx="20" fill="none" stroke="${INK}" stroke-width="4" stroke-dasharray="14 12" opacity=".35"/>`;
  let s = `<rect x="-140" y="-49" width="280" height="116" rx="22" fill="${INK}" opacity=".13"/><rect x="-140" y="-58" width="280" height="116" rx="22" fill="${old ? "#efede7" : tint("#ffffff", tone, 0.26)}" stroke="${INK}" stroke-width="5"/>`;
  const ink = old ? "#737b90" : INK;
  if (names.length === 1) { const long = names[0].includes(" "), one = long ? tryFit(names[0], 240, 56, 38, 1) : fit(names[0], 240, 56, 24, 1), ft = one ?? tryFit(names[0], 220, 40, 26, 2) ?? fit(names[0], 232, 28, 20, 3); s += lines(0, 2, ft, { fill: ink }, 1.06); }
  else { const size = Math.min(...names.map((n) => fit(n, 214, 38, 20, 1).size)); s += T(0, -18, names[0], { size, fill: ink }) + T(0, 22, names[1], { size, fill: ink }); }
  if (more) s += pill(96, -60, `외 ${more}`, { size: 22, bg: INK });
  if (old) s += pill(-92, -56, old === true ? "지난주" : old, { size: 22, bg: "#737b90" });
  return s;
}
/** 몸 한 벌: 그림자, 발, 몸, 팻말, 팔. 팻말은 up(0~1)만큼 들고 shrug(0~1)만큼 어깨를 으쓱한다 */
function figure(i, c, o) {
  const { x, y, cy, hop, sx, sy, g, open, m, t, up, shrug, wave, sign } = o;
  const hands = [-1, 1].map((d) => { const hx = d * lerp(lerp(76, 128, up), 106, shrug), hy = lerp(lerp(36, -92, up), -28 - 5 * Math.sin(t * 5), shrug) - (wave && d > 0 ? 40 + 16 * Math.sin(t * 9) : 0); return [hx + (wave && d > 0 ? 8 * Math.cos(t * 9) : 0), hy, d]; });
  const shadow = `<ellipse cx="${n1(x)}" cy="${cy + 84}" rx="${n1(70 - hop * 0.5)}" ry="10" fill="${INK}" opacity=".1"/>`;
  const feet = `<ellipse cx="${n1(x - 26)}" cy="${n1(y + 74)}" rx="16" ry="9" fill="${c.shade}"/><ellipse cx="${n1(x + 26)}" cy="${n1(y + 74)}" rx="16" ry="9" fill="${c.shade}"/>`;
  const body = `<g transform="translate(${n1(x)} ${n1(y + 73)}) scale(${(S * sx).toFixed(3)} ${(S * sy).toFixed(3)}) translate(-32 -58)">${blob(i, c)}${face(i, c, g, open, m, t)}</g>`;
  const arms = hands.map(([hx, hy, d]) => `<path d="M${n1(x + d * 54)} ${n1(y + 8)}Q${n1(x + d * 54 + (hx - d * 54) * 0.5 + d * 20)} ${n1(y + 8 + (hy - 8) * 0.5 + 16)} ${n1(x + hx)} ${n1(y + hy)}" stroke="${c.shade}" stroke-width="15" stroke-linecap="round" fill="none"/><circle cx="${n1(x + hx)}" cy="${n1(y + hy)}" r="13.500" fill="${BODY[i]}" stroke="${c.shade}" stroke-width="3.500"/>`).join("");
  return shadow + feet + body + sign + arms;
}
function character(i, t) {
  const a = P.ais[i], c = K.chars[i], [cx, cy] = pos(a), sc = K.cur(t);
  // 등장: 주제마다 아래에서 톡, 위에서 쿵, 옆에서 쓱
  const k = (t + 0.16 - a.seat * 0.06) / 0.42; if (k <= 0) return ""; // 첫 프레임부터 들어오는 중
  let x = cx, y = cy; const col = a.seat % 3;
  if (P.entry === 0) y += (1 - back(k)) * 760; else if (P.entry === 1) y -= (1 - back(k)) * 980; else if (col === 1) y += (1 - back(k)) * 760; else x += (col ? 1 : -1) * (1 - back(k)) * 620;
  let hop = 0, sq = 0; for (const h of c.hops) { const u = (t - h.t) / h.d; if (u > 0 && u < 1) { hop += h.h * Math.sin(Math.PI * u); sq += 0.09 * Math.sin(2 * Math.PI * u) * (h.h / 34); } }
  const breath = Math.sin(t * 2.2 + i * 1.7) * 0.012, sy = 1 + sq + breath, sx = 1 - sq * 0.8 - breath;
  const nervous = (K.odd && t > K.odd.t0 && t < K.odd.v0 ? Math.sin(t * 46 + i) * 1.6 : 0) + (c.mood && at(c.mood, t).m === "wobble" ? Math.sin(t * 30 + i) * 1.2 : 0);
  x += nervous; y -= hop;
  const gk = at(c.gaze, t), gi = c.gaze.indexOf(gk), g0 = gi > 0 ? c.gaze[gi - 1].v : gk.v, e = eo((t - gk.t) / 0.2);
  const g = [lerp(g0[0], gk.v[0], e) + Math.sin(t * 1.3 + i) * 0.05, lerp(g0[1], gk.v[1], e) + Math.cos(t * 1.1 + i * 2) * 0.04];
  const m = at(c.mood, t).m;
  let open = 1; if (m !== "o") for (let n = 0; n < 24; n++) { const b = 0.9 + i * 0.41 + n * 2.3 + rnd(i, n) * 1.5; if (t >= b && t < b + 0.15) open = 1 - 0.95 * bump((t - b) / 0.15); }
  // 팻말: 뽁 튀어나오고, 반전 때 지난주 면으로 뒤집힌다
  const p = t < c.pop ? 0 : back((t - c.pop) / 0.32); let old = false, fx = 1;
  if (K.flips[i] && t > K.tw.t0 + 0.3) { const a1 = (t - K.tw.t0 - 0.3) / 0.3, a2 = (t - P.back) / 0.3; if (a2 >= 0.5) { fx = Math.abs(1 - 2 * cl(a2)); } else if (a2 > 0) { fx = Math.abs(1 - 2 * a2); old = true; } else { fx = Math.abs(1 - 2 * cl(a1)); old = a1 >= 0.5; } }
  const shrug = a.empty ? eo((t - c.pop) / 0.25) * (t < c.pop ? 0 : 1) : 0, up = a.empty ? 0 : cl(p), wave = a.empty && t > K.end.t0 ? 1 : 0;
  const sign = p > 0 ? G(G(board(a, old), 0, -58), x, y - 84, p * fx, p, (1 - cl(p)) * -12 + Math.sin(t * 2.6 + i) * 1.2) : "";
  const all = figure(i, c, { x, y, cy, hop, sx, sy, g, open, m, t, up, shrug, wave, sign });
  const on = sc.kind === "reveal" && sc.ai === i && t >= c.pop;
  const tag = k > 0.8 ? pill(cx, cy + 121, a.name, { size: 24, bg: on ? c.shade : "#fff", fill: on ? "#fff" : INK, line: on ? null : tint("#ffffff", INK, 0.16) }) : "";
  return all + tag;
}

// ── 바탕 ──
function backdrop(t) {
  const L = P.look, d = n1((t * 14 + P.drift) % 96), shapes = { dot: `<circle cx="24" cy="24" r="6"/><circle cx="72" cy="72" r="6"/>`, stripe: `<path d="M-10 58L58-10M38 106L106 38" stroke-width="9" fill="none"/>`, plus: `<path d="M24 12v24M12 24h24M72 60v24M60 72h24" stroke-width="7" stroke-linecap="round" fill="none"/>`, check: `<rect x="8" y="8" width="26" height="26" rx="7"/><rect x="56" y="56" width="26" height="26" rx="7"/>` };
  return `<defs><pattern id="pt" width="96" height="96" patternUnits="userSpaceOnUse" patternTransform="translate(${d} ${d})"><g fill="${L.soft}" stroke="${L.soft}">${shapes[L.pattern]}</g></pattern><radialGradient id="hole"><stop offset="0" stop-color="#000"/><stop offset=".78" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>`
    + `<rect width="${W}" height="${H}" fill="${L.bg}"/><rect width="${W}" height="${H}" fill="url(#pt)"/>`
    + `<circle cx="${n1(120 + 30 * Math.sin(t * 0.5))}" cy="${n1(90 + 20 * Math.cos(t * 0.4))}" r="230" fill="${L.soft}"/><circle cx="${n1(1000 + 30 * Math.cos(t * 0.45))}" cy="${n1(1780 + 24 * Math.sin(t * 0.5))}" r="300" fill="${L.soft}"/>`
    + ROWS.map((cy) => `<rect x="34" y="${cy + 60}" width="920" height="42" rx="21" fill="${L.soft}"/><rect x="34" y="${cy + 60}" width="920" height="42" rx="21" fill="${INK}" opacity=".05"/>`).join("");
}

// ── 위쪽 판: 제목 → 질문 → 표 모으기 → 반전 → 마지막 질문 ──
const show = (t, t0, t1) => (t < t0 || t >= t1 ? null : { in: back((t - t0) / 0.34), out: 1 - eo((t - (t1 - 0.14)) / 0.14) });
function title(t) {
  const v = show(t, -1, K.ask.t0); if (!v) return "";
  const L = P.look, ft = fit(P.label, 850, 122, 72, 1), s0 = 0.86 + 0.14 * back(t / 0.26), float = Math.sin(t * 2.4) * 5, w = wid(P.label, ft.size);
  const st = K.hook.subs[1]?.t0 ?? 1.2, sp = t < st ? 0 : back((t - st) / 0.3), sw = wid(P.stamp, 50) + 70;
  let s = "";
  s += G(`<path d="M${-w / 2} ${ft.size * 0.5}q${w / 8} 16 ${w / 4} 0t${w / 4} 0 ${w / 4} 0 ${w / 4} 0" stroke="${L.accent}" stroke-width="12" fill="none" stroke-linecap="round" opacity=".85"/>` + T(0, 0, P.label, { size: ft.size, stroke: "#fff", sw: 22 }), CX, 378 + float, s0, s0, Math.sin(t * 1.7) * 1.2);
  s += G(pill(0, 0, `AI ${P.asked}명에게 같은 질문`, { size: 34, bg: INK }), CX, 257 + (1 - eo(t / 0.3)) * 24);
  if (sp > 0) s += G(`<rect x="${-sw / 2}" y="-37" width="${sw}" height="74" rx="18" fill="#fff" stroke="${L.accent}" stroke-width="6"/>` + T(0, 2, P.stamp, { size: 50, fill: L.accent }), CX, 491, sp, sp, -4 + (1 - cl(sp)) * 20);
  return `<g opacity="${v.out.toFixed(2)}">${s}</g>`;
}
function question(t) {
  const v = show(t, K.ask.t0, K.count.t0); if (!v) return "";
  const ft = fit(P.question, 780, 68, 40, 2);
  return G(`<path d="M-34 126l34 34 34-34Z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>${card(-430, -132, 860, 262)}<path d="M-30 128h60" stroke="#fff" stroke-width="8"/>` + T(0, -88, "GenRank.com이 AI에게 물은 질문", { f: "N", size: 30, fill: P.look.accent }) + lines(0, 22, ft, {}), CX, 380, 0.7 + 0.3 * v.in, 0.7 + 0.3 * v.in, (1 - v.in) * -3, v.out * cl(v.in * 2));
}
const slot = (row, n) => { const R = P.rows.length, rh = R === 3 ? 82 : 96, tot = R * rh + (P.rest ? 40 : 0), y0 = 382 - tot / 2; return [456 + n * 62, y0 + row * rh + rh / 2, rh]; };
function tally(t) {
  const v = show(t, K.count.t0, K.tw.t0); if (!v) return "";
  let s = card(64, 244, 860, 276); const done = t > P.landed + 0.05, L = P.look;
  if (P.alone) { const k = back((t - K.count.t0 - 0.3) / 0.35); s += T(CX, 330, "같은 1등을 고른 AI", { size: 50 }) + G(T(0, 0, "한 쌍도 없음", { size: 92, fill: L.accent }), CX, 428, k, k, -2); }
  P.rows.forEach((r, row) => {
    const [, y] = slot(row, 0), n = P.tokens.filter((k) => k.row === row && t >= k.t1).length, ft = fit(r.name, 284, 54, 26, 1), tone = P.tones[r.tone], lead = row === 0 && P.top;
    if (n) s += `<rect x="424" y="${y - 33}" width="${n * 62 + 2}" height="66" rx="33" fill="${tone}" opacity=".3"/>`;
    s += T(142, y + 2, r.name, { size: ft.size, anchor: "start" }) + `<circle cx="104" cy="${y}" r="13" fill="${tone}" stroke="${INK}" stroke-width="4"/>`;
    for (const k of P.tokens) if (k.row === row && t >= k.t1) s += mini(k.ai, ...slot(row, k.slot).slice(0, 2), 60 * (1 + 0.25 * bump((t - k.t1) / 0.18)));
    if (n) { const last = Math.max(...P.tokens.filter((k) => k.row === row && t >= k.t1).map((k) => k.t1)), b = 1 + 0.22 * bump((t - last) / 0.2); s += G(T(0, 2, `${n}표`, { size: 60, fill: done && lead ? L.accent : INK, anchor: "end" }), 902, y, b); }
    if (lead && done) { const k = back((t - P.landed - 0.05) / 0.35); s += crown(104, y - 34 - (1 - cl(k)) * 40, 0.72 * k, -14); }
  });
  if (P.rest) s += T(142, slot(P.rows.length, 0)[1] - 26, `그 외 이름 ${P.rest}개`, { f: "N", size: 26, fill: "#737b90", anchor: "start" });
  if (P.tie && done) { const k = back((t - P.landed - 0.05) / 0.3); s += G(`<rect x="-78" y="-36" width="156" height="72" rx="18" fill="#fff" stroke="${L.accent}" stroke-width="6"/>` + T(0, 2, "동점", { size: 50, fill: L.accent }), 800, 506, k, k, -6); }
  return `<g transform="translate(0 ${n1((1 - v.in) * 36)})" opacity="${(v.out * cl(v.in * 2)).toFixed(2)}">${s}</g>`;
}
function flying(t) {
  let s = ""; if (t < K.count.t0 || t > P.landed) return s;
  for (const k of P.tokens) if (t >= k.t0 && t < k.t1) { const u = eio((t - k.t0) / (k.t1 - k.t0)), [x0, y0] = pos(P.ais[k.ai]), [x1, y1] = slot(k.row, k.slot); s += mini(k.ai, lerp(x0, x1, u), lerp(y0 - 20, y1, u) - 130 * Math.sin(Math.PI * u), lerp(96, 60, u)); }
  return s;
}
function twist(t) {
  const v = show(t, K.tw.t0, K.end.t0); if (!v) return "";
  const L = P.look; let s = card(64, 244, 860, 276);
  if (P.flipped) {
    const a = fit(P.before, 360, 70, 30, 1), b = fit(P.top, 360, 70, 30, 1), u = (t - P.back) / 0.45, nowOn = t >= P.back, bw = wid(P.before, a.size);
    s += `<path d="M${CX} 276V488" stroke="${INK}" stroke-width="4" stroke-dasharray="4 14" stroke-linecap="round" opacity=".35"/>`;
    s += pill(280, 296, "지난주 1등", { size: 28, bg: "#737b90" }) + pill(708, 296, "이번 주 1등", { size: 28, bg: nowOn ? L.accent : "#c9ccd6" });
    s += T(280, 428, P.before, { size: a.size, fill: nowOn ? "#9aa0b0" : INK });
    if (nowOn) s += `<path d="M${n1(280 - bw / 2 - 10)} 430h${n1((bw + 20) * eo(u * 1.6))}" stroke="${L.accent}" stroke-width="8" stroke-linecap="round"/>`;
    s += nowOn ? G(T(0, 0, P.top, { size: b.size, fill: L.accent }), 708, 428, back(u), back(u)) : T(708, 426, "?", { size: 96, fill: "#c9ccd6" });
    const cu = eio(u), cxn = lerp(280, 708, cu), cyn = 362 - 90 * Math.sin(Math.PI * cl(u)) + (nowOn ? 0 : Math.sin(t * 5) * 3);
    s += crown(cxn, cyn, 0.9 * back((t - K.tw.t0 - 0.1) / 0.3), cl(u) < 1 && nowOn ? 360 * cu : 0);
  } else {
    const k = back((t - K.tw.v0 - 0.1) / 0.36);
    s += T(CX, 304, "지난주와 답이 완전히 달라진 AI", { f: "N", size: 36 }) + G(T(0, 0, `${P.moved}명`, { size: 150, fill: L.accent }), CX, 420, k, k, -3 + Math.sin(t * 3) * 1.2);
  }
  return `<g transform="translate(0 ${n1((1 - v.in) * 36)})" opacity="${(v.out * cl(v.in * 2)).toFixed(2)}">${s}</g>`;
}
function ending(t) {
  const v = show(t, K.end.t0, 1e9); if (!v) return "";
  const say = K.end.subs.map((x) => x.text).join(" "), ft = tryFit(say, 850, 100, 56, 2) ?? fit(say, 850, 72, 44, 3), pulse = 1 + 0.025 * Math.sin((t - K.end.t0) * 5), chip = back((t - K.end.t0 - 0.5) / 0.3);
  let s = G(lines(0, 0, ft, { stroke: "#fff", sw: 20 }, 1.12), CX, 356, v.in * pulse, v.in * pulse, -1.5);
  s += G(pill(0, 0, "댓글로 알려 주세요", { size: 34, bg: P.look.accent }), CX, 498, chip, chip);
  // 출처는 끝 장면에서 읽히는 크기로
  const k = eo((t - K.end.t0 - 0.15) / 0.3);
  s += G(card(-420, -92, 840, 184) + T(0, -30, P.source, { size: 46 }) + T(0, 36, "각 AI의 답에서 1등으로 읽힌 이름을 센 결과", { f: "N", size: 28, fill: "#5d6680" }), CX, 1400 + (1 - k) * 40, 1, 1, 0, k);
  return s;
}

// ── 그 밖의 연출 ──
function spotlight(t) {
  if (!K.odd || t < K.odd.v0 - 0.12 || t > K.odd.t1) return "";
  const [x, y] = pos(P.ais[K.oddOne]), k = Math.min(eo((t - K.odd.v0 + 0.12) / 0.25), 1 - eo((t - K.odd.t1 + 0.2) / 0.2));
  return `<mask id="spot"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="${x}" cy="${y - 52}" r="238" fill="url(#hole)"/></mask><rect width="${W}" height="${H}" fill="${INK}" opacity="${(0.42 * k).toFixed(2)}" mask="url(#spot)"/>`;
}
function confetti(t) {
  if (P.kind !== "all" || t < P.landed) return ""; let s = ""; const u = t - P.landed, fade = 1 - eo((t - K.tw.t0 + 0.2) / 0.4);
  for (let n = 0; n < 46; n++) { const x = 60 + rnd(n, 1) * 870, y = 540 - rnd(n, 2) * 420 + u * (330 + rnd(n, 3) * 260), r = u * (200 + rnd(n, 4) * 300); if (y < 1290) s += `<rect x="-9" y="-5" width="18" height="10" rx="3" fill="${P.tones[n % 6]}" opacity="${fade.toFixed(2)}" transform="translate(${n1(x + 26 * Math.sin(u * 3 + n))} ${n1(y)}) rotate(${n1(r)})"/>`; }
  return s;
}
function caption(t) {
  const sc = K.cur(t); let s = "";
  if (sc.kind !== "end") {
    const sub = sc.subs.find((x) => t >= x.t0 && t < x.t1);
    if (sub) {
      const pop = 0.9 + 0.1 * back((t - sub.t0) / 0.16);
      if (sc.kind === "reveal") { const c = K.chars[sc.ai], ft = fit(sub.text, 850, 80, 40, 2); s += G(pill(0, -74 - (ft.lines.length - 1) * 30, sc.tag, { size: 32, bg: c.shade }) + lines(0, 14, ft, { stroke: "#fff", sw: 18 }), CX, 1404, pop); }
      else { const ft = fit(sub.text, 850, 76, 44, 2); s += G(lines(0, 0, ft, { stroke: "#fff", sw: 18 }), CX, 1392, pop); }
    } else if (K.odd && sc === K.odd && t < sc.v0) s += [0, 1, 2].map((n) => `<circle cx="${CX - 50 + n * 50}" cy="${n1(1392 - 16 * bump(((t * 2.4 + n * 0.25) % 1)))}" r="13" fill="${INK}"/>`).join("");
    s += T(CX, 1496, P.source, { f: "N", size: 24, op: 0.6 }); // 영상 내내 작게 보이는 출처
  }
  return s;
}

export function frame(t) {
  const order = [0, 1, 2, 3, 4, 5].sort((a, b) => P.ais[a].seat - P.ais[b].seat);
  return backdrop(t) + order.map((i) => character(i, t)).join("") + confetti(t) + spotlight(t) + title(t) + question(t) + tally(t) + twist(t) + flying(t) + ending(t) + caption(t);
}
/** 화면에 쓰는 캐릭터 한 명. look은 시선, shut이면 눈을 감는다 */
export function portrait(i, look = [0, 0], mood = "smile", shut = false) {
  const c = { shade: tint(BODY[i], INK, 0.38), light: tint(BODY[i], "#ffffff", 0.55) };
  return `<svg viewBox="-4 -10 72 74" aria-hidden="true">${blob(i, c)}${face(i, c, look, shut ? 0 : 1, mood, 0)}</svg>`;
}
const skin = (i) => ({ shade: tint(BODY[i], INK, 0.38), light: tint(BODY[i], "#ffffff", 0.55) });
/** 카메라 화면 위에 세우는 한 명. (x, y)는 몸 가운데, s는 크기, pop은 팻말이 나온 정도 */
export function actor(i, { x, y, s, look, mood, pop, names, more, tone, old, empty, hop, name, lit, t, squash = 0 }) {
  const c = skin(i), breath = Math.sin(t * 2.2 + i * 1.7) * 0.012, sway = mood === "wobble" ? Math.sin(t * 30 + i) * 1.4 : 0;
  let open = 1; if (mood !== "o") for (let n = Math.floor(t / 2.7), b = n * 2.7 + 0.6 + rnd(i, n) * 1.7; t >= b && t < b + 0.15;) { open = 1 - 0.95 * bump((t - b) / 0.15); break; }
  const p = empty ? 0 : pop, sign = p > 0 ? G(G(plate(names, more, old ? "#c9ccd6" : tone, old), 0, -58), sway, -84 - hop, p, p, (1 - cl(p)) * -12 + Math.sin(t * 2.6 + i) * 1.2) : "";
  const body = figure(i, c, { x: sway, y: -hop, cy: 0, hop, sx: 1 - breath + squash * 0.8, sy: 1 + breath - squash, g: look, open, m: mood, t, up: cl(p), shrug: empty ? cl(pop) : 0, wave: 0, sign });
  return G(body + pill(0, 121, name, { size: 27, bg: lit ? c.shade : "#fff", fill: lit ? "#fff" : INK, line: lit ? null : tint("#ffffff", INK, 0.16) }), x, y, s);
}
/** 카메라 화면 위의 자막. y는 맨 아랫줄 자리이고 위로 쌓인다 */
export function words(s, y, { size = 74, fill = INK, edge = "#fff", max = 2, tag = "", bg = INK, k = 1 } = {}) {
  s = s.replace(/(한|두|세|네|다섯|여섯) 명/g, "$1\u00a0명").replace(/(구글|네이버) AI ?/g, (m) => m.trimEnd().replace(" ", "\u00a0") + (m.endsWith(" ") ? "\u00a0" : "")); // 한 덩어리는 줄을 넘기지 않는다
  let ft = fit(s, 850, size, 40, max);
  if (ft.lines.length === 2) for (let w = 820; w > 420; w -= 30) { const l = wrap(s, w, ft.size, "J"); if (l.length > 2 || l.some((x) => wid(x, ft.size) > w)) break; ft = { ...ft, lines: l }; } // 두 줄의 길이를 비슷하게
  const up = ((ft.lines.length - 1) * ft.size * 1.16) / 2;
  return G((tag ? pill(0, -up - ft.size * 0.5 - 40, tag, { size: 34, bg }) : "") + lines(0, 0, ft, { stroke: edge, sw: 18, fill }), CX, y - up, 0.9 + 0.1 * k);
}
/** 내가 드는 팻말 */
export function myBoard(name, y, k, t) {
  return G(`<rect x="-300" y="-66" width="600" height="150" rx="30" fill="${INK}" opacity=".16"/><rect x="-300" y="-75" width="600" height="150" rx="30" fill="#fff" stroke="${INK}" stroke-width="7"/>` + lines(0, 6, fit(name, 530, 92, 44, 1), {}) + pill(0, -84, "내 1등", { size: 32, bg: "#c4482f" }), CX, y, k, k, (1 - cl(k)) * -10 + Math.sin(t * 2.4) * 1.3);
}
/** 손에 쥔 팻말. (x, y)는 손바닥 가운데, k는 나온 정도. 판은 자막과 얼굴을 피해 손 위에 선다. grip이면 자루를 쥔 손가락까지 그린다 */
export function held(text, x, y, k, tilt, t, grip = "") {
  if (k <= 0 || !text) return ""; const w = 400, h = 156, bx = cl(x, 48 + w / 2, 1056 - w / 2) - x, by = Math.max(y - 236, 560) - y, turn = cl(tilt, -16, 16) * 0.6 + Math.sin(t * 2.4) * 1.2 + (1 - cl(k)) * -24;
  const wood = `<path d="M${n1(-bx * 0.12)} 96L${n1(bx)} ${n1(by + 40)}" stroke="${INK}" stroke-width="30" stroke-linecap="round" fill="none"/><path d="M${n1(-bx * 0.12)} 96L${n1(bx)} ${n1(by + 40)}" stroke="#d9a066" stroke-width="19" stroke-linecap="round" fill="none"/>`;
  const face = `<rect x="${-w / 2}" y="${-h / 2 + 10}" width="${w}" height="${h}" rx="28" fill="${INK}" opacity=".18"/><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="28" fill="#fffdf8" stroke="${INK}" stroke-width="7"/><rect x="${-w / 2 + 13}" y="${-h / 2 + 13}" width="${w - 26}" height="${h - 26}" rx="18" fill="none" stroke="#c4482f" stroke-width="5"/>`;
  return G(wood + G(face + lines(0, 4, fit(text, w - 60, 74, 34, 2), {}, 1.08), bx, by) + grip, x, y, k, k, turn);
}
/** 엄지 판정 도장. (x, y)는 주먹 가운데, k는 찍힌 정도. 엄지가 가리키는 반대쪽(손목 자리)에 찍혀서 엄지와 자막을 가리지 않고, 여섯의 팻말 위에서 멈춘다 */
export function stamp(text, x, y, k, good, t) {
  if (k <= 0) return ""; const r = 108, c = good ? "#2f8a66" : "#c4482f", cx = cl(x, 48 + r, 1056 - r), cy = cl(y + (good ? 215 : -215), 470 + r, 760), press = 1 + 0.55 * (1 - eo(k));
  const ring = `<circle r="${r}" cy="9" fill="${INK}" opacity=".18"/><circle r="${r}" fill="#fffdf8" stroke="${INK}" stroke-width="7"/><circle r="${r - 15}" fill="none" stroke="${c}" stroke-width="9"/><circle r="${r - 30}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>`;
  return G(ring + lines(0, 4, fit(text, r * 1.5, 70, 36, 1), { fill: c }), cx, cy, press, press, -11 + Math.sin(t * 2.2) * 1.5, cl(k * 1.6));
}
/** 카메라 없이 찍을 때의 바탕 */
export function room(look, t) {
  const d = n1((t * 14) % 96);
  return `<defs><pattern id="pt" width="96" height="96" patternUnits="userSpaceOnUse" patternTransform="translate(${d} ${d})"><g fill="${look.soft}" stroke="${look.soft}"><circle cx="24" cy="24" r="6"/><circle cx="72" cy="72" r="6"/></g></pattern></defs><rect width="${W}" height="${H}" fill="${look.bg}"/><rect width="${W}" height="${H}" fill="url(#pt)"/><circle cx="120" cy="90" r="230" fill="${look.soft}"/><circle cx="1000" cy="1780" r="300" fill="${look.soft}"/>`;
}
/** 같이 찍으면 이렇게 나온다고 보여 줄 때 카메라 자리에 서는 사람. 숨 쉬고, 눈을 깜빡이고, 말하고, 처음에 손을 흔들고, 줄마다 빈손을 들어 팻말을 쥔다 */
const SKIN = "#f2c9a8", SKIN_D = "#cf9a78", HAIR = "#3a2d33", HOOD = "#3f4b74", HOOD_D = "#2b3350";
const HAIR_BACK = "M-196 -20C-214 -196 -112 -246 0 -246S214 -196 196 -20L204 150Q170 196 124 150L124 -40H-124L-124 150Q-170 196 -204 150Z";
const FACE = "M-152 -44C-152 -150 152 -150 152 -44L152 36C152 150 72 204 0 204S-152 150 -152 36Z";
const FRINGE = "M-160 -28C-160 -160 -70 -204 8 -200C104 -196 168 -136 160 -28C120 -56 92 -98 74 -146C34 -92 -58 -48 -160 -28Z";
const TORSO = "M-500 1000C-500 420 -350 110 -150 76Q0 170 150 76C350 110 500 420 500 1000Z";
const HOODBACK = "M-236 96C-250 -30 -150 -70 0 -70S250 -30 236 96Q0 190 -236 96Z";
const ROOM = `<rect width="${W}" height="${H}" fill="#e9dec9"/><rect y="1270" width="${W}" height="650" fill="#dfd1b8"/><rect y="1262" width="${W}" height="16" fill="#cdbb9c"/>`
  + `<rect x="64" y="150" width="310" height="450" rx="18" fill="#fbf6ea" stroke="#cdbb9c" stroke-width="8"/><rect x="88" y="174" width="262" height="402" rx="8" fill="#c3dbe6"/><path d="M88 420L350 220V300L88 500Z" fill="#d9eaf1"/><path d="M219 174V576M88 375H350" fill="none" stroke="#fbf6ea" stroke-width="12"/>`
  + `<rect x="50" y="596" width="338" height="22" rx="8" fill="#cdbb9c"/><rect x="118" y="540" width="62" height="58" rx="10" fill="#d98f6b"/><path d="M149 544C120 500 124 470 138 452 160 480 160 510 149 544ZM149 544C170 498 190 488 206 486 200 520 180 536 149 544Z" fill="#7fae8a"/>`
  + `<rect x="742" y="356" width="300" height="20" rx="8" fill="#b08e68"/><rect x="772" y="262" width="78" height="94" rx="10" fill="#f1c65a" stroke="#c99f3c" stroke-width="5"/><rect x="790" y="292" width="42" height="14" rx="7" fill="#fbf6ea"/><rect x="866" y="222" width="64" height="134" rx="10" fill="#79a4ec" stroke="#5b80c2" stroke-width="5"/><circle cx="898" cy="262" r="14" fill="#fbf6ea"/><rect x="946" y="286" width="72" height="70" rx="10" fill="#ee9b6b" stroke="#c97a4e" stroke-width="5"/>`;
export function guest(t, up = 0, text = "", ok = 0, okText = "") {
  const d = 12 * Math.sin(t * 1.1), nod = 4 * Math.sin(t * 2.3), tilt = 1.8 * Math.sin(t * 0.9), shut = t % 3.4 < 0.13, talk = 4 + 11 * Math.abs(Math.sin(t * 6.5)), brow = -5 * Math.max(0, Math.sin(t * 1.7));
  const hi = bump((t - 0.15) / 1.5), E = (x, y, a, b, f, more = "") => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${a}" ry="${n1(b)}" fill="${f}"${more}/>`;
  const eye = (x) => (shut ? `<path d="M${x - 17} 2q17 12 34 0" stroke="${HAIR}" stroke-width="8" fill="none" stroke-linecap="round"/>` : E(x, 0, 15, 19, HAIR) + `<circle cx="${x + 5}" cy="-7" r="5.500" fill="#fff"/>`);
  const head = `<path d="${HAIR_BACK}" fill="${HAIR}"/>` + E(-158, 26, 24, 32, SKIN, ` stroke="${SKIN_D}" stroke-width="6"`) + E(158, 26, 24, 32, SKIN, ` stroke="${SKIN_D}" stroke-width="6"`)
    + `<path d="${FACE}" fill="${SKIN}" stroke="${SKIN_D}" stroke-width="6"/><path d="${FRINGE}" fill="${HAIR}"/>`
    + `<path d="M-90 ${n1(-50 + brow)}q24 -15 48 -2M42 ${n1(-52 + brow)}q24 -13 48 2" stroke="${HAIR}" stroke-width="8" fill="none" stroke-linecap="round"/>` + eye(-66) + eye(66)
    + E(-106, 64, 30, 17, "#f08f7c", ' opacity=".55"') + E(106, 64, 30, 17, "#f08f7c", ' opacity=".55"') + `<path d="M-8 44q8 9 16 0" stroke="${SKIN_D}" stroke-width="6" fill="none" stroke-linecap="round"/>`
    + (talk > 8 ? `<path d="M-38 100Q0 ${n1(104)} 38 100Q30 ${n1(108 + talk * 2.1)} 0 ${n1(108 + talk * 2.1)}T-38 100Z" fill="#8f3b38"/>` + E(0, 104 + talk * 1.5, 15, talk * 0.36, "#ee8a86") : `<path d="M-40 98Q0 140 40 98" stroke="#8f3b38" stroke-width="9" fill="none" stroke-linecap="round"/>`);
  const body = `<path d="${HOODBACK}" fill="${HOOD_D}"/><rect x="-62" y="-150" width="124" height="290" rx="50" fill="${SKIN}" stroke="${SKIN_D}" stroke-width="6"/>` + E(0, -96, 58, 22, SKIN_D, ' opacity=".5"')
    + `<path d="${TORSO}" fill="${HOOD}" stroke="${HOOD_D}" stroke-width="8"/><path d="M-150 76Q0 170 150 76" stroke="${HOOD_D}" stroke-width="20" fill="none" stroke-linecap="round"/>`;
  // 처음 한 번 손을 흔든다. 팻말이 올라오기 전에 내린다
  const hand = hi > 0.02 ? G(`<path d="M0 0V-250" fill="none" stroke="${HOOD}" stroke-width="120" stroke-linecap="round"/><path d="M0 -250V-262" fill="none" stroke="${HOOD_D}" stroke-width="124" stroke-linecap="butt"/>` + E(0, -330, 56, 62, SKIN, ` stroke="${SKIN_D}" stroke-width="6"`) + `<path d="M-34 -372V-410M-11 -384V-428M12 -384V-426M35 -372V-408" fill="none" stroke="${SKIN}" stroke-width="22" stroke-linecap="round"/>`, 902 + d * 0.5, 1580 - hi * 430, 1, 1, -10 + 14 * Math.sin(t * 11) * hi) : "";
  // 줄이 바뀔 때마다 손을 들면 그 줄의 팻말이 쥐어진다. 팻말은 손이 다 올라올 때 나온다
  const px = 884 + d * 0.5, py = 1900 - eo(up) * 1080 - 200 * cl(ok * 3), fist = E(0, 0, 66, 60, SKIN, ` stroke="${SKIN_D}" stroke-width="6"`) + `<path d="M-52 -20H40M-56 6H42M-50 31H36" stroke="${SKIN_D}" stroke-width="6" stroke-linecap="round" fill="none"/>` + E(30, 14, 26, 36, SKIN, ` stroke="${SKIN_D}" stroke-width="6" transform="rotate(24 30 14)"`);
  // ok면 팻말 대신 엄지를 세우고, 그 위에 판정 도장이 찍힌다
  const thumbUp = `<path d="M-30 -30V-112" fill="none" stroke="${SKIN_D}" stroke-width="56" stroke-linecap="round"/><path d="M-30 -30V-112" fill="none" stroke="${SKIN}" stroke-width="44" stroke-linecap="round"/>` + fist;
  const raised = up > 0.02 ? G(`<path d="M0 60L52 560" fill="none" stroke="${HOOD_D}" stroke-width="136" stroke-linecap="round"/><path d="M0 60L52 560" fill="none" stroke="${HOOD}" stroke-width="122" stroke-linecap="round"/><path d="M-4 44V84" fill="none" stroke="${SKIN}" stroke-width="88" stroke-linecap="round"/>`, px, py) + (ok > 0 ? G(thumbUp, px, py) + stamp(okText, px, py, ok, true, t) : up > 0.6 ? held(text, px, py, back((up - 0.6) / 0.4), 0, t, fist) : G(fist, px, py)) : "";
  return ROOM + G(body, 540 + d * 0.5, 960) + G(head, 540 + d, 700 + nod, 1, 1, tilt) + (raised || hand);
}
export const ease = { back, out: eo, bump };
export const credit = (s, y) => T(CX, y, s, { f: "N", size: 26, stroke: "#fff", sw: 7 });
/** 칸에 다 들어가지 못한 글자. 비어 있어야 한다 */
export const overflowed = () => [...memo.values()].filter((x) => x.over).map((x) => x.lines.join(" "));
