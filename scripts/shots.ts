// 주제마다 표지와 공유 그림을, 그리고 설명서 사진을 만든다. npm run dev를 켠 채 BROWSER=<Chrome 실행 파일> npm run shots. 뒤에 cover1/3이나 docs를 붙이면 나눠서 돌린다
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spice, type Topic } from "../src/story.ts";
import { gaps } from "../src/videos.ts";

const URL0 = process.env.URL ?? "http://localhost:5215/", port = 9341 + (process.pid % 400), only = process.argv[2], wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), all = JSON.parse(readFileSync("src/topics.json", "utf8")) as Topic[], rank = gaps(JSON.parse(readFileSync("src/videos.json", "utf8")), all.map((t) => t.slug)).map((g) => g.slug);
// 이번 주에 못 쓰는 주제도 만들어 둔다. 다음 주에 자동으로 배포될 때 그림이 비지 않게
const list = [...all].sort((a, b) => rank.indexOf(a.slug) - rank.indexOf(b.slug));
const chrome = spawn(process.env.BROWSER!, ["--headless=new", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "shot-"))}`, "about:blank"], { stdio: "ignore" });
let page: { webSocketDebuggerUrl: string } | undefined;
for (let i = 0; i < 50 && !page; i++) { await wait(200); page = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1000) }).then((r) => r.json()).then((l) => l.find((x: { type: string }) => x.type === "page")).catch(() => undefined); }
if (!page) { chrome.kill(); throw new Error("크롬이 뜨지 않음"); }
const ws = new WebSocket(page!.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const box = new Map<number, (v: any) => void>();
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); box.get(m.id)?.(m.result); };
const send = (method: string, params = {}) => new Promise<any>((r) => { box.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async (x: string) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result?.value; };
const quit = async () => { await Promise.race([send("Browser.close"), wait(1500)]); ws.close(); chrome.kill(); }; // 닫으라는 신호의 답은 오지 않을 때가 있어 오래 기다리지 않는다
process.on("exit", () => chrome.kill());
if (only?.startsWith("docs")) setTimeout(() => { console.error("150초가 지나도 끝나지 않음"); process.exit(2); }, 150_000).unref(); // 밖에서 끊으면 크롬이 남는다
const open = async (url: string) => { await send("Page.navigate", { url }); for (let i = 0; i < 80; i++) { await wait(200); if (await run(`return document.readyState==="complete"&&!!document.querySelector("#trial [data-pick]")&&!!document.getElementById("poster")?.hidden`).catch(() => false)) return wait(400); } throw new Error("화면이 16초 안에 뜨지 않음"); }; // 정해진 시간이 아니라 첫 영상이 움직일 때까지
const file = (path: string, data: string) => writeFileSync(path, Buffer.from(data.slice(data.indexOf(",") + 1), "base64"));
for (const d of ["public/og", "public/cover", "docs"]) mkdirSync(d, { recursive: true });
await send("Page.enable"); await send("Page.navigate", { url: URL0 }); await wait(3500);
const [part, of] = (only?.startsWith("cover") ? only.slice(5) || "1/1" : "1/1").split("/").map(Number);
if (!only?.startsWith("docs")) for (const [t, room] of [[null, "home"], [null, "gaps"], [null, "oracle"], ...list.map((x) => [x, ""])].map((x) => x as [Topic | null, string]).filter((_, i) => i % of === part - 1)) {
  const got = await run(`const F=await import("/src/film.ts"), S=await import("/src/scene.ts"), V=await import("/src/videos.ts"), v=V.recent((await import("/src/videos.json")).default), t=${JSON.stringify(t ?? list[0])};
    const film=await F.reel(S.first(t,"","me",null,V.lead(v,t)),null,true); const c=document.createElement("canvas"); c.width=540; c.height=960; F.draw(c.getContext("2d",{alpha:false}),film,film.cover); const cover=c.toDataURL("image/webp",0.82);
    const big=document.createElement("canvas"); big.width=1080; big.height=1920; F.draw(big.getContext("2d",{alpha:false}),film,film.cover);
    const o=document.createElement("canvas"); o.width=1200; o.height=630; const p=o.getContext("2d"); p.fillStyle="#f5efe6"; p.fillRect(0,0,1200,630); p.save(); p.beginPath(); p.roundRect(716,28,440,574,28); p.clip(); p.drawImage(big,0,190,1080,1409,716,28,440,574); p.restore(); p.lineWidth=7; p.strokeStyle="#2b3350"; p.beginPath(); p.roundRect(716,28,440,574,28); p.stroke();
    p.fillStyle="#2b3350"; p.font="400 72px Jua"; p.textBaseline="top"; const words=${JSON.stringify(t ? `${t.label}, AI 여섯과 같이 찍기` : room === "gaps" ? "AI가 찾는데 숏츠가 없는 주제" : room === "oracle" ? "다음 주, 어느 AI가 답을 바꿀까" : "AI 여섯이 부른 1등, 같이 숏츠로 찍기")}.split(" "); let line="",y=96; for(const w of words){const n=line?line+" "+w:w; if(p.measureText(n).width>610&&line){p.fillText(line,56,y);y+=88;line=w}else line=n} p.fillText(line,56,y);
    const g=V.gap(v,t.slug); p.font="800 29px 'Noto Sans KR'"; p.fillStyle="#b03a22"; p.fillText(${t ? "g.empty?'구글 AI가 근거로 든 영상 '+g.films+'편, 숏츠 0편':'AI들이 이번 주에 부른 1등으로'" : room === "oracle" ? "'예언을 걸고, 월요일에 맞혀 봅니다'" : "'구글 AI는 영상을 찾는데 숏츠가 없는 주제'"},58,y+110); p.fillStyle="#59617a"; p.font="800 26px 'Noto Sans KR'"; p.fillText("팻말 들어   출처: GenRank.com",58,548);
    return {cover, og:o.toDataURL("image/png"), over:F.overflowed()}`);
  if (got.over.length && (!t || spice(t) > 0)) throw new Error(`글자가 넘침: ${got.over}`);
  if (t) file(`public/cover/${t.slug}.webp`, got.cover); file(`public/og/${t?.slug ?? room}.png`, got.og);
}
if (!only?.startsWith("cover")) {
const shot = async (n: string) => file(`docs/${n}.png`, (await send("Page.captureScreenshot", { format: "png" })).data);
const size = (width: number, height: number) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1.5, mobile: width < 600 });
// 카메라 대신 코드로 그린 사람을 비춘다
const stand = `const c=document.createElement("canvas");c.width=720;c.height=1280;const g=c.getContext("2d");const oval=(x,y,a,b,f)=>{g.fillStyle=f;g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill()};
setInterval(()=>{const d=10*Math.sin(performance.now()/500);g.fillStyle="#d8cdbb";g.fillRect(0,0,720,1280);g.fillStyle="#a9c4d6";g.fillRect(40,90,210,330);g.fillStyle="#9b7d5f";g.fillRect(0,860,720,420);oval(360+d,1180,300,430,"#5a7391");g.fillStyle="#d9a784";g.fillRect(310+d,560,100,210);oval(360+d,412,150,182,"#40302a");oval(360+d,446,124,154,"#ecbf9d");for(const x of[305,415]){oval(x+d,436,11,14,"#2b1f1b")}g.strokeStyle="#9c4a42";g.lineWidth=8;g.lineCap="round";g.beginPath();g.arc(360+d,494,40,0.35,2.8);g.stroke();if(window.__up||window.__thumb){g.strokeStyle="#5a7391";g.lineWidth=92;g.beginPath();g.moveTo(120,900);g.lineTo(140,470);g.stroke();oval(147,400,52,58,"#ecbf9d");if(window.__thumb){g.fillStyle="#ecbf9d";g.beginPath();g.roundRect(128,296,36,90,18);g.fill()}}},33);
window.handForTest={look:()=>window.__thumb?{x:860,y:600,tilt:85,thumb:window.__thumb}:window.__up?{x:860,y:600,tilt:8}:null,close(){}};
navigator.mediaDevices.getUserMedia=async()=>c.captureStream(30);HTMLCanvasElement.prototype.setPointerCapture=()=>{};`;
const tap = `{const c=document.querySelector(".frame canvas");for(const k of["pointerdown","pointerup"])c.dispatchEvent(new PointerEvent(k,{pointerId:1,clientY:300,bubbles:true}))}`;
const click = (sel: string) => run(`document.querySelector(${JSON.stringify(sel)}).click()`);
// 설명서 사진은 서로 상관없는 셋으로 나뉜다: docs1 화면, docs2 촬영, docs3 폭과 PC. 셋을 동시에 돌려도 된다
const does = (n: 1 | 2 | 3) => !only || only === "docs" || only === `docs${n}`;
await size(375, 812); await open(URL0); await run("localStorage.clear()"); await open(URL0);
if (does(1)) { await wait(10000); await shot("mobile-1-first"); // 견본 속 사람이 팻말을 든 때
await run(`document.getElementById("same").scrollIntoView();scrollBy(0,-20)`); await wait(600); await shot("mobile-8-finding"); await run("scrollTo(0,0)"); // 자료에서 찾은 것
await click('nav [data-room="gaps"]'); await wait(500); await shot("mobile-2-gaps");
await click('nav [data-room="oracle"]'); await wait(500); await shot("mobile-9-empty"); // 아직 건 예언이 없을 때
await click('nav [data-room="studio"]'); await click('#bets [data-pick="5"]'); await run(`document.getElementById("vow").scrollIntoView()`); await wait(700); await shot("mobile-5-oracle");
await click('#trial [data-pick="5"]'); await click(".go2"); await wait(4600); await run(`scrollTo(0,0)`); await wait(200); await shot("mobile-6-part2"); await click("#part button"); await wait(500);
}
if (does(2)) {
if (only === "docs2") { await click('#bets [data-pick="5"]'); await wait(700); }
await run(stand + `document.getElementById("shoot").click()`); await wait(2000); await click(".intro .go"); await wait(1500); await click(".rec"); await wait(3600); await run(tap); await wait(300); await run("window.__up=true"); await wait(7900); await shot("mobile-3-together");
await run("window.__up=false"); await wait(700); await run(tap); await wait(1200); await run(`window.__thumb="up"`); await wait(1500); await shot("mobile-7-thumb"); await run("window.__thumb=null"); await wait(600); // 결과를 말하는 줄에서 엄지를 올린 때
for (let i = 0; i < 9 && (await run(`return !!document.querySelector(".frame canvas")`)); i++) { await run(tap); await wait(600); } await wait(5000); await shot("mobile-4-result"); await click(".got .row button:last-child");
}
if (does(3)) {
await run("localStorage.clear()"); await open(URL0);
for (const w of [320, 430]) { await size(w, w < 360 ? 640 : 860); await click('nav [data-room="studio"]'); await run("scrollTo(0,0)"); await wait(900); await shot(`mobile-w${w}`); } // 가장 좁은 폭과 넓은 폭의 첫 화면
const wide: string[] = []; for (const w of [320, 360, 375, 390, 412, 430, 768, 1024, 1280]) { await size(w, 812); await wait(250); for (const r of ["gaps", "oracle", "studio"]) { await click(`nav [data-room="${r}"]`); await wait(320); const s = await run(`return document.documentElement.scrollWidth`); if (s > w) wide.push(`${r} ${w}→${s} ${await run(`return [...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>innerWidth+0.5&&e.getBoundingClientRect().width>0).map(e=>e.tagName+"."+e.className+"#"+e.id).slice(0,4).join(" ")`)}`); } }
if (wide.length) throw new Error(`옆으로 넘침: ${wide}`); console.log("방 셋이 폭 320~1280 아홉 가지에서 옆으로 넘치지 않음");
await size(1280, 860); await send("Page.navigate", { url: `${URL0}t/${rank[0]}/` }); await wait(9500); await shot("desktop");
}
console.log(`설명서 사진 끝 (${only ?? "모두"})`);
}
 await quit(); process.exit(0);
