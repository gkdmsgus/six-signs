// 휴대폰 폭마다 화면을 잰다: 옆으로 넘침, 누르는 크기, 글자 크기와 대비, 첫 화면의 영상과 찍기 단추. 방 셋, 주제 판, 촬영의 안내와 화면과 결과도 잰다. npm run dev를 켠 채 BROWSER=<Chrome> npm run phone
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// 서로 상관없는 두 부분을 동시에 돌린다: 폭별 화면과 방(rooms), 촬영(shoot). 하나만 볼 때는 node scripts/phone.ts rooms
const part = process.argv[2], rowOf = (line: string) => line.startsWith("@") ? line.slice(1) : null;
if (!part) {
  const done = await Promise.all(["rooms", "shoot"].map((name) => new Promise<{ ok: boolean; rows: string[] }>((end) => {
    const child = spawn(process.execPath, [process.argv[1], name], { stdio: ["ignore", "pipe", "inherit"] }); let text = "";
    child.stdout.on("data", (d) => (text += d)); child.on("close", (code) => { const lines = text.split("\n"); console.log(lines.filter((l) => l && rowOf(l) === null).join("\n")); end({ ok: code === 0, rows: lines.map(rowOf).filter((x) => x !== null) }); });
  })));
  if (done.some((d) => !d.ok)) process.exit(1);
  const md = readFileSync("README.md", "utf8"), mark = /(<!--phone-->)[\s\S]*(<!--\/phone-->)/; writeFileSync("README.md", md.replace(mark, (_, a, b) => `${a}\n| 화면 | 영상 크기 | 가장 작은 글자 | 가장 낮은 대비 | 가장 낮은 단추 | 옆으로 넘침 |\n|---|---|---|---|---|---|\n${done.flatMap((d) => d.rows).join("\n")}\n${b}`)); console.log("모두 통과"); process.exit(0);
}
const URL0 = process.env.URL ?? "http://localhost:5215/", port = (part === "rooms" ? 9800 : 9900) + (process.pid % 90), wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(process.env.BROWSER!, ["--headless=new", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "phone-"))}`, "about:blank"], { stdio: "ignore" });
let page: { webSocketDebuggerUrl: string } | undefined;
for (let i = 0; i < 50 && !page; i++) { await wait(200); page = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1000) }).then((r) => r.json()).then((l) => l.find((x: { type: string }) => x.type === "page")).catch(() => undefined); }
if (!page) { chrome.kill(); throw new Error("크롬이 뜨지 않음"); }
const ws = new WebSocket(page!.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const box = new Map<number, (v: any) => void>();
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); box.get(m.id)?.(m.result); };
const send = (method: string, params = {}) => new Promise<any>((r) => { box.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async (x: string) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result?.value; };
const quit = async () => { await Promise.race([send("Browser.close"), wait(1500)]); ws.close(); chrome.kill(); }; // 닫으라는 신호의 답은 오지 않을 때가 있어 오래 기다리지 않는다
process.on("exit", () => chrome.kill());
setTimeout(() => { console.log("  110초가 지나도 끝나지 않음"); process.exit(2); }, 110_000).unref();
const open = async (url: string) => { await send("Page.navigate", { url }); for (let i = 0; i < 80; i++) { await wait(200); if (await run(`return document.readyState==="complete"&&!!document.querySelector("#trial [data-pick]")&&!!document.getElementById("poster")?.hidden`).catch(() => false)) return wait(400); } throw new Error("화면이 16초 안에 뜨지 않음"); }; // 정해진 시간이 아니라 첫 영상이 움직일 때까지
const check = `
const rgb=c=>{const m=c.match(/[\\d.]+/g).map(Number);return m.length<4?[...m,1]:m}, lum=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
const back=e=>{for(;e;e=e.parentElement){const s=getComputedStyle(e),c=rgb(s.backgroundColor);if(c[3]>.95)return c;if(s.backgroundImage!=="none"||/CANVAS|IMG/.test(e.tagName))return null}return [255,255,255]};
const seen=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=="hidden"&&s.display!=="none"}, bad=[], W=innerWidth; let least=99, small=99, tap=99, n=0;
const root=document.querySelector("dialog[open]")??document.body, name=e=>(e.id||e.className||e.tagName)+" “"+(e.textContent||"").trim().slice(0,14)+"”";
for(const e of root.querySelectorAll("*")){ if(!seen(e)||e.closest("svg,canvas,noscript")) continue;
 const own=[...e.childNodes].some(x=>x.nodeType===3&&x.textContent.trim()); if(own){ n++; const s=getComputedStyle(e), px=parseFloat(s.fontSize), b=back(e); small=Math.min(small,px); if(px<14) bad.push("작은 글자 "+px+" "+name(e));
  if(b&&!e.closest(":disabled")){const x=lum(rgb(s.color)),y=lum(b),k=(Math.max(x,y)+.05)/(Math.min(x,y)+.05); least=Math.min(least,k); if(k<(px>=24?3:4.5)) bad.push("흐린 글자 "+k.toFixed(1)+" "+name(e))} if(e.scrollWidth>e.clientWidth+2&&s.overflow==="visible"&&s.display!=="inline") bad.push("글자가 칸을 넘침 "+name(e)); }
 if(e.matches("button,input,summary,#to-bet,nav a,.logo,.menu a,.gaps .go,.cta2,#from a")){const h=e.getBoundingClientRect().height; tap=Math.min(tap,h); if(h<43.5) bad.push("누르기 작음 "+Math.round(h)+" "+name(e))} }
if(document.documentElement.scrollWidth>W) bad.push("옆으로 넘침 "+document.documentElement.scrollWidth);
return {bad:[...new Set(bad)],least,small,tap,n}`;
let fails = 0; const table: string[] = []; await send("Page.enable");
const miss = (why: string) => { fails++; console.log("  " + why); };
const report = async (what: string) => { const r = await run(check); fails += r.bad.length; const s = await run(`const b=(document.querySelector("dialog[open] .frame")??document.querySelector("dialog[open] video")??document.querySelector(".screen")).getBoundingClientRect();return b.width?Math.round(b.width)+"×"+Math.round(b.height):"영상 없음"`); table.push(`| ${what} | ${s} | ${r.small}px | ${r.least.toFixed(1)}:1 | ${Math.round(r.tap)}px | ${r.bad.some((x: string) => x.startsWith("옆")) ? "넘침" : "없음"} |`); console.log(`${what}: 글자 ${r.n}곳, 가장 낮은 대비 ${r.least.toFixed(1)}:1, 가장 작은 글자 ${r.small}px, 누르는 높이 ${Math.round(r.tap)}px 이상${r.bad.length ? `\n  ${r.bad.slice(0, 12).join("\n  ")}` : ""}`); };
const tap = `{const c=document.querySelector(".frame canvas");for(const k of["pointerdown","pointerup"])c.dispatchEvent(new PointerEvent(k,{pointerId:1,clientY:300,bubbles:true}))}`;
await open(URL0); await run("localStorage.clear()"); await open(URL0);
if (part === "rooms") {
for (const w of [320, 360, 375, 390, 412, 430]) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: w < 360 ? 568 : 780, deviceScaleFactor: 1, mobile: true }); await wait(300); await run("scrollTo(0,0)"); await wait(100);
  // 첫 화면: 찍기 단추와 다음 결과 날짜가 보이고, 영상이 화면 폭의 대부분을 차지하며 단추에 가리지 않는다
  if (!(await run(`const r=document.getElementById("shoot").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight`))) miss("첫 화면에 찍기 단추가 안 보임");
  if (!(await run(`const r=document.getElementById("next-look").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight-60&&r.right<=innerWidth`))) miss("첫 화면에 다음 결과 날짜가 안 보임");
  // 첫 화면 하나에 다 들어온다: 쓰는 순서, 골라 둔 주제, 그리고 다시 올 까닭(새 답이 들어오는 날 한 줄)이 찍기 단추에 가리지 않는다
  if (!(await run(`const bar=document.querySelector(".make").getBoundingClientRect();return [".how","#topics"].every(s=>{const r=document.querySelector(s).getBoundingClientRect();return r.top>=0&&r.bottom<=bar.top})`))) miss("첫 화면에 쓰는 순서나 주제가 안 보임");
  if (w >= 360 && !(await run(`const g=document.getElementById("wager").getBoundingClientRect(),bar=document.querySelector(".make").getBoundingClientRect();return g.top>=0&&g.bottom<=bar.top`))) miss("첫 화면에 새 답이 들어오는 날이 안 보임");
  if (!(await run(`return document.querySelector(".how").getBoundingClientRect().height<30&&document.querySelectorAll("#studio .bets").length===1`))) miss("쓰는 순서가 한 줄을 넘거나 고르는 판이 둘");
  const st = await run(`const r=document.querySelector(".screen").getBoundingClientRect(), bar=document.querySelector(".make").getBoundingClientRect();return {wide:r.width/innerWidth, seen:(Math.min(r.bottom,bar.top)-r.top)/r.height}`);
  if (st.wide < 0.6) miss(`영상이 화면 폭의 ${Math.round(st.wide * 100)}%뿐`); if (st.seen < (w < 360 ? 0.75 : 0.97)) miss(`영상의 ${Math.round(st.seen * 100)}%만 보임`);
  await report(`폭 ${w}`);
}
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await run(`document.querySelector('nav [data-room="gaps"]').click()`); await wait(500); if (!(await run("return location.pathname")).endsWith("/gaps/")) miss("빈자리 방의 주소가 다름"); await report("빈자리 방");
await run(`document.querySelector('nav [data-room="oracle"]').click();document.querySelector('#trial [data-pick="5"]').click()`); await wait(500); await report("예언 방");
await run(`document.querySelector('nav [data-room="studio"]').click();document.getElementById("more").click()`); await wait(600); await report("주제 판"); await run(`document.getElementById("sheet-x").click()`);
} else {
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true }); await run(`document.querySelector('#trial [data-pick="5"]').click()`); await wait(500);
await run(`document.querySelector('#bets [data-pick="1"]').click();document.querySelector(".go2").click()`); await wait(1500); if (!(await run(`return !document.getElementById("studio").hidden&&document.body.classList.contains("two")`))) miss("2편이 찍기 방에서 열리지 않음"); await report("2편을 연 화면");
await run(`document.querySelector("#part button").click()`); await wait(600);
await run(`const c=document.createElement("canvas");c.width=720;c.height=1280;const g=c.getContext("2d");setInterval(()=>{g.fillStyle="#8a8f9c";g.fillRect(0,0,720,1280)},100);navigator.mediaDevices.getUserMedia=async()=>c.captureStream(10);HTMLCanvasElement.prototype.setPointerCapture=()=>{};window.handForTest={look:()=>window.__thumb?{x:860,y:600,tilt:85,thumb:window.__thumb}:window.__up?{x:860,y:600,tilt:8}:null,close(){}};document.getElementById("shoot").click()`); await wait(1800); await report("촬영 전 안내");
for (const [w, h] of [[375, 560], [360, 600], [390, 662]]) { // 주소창이 있는 낮은 화면에서도 안내가 잘리지 않는다
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: true }); await wait(250);
  const whole = await run(`const r=(e)=>e.getBoundingClientRect(),i=document.querySelector(".intro");return r(i.querySelector("h2")).top>=r(i).top&&r(i.lastElementChild).bottom<=r(i).bottom+1`); if (!whole) { fails++; console.log(`  촬영 전 안내가 잘림 ${w}×${h}`); }
}
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true }); await wait(200);
await run(`document.querySelector(".intro .go").click()`); await wait(1500); await report("촬영 화면");
// 손을 들면 다음 줄로 넘어가고, 들고만 있으면 더 넘어가지 않고, 내렸다 들면 또 넘어간다
const line = `return [...document.querySelector(".dots").children].findIndex(d=>d.className==="on")`;
await run("window.__up=true"); await wait(900); const one = await run(line); await wait(700); const held = await run(line); await run("window.__up=false"); await wait(800); await run("window.__up=true"); await wait(900); const two = await run(line); await run("window.__up=false"); await wait(700);
if (one !== 1 || held !== 1 || two !== 2) miss(`손을 들어도 줄이 맞게 넘어가지 않음 ${one} ${held} ${two}`); else console.log("손 들기: 들면 한 줄, 들고 있으면 그대로, 내렸다 들면 다음 줄");
// 엄지 판정: 결과를 말하는 줄에서만 단추가 뜨고, 엄지를 올리면 '인정'이 굳고, 편 손으로 바꿔도 줄이 넘어가지 않고, 내렸다 들어야 넘어간다
const vote = `const f=document.querySelector(".frame");return (f.dataset.vote||"-")+" "+!document.querySelector(".vote").hidden+" "+[...document.querySelectorAll(".vote [aria-pressed=true]")].map(b=>b.textContent).join("")`;
const hid = await run(vote); await run("window.__up=true"); await wait(6200); await run("window.__up=false"); await wait(800); const atCount = await run(line), shown = await run(vote); await report("엄지 판정을 받는 줄");
await run(`document.querySelector(".vote button:last-child").click()`); await wait(300); const byButton = await run(vote);
await run(`window.__thumb="up"`); await wait(800); const byThumb = await run(vote), stay = await run(line); await run(`window.__thumb=null;window.__up=true`); await wait(900); const stillThere = await run(line);
await run("window.__up=false"); await wait(700); await run("window.__up=true"); await wait(900); const moved = await run(line), cleared = await run(vote); await run("window.__up=false"); await wait(500);
if (hid !== "- false " || atCount !== 3 || shown !== "- true " || byButton !== "down true 반대" || byThumb !== "up true 인정" || stay !== 3 || stillThere !== 3 || moved !== 4 || cleared !== "- false ") miss(`엄지 판정이 맞게 돌지 않음 [${hid}] ${atCount} [${shown}] [${byButton}] [${byThumb}] ${stay} ${stillThere} ${moved} [${cleared}]`); else console.log("엄지 판정: 단추로도 엄지로도 굳고, 판정한 손은 내렸다 들어야 다음 줄");
await run(`document.querySelector(".rec").click()`); await wait(3600); await run(tap + tap); await wait(7600); for (let i = 0; i < 9 && (await run(`return !!document.querySelector(".frame canvas")`)); i++) { await run(tap); await wait(500); } await wait(5000); // 대본 끝까지 넘기면 녹화가 끝난다
if (!(await run("return !!window.clip&&window.clip.size>100000"))) miss("촬영 결과 파일이 없음"); await report("촬영 결과");
}
await quit(); if (fails) { console.log(`고칠 곳 ${fails}건`); process.exit(1); } console.log(table.map((r) => "@" + r).join("\n")); process.exit(0);
