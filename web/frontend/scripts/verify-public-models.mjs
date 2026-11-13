#!/usr/bin/env node
/** Fail the build if public 3D assets are Git LFS pointers (Vercel would white-screen). */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/models-src");
const mustExist = [
  "oculus-quest-2/quest2.fbx",
  "monsters/monster-01-easy-hiphop.fbx",
  "monsters/monster-02-medium-vampire.fbx",
  "monsters/monster-03b-hard-ch25.fbx",
];

function isLfsPointer(buf) {
  const head = buf.subarray(0, 64).toString("utf8");
  return head.startsWith("version https://git-lfs.github.com/spec/v1");
}

let failed = false;
for (const rel of mustExist) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) {
    console.error(`[verify-public-models] missing ${rel}`);
    failed = true;
    continue;
  }
  const buf = fs.readFileSync(file);
  if (buf.byteLength < 1024 || isLfsPointer(buf)) {
    console.error(`[verify-public-models] ${rel} looks like an LFS pointer (${buf.byteLength} bytes) — enable Vercel Git LFS or commit real bytes`);
    failed = true;
    continue;
  }
  console.log(`[verify-public-models] ok ${rel} (${buf.byteLength} bytes)`);
}

if (failed) process.exit(1);
