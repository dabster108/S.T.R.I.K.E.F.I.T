/** Fuzzy mesh-name → semantic part for Quest 2 + controllers.
 * Controllers must be matched before `quest` / `headset` rules — the FBX uses
 * "Controllers" / "Controllers.001" / "Oculus Headset" / "Headset".
 */
const RULES = [
  [/controllers?\.0*1|controller.?r|right.?control/i, "controllerR"],
  [/controllers?|controller.?l|left.?control/i, "controllerL"],
  [/trigger/i, "trigger"],
  [/grip/i, "grip"],
  [/thumb|stick|joystick/i, "thumbstick"],
  [/ring|halo/i, "ring"],
  [/button|a_button|b_button|x_button|y_button/i, "buttons"],
  [/lens.?l|lefteye|eye.?l/i, "lensL"],
  [/lens.?r|righteye|eye.?r/i, "lensR"],
  [/lens/i, "lensL"],
  [/strap|headband/i, "strap"],
  [/face.?pad|foam|facial/i, "facePad"],
  [/sensor|camera|tracking/i, "sensors"],
  [/headset|hmd|shell/i, "shell"],
];

export function mapPartName(name = "") {
  for (const [re, part] of RULES) {
    if (re.test(name)) return part;
  }
  return "misc";
}

export function buildPartMap(root) {
  const map = {
    shell: [],
    lensL: [],
    lensR: [],
    strap: [],
    facePad: [],
    sensors: [],
    buttons: [],
    triggerL: [],
    triggerR: [],
    gripL: [],
    gripR: [],
    thumbstick: [],
    ring: [],
    controllerL: [],
    controllerR: [],
    misc: [],
  };
  const unmatched = [];
  root.traverse((obj) => {
    if (!obj.isMesh && !obj.isSkinnedMesh) return;
    const part = mapPartName(obj.name || "");
    if (part === "trigger") {
      const side = /r|right|001/i.test(obj.name) ? "triggerR" : "triggerL";
      map[side].push(obj);
    } else if (part === "grip") {
      const side = /r|right|001/i.test(obj.name) ? "gripR" : "gripL";
      map[side].push(obj);
    } else if (part === "misc") {
      map.misc.push(obj);
      unmatched.push(obj.name || "(unnamed)");
    } else {
      map[part].push(obj);
    }
  });
  if (unmatched.length) console.info("[partMap] unmatched meshes:", unmatched.slice(0, 40));
  return map;
}
