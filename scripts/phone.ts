// 휴대폰 폭마다 화면을 잰다: 옆으로 넘침, 누르는 크기, 글자 크기와 대비, 첫 화면의 찍기 단추. npm run dev를 켠 채 BROWSER=<Chrome> npm run phone
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const URL0 = process.env.URL ?? "http://localhost:5215/", port = 9800 + (process.pid % 150), wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(process.env.BROWSER!, ["--headless=new", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "phone-"))}`, "about:blank"], { stdio: "ignore" });
let page: { webSocketDebuggerUrl: string } | undefined;
for (let i = 0; i < 50 && !page; i++) { await wait(200); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x: { type: string }) => x.type === "page")).catch(() => undefined); }
const ws = new WebSocket(page!.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const box = new Map<number, (v: any) => void>();
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); box.get(m.id)?.(m.result); };
const send = (method: string, params = {}) => new Promise<any>((r) => { box.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async (x: string) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result?.value; };
const check = `
const rgb=c=>{const m=c.match(/[\\d.]+/g).map(Number);return m.length<4?[...m,1]:m}, lum=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
const back=e=>{for(;e;e=e.parentElement){const s=getComputedStyle(e),c=rgb(s.backgroundColor);if(c[3]>.95)return c;if(s.backgroundImage!=="none"||/CANVAS|IMG/.test(e.tagName))return null}return [255,255,255]};
const seen=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=="hidden"&&s.display!=="none"}, bad=[], W=innerWidth; let least=99, small=99, tap=99, n=0;
const root=document.querySelector("dialog[open]")??document.body, name=e=>(e.id||e.className||e.tagName)+" “"+(e.textContent||"").trim().slice(0,14)+"”";
for(const e of root.querySelectorAll("*")){ if(!seen(e)||e.closest("svg,canvas,noscript")) continue;
 const own=[...e.childNodes].some(x=>x.nodeType===3&&x.textContent.trim()); if(own){ n++; const s=getComputedStyle(e), px=parseFloat(s.fontSize), b=back(e); small=Math.min(small,px); if(px<14) bad.push("작은 글자 "+px+" "+name(e));
  if(b&&!e.closest(":disabled")){const x=lum(rgb(s.color)),y=lum(b),k=(Math.max(x,y)+.05)/(Math.min(x,y)+.05); least=Math.min(least,k); if(k<(px>=24?3:4.5)) bad.push("흐린 글자 "+k.toFixed(1)+" "+name(e))} if(e.scrollWidth>e.clientWidth+2&&s.overflow==="visible"&&s.display!=="inline") bad.push("글자가 칸을 넘침 "+name(e)); }
 if(e.matches("button,input,summary,.chips a,nav a,.logo")){const h=e.getBoundingClientRect().height; tap=Math.min(tap,h); if(h<43.5) bad.push("누르기 작음 "+Math.round(h)+" "+name(e))} }
if(document.documentElement.scrollWidth>W) bad.push("옆으로 넘침 "+document.documentElement.scrollWidth);
return {bad:[...new Set(bad)],least,small,tap,n}`;
let fails = 0; const table: string[] = []; await send("Page.enable");
const report = async (what: string) => { const r = await run(check); fails += r.bad.length; const s = await run(`const b=(document.querySelector("dialog[open] .frame")??document.querySelector(".screen")).getBoundingClientRect();return Math.round(b.width)+"×"+Math.round(b.height)`); table.push(`| ${what} | ${s} | ${r.small}px | ${r.least.toFixed(1)}:1 | ${Math.round(r.tap)}px | ${r.bad.some((x: string) => x.startsWith("옆")) ? "넘침" : "없음"} |`); console.log(`${what}: 글자 ${r.n}곳, 가장 낮은 대비 ${r.least.toFixed(1)}:1, 가장 작은 글자 ${r.small}px, 누르는 높이 ${Math.round(r.tap)}px 이상${r.bad.length ? `\n  ${r.bad.slice(0, 12).join("\n  ")}` : ""}`); };
await send("Page.navigate", { url: URL0 }); await wait(3500);
for (const w of [320, 360, 375, 390, 412, 430]) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: w < 360 ? 568 : 780, deviceScaleFactor: 1, mobile: true }); await wait(300); await run("scrollTo(0,0)"); await wait(100);
  const hot = await run(`const r=document.getElementById("shoot").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight`); if (!hot) { fails++; console.log("  첫 화면에 찍기 단추가 안 보임"); }
  const soon = await run(`const r=document.getElementById("next-look").getBoundingClientRect();return r.bottom<=innerHeight-60`); if (!soon) { fails++; console.log("  첫 화면에 다음 결과 날짜가 안 보임"); }
  await report(`폭 ${w}`);
}
await run(`document.querySelector('#bets [data-pick="1"]').click();document.querySelector('#trial [data-pick="5"]').click();document.querySelector(".go2").click()`); await wait(1200); await report("예언을 걸고 2편을 연 화면");
await run(`const c=document.createElement("canvas");c.width=720;c.height=1280;c.getContext("2d").fillRect(0,0,9,9);navigator.mediaDevices.getUserMedia=async()=>c.captureStream(5);document.getElementById("shoot").click()`); await wait(1800); await report("촬영 화면");
await send("Browser.close"); chrome.kill(); if (fails) { console.error(`고칠 곳 ${fails}건`); process.exit(1); } const md = readFileSync("README.md", "utf8"), mark = /(<!--phone-->)[\s\S]*(<!--\/phone-->)/; writeFileSync("README.md", md.replace(mark, (_, a, b) => `${a}\n| 화면 | 영상 크기 | 가장 작은 글자 | 가장 낮은 대비 | 가장 낮은 단추 | 옆으로 넘침 |\n|---|---|---|---|---|---|\n${table.join("\n")}\n${b}`)); console.log("모두 통과");
