import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "../public/models");
const srcDir = path.join(__dirname, "../models-src");
fs.mkdirSync(outDir, { recursive: true });

const roles = [
  { id: "hmd", role: "HMD", glb: "hmd.glb", fbx: "oculus-quest-2/Oculus quest 2_uv.fbx" },
  { id: "controller-l", role: "CONTROLLER_L", note: "split from hmd FBX mesh Controllers" },
  { id: "controller-r", role: "CONTROLLER_R", note: "split from hmd FBX mesh Controllers.001" },
  { id: "character", role: "CHARACTER", procedural: true, note: "no body FBX on disk — ProceduralCharacter" },
  { id: "monster-01", role: "MONSTER", level: "Easy", glb: "monster-01.glb", fbx: "monsters/monster-01-easy-hiphop.fbx" },
  { id: "monster-02", role: "MONSTER", level: "Medium", glb: "monster-02.glb", fbx: "monsters/monster-02-medium-vampire.fbx" },
  { id: "monster-03", role: "MONSTER", level: "Hard", glb: "monster-03.glb", fbx: "monsters/monster-03-hard-executioner.fbx" },
  { id: "monster-dragon", role: "MONSTER", level: "Hard", glb: "monster-dragon.glb", fbx: "monsters/monster-dragon.fbx" },
];

const models = roles.map((r) => {
  const glbPath = r.glb ? path.join(outDir, r.glb) : null;
  const fbxPath = r.fbx ? path.join(srcDir, r.fbx) : null;
  return {
    ...r,
    hasGlb: glbPath ? fs.existsSync(glbPath) : false,
    hasFbx: fbxPath ? fs.existsSync(fbxPath) : false,
    bytes: glbPath && fs.existsSync(glbPath) ? fs.statSync(glbPath).size : null,
  };
});

const manifest = {
  generatedAt: new Date().toISOString(),
  loader: models.some((m) => m.hasGlb) ? "gltf+fbx-fallback" : "fbx-runtime",
  models,
};
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log("[models] manifest.json", models.length, "entries");
