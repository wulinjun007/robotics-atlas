// 用 CDP 抓取页面指定区块。用法：node tools/shot.mjs <url> <outDir> [width]
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const url = process.argv[2];
const outDir = process.argv[3] || "/tmp/shots";
const W = Number(process.argv[4] || 1440);
const PORT = 9333;

mkdirSync(outDir, { recursive: true });

const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars",
  "--force-device-scale-factor=1",
  `--remote-debugging-port=${PORT}`,
  "--user-data-dir=/tmp/chrome-atlas-prof",
  `--window-size=${W},1000`,
  "about:blank"
], { stdio: "ignore" });

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function getWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find(t => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error("no devtools");
}

const wsUrl = await getWs();
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
  }
};
function send(method, params = {}) {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method, params }));
  return new Promise((res, rej) => pending.set(mid, { res, rej }));
}

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: W, height: 1000, deviceScaleFactor: 1, mobile: false
});
await send("Page.navigate", { url });
await sleep(2200);
await send("Runtime.evaluate", { expression: "document.documentElement.style.scrollBehavior='auto'" });

const { result: h } = await send("Runtime.evaluate", {
  expression: "document.documentElement.scrollHeight", returnByValue: true
});
const pageH = h.value;
console.log("page height:", pageH);

const shots = [
  ["01-map", "#map", 1000],
  ["02-domain-ind", "#d-ind", 900],
  ["03-domain-hum", "#d-hum", 900],
  ["04-domain-air", "#d-air", 900],
  ["05-domain-home", "#d-home", 900],
  ["06-anatomy", "#anatomy", 1100],
  ["07-economics", "#economics", 1000],
  ["08-index", "#index", 1000],
  ["09-loop", "#loop", 1000],
  ["10-timeline", "#timeline", 800],
  ["11-learn", "#learn", 1000],
  ["12-method", "#method", 1000]
];

// 强制展开所有入场元素并加载懒加载图片，避免裁剪截图时缺图
await send("Runtime.evaluate", {
  expression: "document.querySelectorAll('.reveal').forEach(function(e){e.classList.add('in')}); document.querySelectorAll('img[loading=lazy]').forEach(function(i){i.loading='eager'}); 1"
});
await sleep(1800);

for (const [name, sel, h] of shots) {
  const { result } = await send("Runtime.evaluate", {
    expression: `(() => { const el = document.querySelector('${sel}'); if(!el) return null; const r = el.getBoundingClientRect(); return { y: r.top + window.scrollY, h: r.height }; })()`,
    returnByValue: true
  });
  if (!result.value) { console.log("skip", name); continue; }
  const y = Math.max(0, result.value.y - 12);
  const height = Math.min(h, result.value.h + 24);
  const { data } = await send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: 0, y, width: W, height, scale: 1 }
  });
  writeFileSync(`${outDir}/${name}.png`, Buffer.from(data, "base64"));
  console.log("shot", name, Math.round(y), Math.round(height));
}

// 移动端
await send("Emulation.setDeviceMetricsOverride", {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true
});
await send("Page.navigate", { url });
await sleep(2200);
await send("Runtime.evaluate", {
  expression: "document.querySelectorAll('.reveal').forEach(function(e){e.classList.add('in')}); 1"
});
await sleep(400);
for (const [name, sel, h] of [["m-hero", "#top", 900], ["m-index", "#index", 900], ["m-anatomy", "#anatomy", 900], ["m-loop", "#loop", 900]]) {
  const { result } = await send("Runtime.evaluate", {
    expression: `(() => { const el = document.querySelector('${sel}'); if(!el) return null; const r = el.getBoundingClientRect(); return { y: r.top + window.scrollY, h: r.height }; })()`,
    returnByValue: true
  });
  if (!result.value) continue;
  const y = Math.max(0, result.value.y - 8);
  const height = Math.min(h, result.value.h + 16);
  const { data } = await send("Page.captureScreenshot", {
    format: "png", captureBeyondViewport: true,
    clip: { x: 0, y, width: 390, height, scale: 1 }
  });
  writeFileSync(`${outDir}/${name}.png`, Buffer.from(data, "base64"));
  console.log("shot", name);
}

ws.close();
chrome.kill();
