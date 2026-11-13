#!/usr/bin/env node
/**
 * Bake Harbor Tyrant expert silhouette FBX → small static GLB.
 * 51MB textured/skinned FBX → black static mesh (then Draco via gltf-transform).
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { WebSocket } from "ws";
import { execFileSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FBX = "/models-src/monsters/monster-03-hard-executioner.fbx";
const OUT_RAW = path.join(ROOT, "public/models/monster-03-expert.raw.glb");
const OUT = path.join(ROOT, "public/models/monster-03-expert.glb");
const BRAVE = "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";
const PORT_STATIC = 8791;
const PORT_CDP = 8792;

const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".fbx": "application/octet-stream",
  ".wasm": "application/wasm",
};

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function getJson(u) {
  return new Promise((res, rej) =>
    http
      .get(u, (r) => {
        let d = "";
        r.on("data", (c) => (d += c));
        r.on("end", () => {
          try {
            res(JSON.parse(d));
          } catch (e) {
            rej(e);
          }
        });
      })
      .on("error", rej)
  );
}

function startStatic() {
  const bakeRoot = path.join(__dirname, "bake-expert-html");
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || "/").split("?")[0]);
    if (url === "/__save__" && req.method === "POST") {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        const buf = Buffer.concat(chunks);
        fs.mkdirSync(path.dirname(OUT_RAW), { recursive: true });
        fs.writeFileSync(OUT_RAW, buf);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, bytes: buf.byteLength }));
      });
      return;
    }
    let file;
    if (url === "/" || url === "/index.html") file = path.join(bakeRoot, "index.html");
    else if (url.startsWith("/node_modules/")) file = path.join(ROOT, url.slice(1));
    else if (url.startsWith("/models-src/")) file = path.join(ROOT, "public", url.slice(1));
    else {
      res.writeHead(404);
      res.end("nope");
      return;
    }
    if (!fs.existsSync(file)) {
      res.writeHead(404);
      res.end("missing " + file);
      return;
    }
    const ext = path.extname(file);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(PORT_STATIC, "127.0.0.1", () => resolve(server)));
}

async function openPage() {
  const dir = fs.mkdtempSync("/tmp/bake-expert-");
  const proc = spawn(
    BRAVE,
    [
      "--headless=new",
      `--remote-debugging-port=${PORT_CDP}`,
      `--user-data-dir=${dir}`,
      "--no-first-run",
      "--hide-scrollbars",
      "--enable-webgl",
      "--use-gl=angle",
      "--use-angle=metal",
      "--ignore-gpu-blocklist",
      "about:blank",
    ],
    { stdio: "ignore" }
  );
  let targets;
  for (let i = 0; i < 80; i++) {
    try {
      targets = await getJson(`http://127.0.0.1:${PORT_CDP}/json`);
      break;
    } catch {
      await sleep(200);
    }
  }
  if (!targets?.length) throw new Error("Brave CDP did not start");
  const page = targets.find((t) => t.type === "page") || targets[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 256 * 1024 * 1024 });
  await new Promise((r) => ws.on("open", r));
  let id = 0;
  const pending = new Map();
  const logs = [];
  ws.on("message", (m) => {
    const msg = JSON.parse(m.toString());
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
      return;
    }
    if (msg.method === "Runtime.consoleAPICalled") {
      logs.push(msg.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
    }
    if (msg.method === "Runtime.exceptionThrown") {
      logs.push("EXC: " + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
    }
  });
  const send = (method, params = {}) =>
    new Promise((r) => {
      const i = ++id;
      pending.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const evaluate = async (expression, awaitPromise = true) => {
    const msg = await send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
    if (msg.result?.exceptionDetails) {
      throw new Error(msg.result.exceptionDetails.text || JSON.stringify(msg.result.exceptionDetails));
    }
    return msg.result?.result?.value;
  };
  await send("Page.enable");
  await send("Runtime.enable");
  return {
    logs,
    evaluate,
    send,
    close: () => {
      try {
        ws.close();
      } catch {
        /* */
      }
      proc.kill();
    },
  };
}

async function main() {
  if (!fs.existsSync(BRAVE)) throw new Error("Brave not found — needed to bake GLB");
  const fbxPath = path.join(ROOT, "public", FBX.slice(1));
  if (!fs.existsSync(fbxPath)) throw new Error("missing " + fbxPath);

  console.log("[bake] static server…");
  const server = await startStatic();
  const page = await openPage();
  try {
    await page.send("Page.navigate", { url: `http://127.0.0.1:${PORT_STATIC}/` });
    for (let i = 0; i < 60; i++) {
      const ready = await page.evaluate("Boolean(window.__BAKE_READY__)");
      if (ready) break;
      await sleep(200);
    }
    if (!(await page.evaluate("Boolean(window.__BAKE_READY__)"))) {
      console.log(page.logs.join("\n"));
      throw new Error("bake page did not become ready");
    }
    console.log("[bake] loading FBX + baking static silhouette (this can take a bit)…");
    const result = await page.evaluate(`window.__BAKE__(${JSON.stringify(FBX)})`);
    if (!result?.ok || !fs.existsSync(OUT_RAW)) {
      console.log(page.logs.slice(-20).join("\n"));
      throw new Error("bake save failed: " + JSON.stringify(result));
    }
    const rawBytes = fs.statSync(OUT_RAW).size;
    console.log(`[bake] raw GLB ${(rawBytes / 1024 / 1024).toFixed(2)} MB`);

    const cli = path.join(ROOT, "node_modules/@gltf-transform/cli/bin/cli.js");
    if (fs.existsSync(cli)) {
      console.log("[bake] gltf-transform optimize + simplify + draco…");
      execFileSync(
        process.execPath,
        [
          cli,
          "optimize",
          OUT_RAW,
          OUT,
          "--compress",
          "draco",
          "--texture-size",
          "256",
          "--simplify",
          "true",
          "--simplify-error",
          "0.001",
        ],
        { stdio: "inherit" }
      );
      // Extra pass if still large
      const size = fs.statSync(OUT).size;
      if (size > 4 * 1024 * 1024) {
        console.log("[bake] still large — simplify harder");
        execFileSync(
          process.execPath,
          [cli, "simplify", OUT, OUT, "--ratio", "0.35", "--error", "0.01"],
          { stdio: "inherit" }
        );
        execFileSync(process.execPath, [cli, "optimize", OUT, OUT, "--compress", "draco"], {
          stdio: "inherit",
        });
      }
    } else {
      fs.copyFileSync(OUT_RAW, OUT);
    }
    fs.rmSync(OUT_RAW, { force: true });
    const final = fs.statSync(OUT).size;
    console.log(`[bake] wrote ${OUT} (${(final / 1024 / 1024).toFixed(2)} MB)`);
  } finally {
    page.close();
    server.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
