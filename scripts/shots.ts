// 주제마다 표지와 공유 그림을, 그리고 설명서 사진을 만든다. npm run dev를 켠 채 BROWSER=<Chrome 실행 파일> npm run shots
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { usable } from "../src/view.ts";

const URL0 = process.env.URL ?? "http://localhost:5215/", port = 9341, wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), list = usable(JSON.parse(readFileSync("src/topics.json", "utf8")));
const chrome = spawn(process.env.BROWSER!, ["--headless=new", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "shot-"))}`, "about:blank"], { stdio: "ignore" });
let page: { webSocketDebuggerUrl: string } | undefined;
for (let i = 0; i < 50 && !page; i++) { await wait(200); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x: { type: string }) => x.type === "page")).catch(() => undefined); }
const ws = new WebSocket(page!.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const box = new Map<number, (v: any) => void>();
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); box.get(m.id)?.(m.result); };
const send = (method: string, params = {}) => new Promise<any>((r) => { box.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async (x: string) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result?.value; };
const file = (path: string, data: string) => writeFileSync(path, Buffer.from(data.slice(data.indexOf(",") + 1), "base64"));
for (const d of ["public/og", "public/cover", "docs"]) mkdirSync(d, { recursive: true });
await send("Page.enable"); await send("Page.navigate", { url: URL0 }); await wait(3500);
for (const t of [null, ...list]) {
  const got = await run(`const F=await import("/src/film.ts"), t=${JSON.stringify(t ?? list[0])};
    const {plan}=await F.shoot(t); const c=document.createElement("canvas"); c.width=540; c.height=960; const g=c.getContext("2d",{alpha:false}); const at=plan.scenes.find(s=>s.kind==="twist").t0-0.25; F.draw(g,at); const cover=c.toDataURL("image/webp",0.82);
    const o=document.createElement("canvas"); o.width=1200; o.height=630; const p=o.getContext("2d"); p.fillStyle=plan.look.bg; p.fillRect(0,0,1200,630); const big=document.createElement("canvas"); big.width=1080; big.height=1920; F.draw(big.getContext("2d",{alpha:false}),at);
    p.drawImage(big,0,560,960,760,632,96,552,437); p.fillStyle="#2b3350"; p.font="400 74px Jua"; p.textBaseline="top"; const words=${JSON.stringify(t ? `${t.label} 숏츠 한 편 만들기` : "숏츠 올릴 게 없는 날, 팻말 들어")}.split(" "); let line="",y=110; for(const w of words){const n=line?line+" "+w:w; if(p.measureText(n).width>560&&line){p.fillText(line,56,y);y+=90;line=w}else line=n} p.fillText(line,56,y); p.font="800 27px 'Noto Sans KR'"; p.fillStyle="#59617a"; p.fillText("AI 여섯의 답으로 만드는 세로 영상",58,y+112); p.fillText("출처: GenRank.com",58,548);
    return {cover, og:o.toDataURL("image/png"), over:F.overflowed()}`);
  if (got.over.length) throw new Error(`글자가 넘침: ${got.over}`);
  if (t) file(`public/cover/${t.slug}.webp`, got.cover); file(`public/og/${t?.slug ?? "home"}.png`, got.og);
}
const shot = async (n: string) => file(`docs/${n}.png`, (await send("Page.captureScreenshot", { format: "png" })).data);
const size = (width: number, height: number) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1.5, mobile: width < 600 });
await size(375, 812); await send("Page.navigate", { url: URL0 }); await wait(6000); await shot("mobile-1-first");
await run(`const m=document.getElementById("mine"); m.value="우리 동네"; m.dispatchEvent(new Event("input"))`); await wait(1600); await run(`scrollTo(0,520)`); await wait(300); await shot("mobile-2-make");
await run(`document.getElementById("who").scrollIntoView()`); await wait(400); await shot("mobile-3-who"); await run(`document.getElementById("shown").scrollIntoView()`); await wait(300); await shot("mobile-4-films");
const wide: string[] = []; for (const w of [320, 360, 375, 390, 412, 430, 768, 1024, 1280]) { await size(w, 812); await wait(250); const s = await run(`return document.documentElement.scrollWidth`); if (s > w) wide.push(`${w}→${s}`); }
if (wide.length) throw new Error(`옆으로 넘침: ${wide}`); console.log("폭 320~1280 아홉 가지에서 옆으로 넘치지 않음");
await size(1280, 860); await send("Page.navigate", { url: `${URL0}t/${list[0].slug}/` }); await wait(9500); await shot("desktop");
console.log(`주제 ${list.length}개의 표지와 공유 그림, 설명서 사진 5장`); await send("Browser.close"); chrome.kill();
