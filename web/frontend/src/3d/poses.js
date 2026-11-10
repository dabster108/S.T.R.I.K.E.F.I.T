import gsap from "gsap";

/** GSAP bone / whole-mesh poses when FBX clips are missing. */
export const poses = {
  idle(target, opts = {}) {
    if (!target) return null;
    return gsap.to(target.rotation, {
      x: 0.04,
      duration: 2.4,
      yoyo: true,
      repeat: -1,
      ease: "sine.inOut",
      ...opts,
    });
  },
  breathe(target) {
    if (!target) return null;
    return gsap.to(target.scale, {
      y: 1.03,
      duration: 1.8,
      yoyo: true,
      repeat: -1,
      ease: "sine.inOut",
    });
  },
  jab(target) {
    if (!target) return null;
    const tl = gsap.timeline();
    tl.to(target.rotation, { y: -0.35, duration: 0.18, ease: "power2.out" }).to(target.rotation, {
      y: 0,
      duration: 0.28,
      ease: "power2.inOut",
    });
    return tl;
  },
  cross(target) {
    if (!target) return null;
    const tl = gsap.timeline();
    tl.to(target.rotation, { y: 0.45, duration: 0.22, ease: "power2.out" }).to(target.rotation, {
      y: 0,
      duration: 0.32,
      ease: "power2.inOut",
    });
    return tl;
  },
  hook(target) {
    if (!target) return null;
    const tl = gsap.timeline();
    tl.to(target.rotation, { y: 0.6, z: 0.15, duration: 0.25 }).to(target.rotation, {
      y: 0,
      z: 0,
      duration: 0.35,
      ease: "power2.inOut",
    });
    return tl;
  },
  hitReact(target) {
    if (!target) return null;
    const tl = gsap.timeline();
    tl.to(target.position, { z: 0.12, duration: 0.08 })
      .to(target.rotation, { x: -0.2, duration: 0.1 }, "<")
      .to(target.position, { z: 0, duration: 0.25 })
      .to(target.rotation, { x: 0, duration: 0.25 }, "<");
    return tl;
  },
  death(target) {
    if (!target) return null;
    return gsap.to(target.rotation, { x: Math.PI / 2, duration: 0.7, ease: "power3.in" });
  },
  bob(target) {
    if (!target) return null;
    return gsap.to(target.position, { y: "+=0.06", duration: 1.6, yoyo: true, repeat: -1, ease: "sine.inOut" });
  },
};
