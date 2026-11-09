import { useEffect, useRef } from "react";
import * as THREE from "three";
import { calmStore, prefersReducedMotion } from "../hooks/motion.js";

// Hero-only WebGL: a wire torus knot and a soft particle field that drifts with the pointer (Hamol / Giallo-style ambient 3D).
// Lazy-loaded from Hero.jsx so the dashboard never pays for Three. Pauses off-screen and tears down on unmount.

export default function HeroThree() {
  const host = useRef(null);
  const running = useRef(true);

  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;

    let reduced = prefersReducedMotion();
    if (reduced) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 30);
    camera.position.set(0, 0, 4.5);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = "hero-three-canvas";
    el.appendChild(renderer.domElement);

    const knot = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.85, 0.11, 100, 14),
      new THREE.MeshBasicMaterial({ color: 0x0a0a0a, wireframe: true, transparent: true, opacity: 0.18 })
    );
    scene.add(knot);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.004, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.35 })
    );
    ring.rotation.x = Math.PI / 2;
    scene.add(ring);

    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 7;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 4.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dots = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0x2563eb, size: 0.018, transparent: true, opacity: 0.32, depthWrite: false })
    );
    scene.add(dots);

    let w = 1;
    let h = 1;
    let mx = 0;
    let my = 0;
    let visible = true;
    let raf = 0;

    const resize = () => {
      const r = el.getBoundingClientRect();
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };

    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      my = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    const onLeave = () => {
      mx = 0;
      my = 0;
    };

    const io = new IntersectionObserver(([it]) => {
      visible = it.isIntersecting;
    }, { threshold: 0.05 });
    io.observe(el);

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!running.current || reduced || document.hidden || !visible) return;
      const t = performance.now() * 0.001;
      knot.rotation.x = t * 0.12;
      knot.rotation.y = t * 0.18;
      ring.rotation.z = t * 0.08;
      dots.rotation.y = t * 0.04;
      camera.position.x += (mx * 0.42 - camera.position.x) * 0.06;
      camera.position.y += (-my * 0.28 - camera.position.y) * 0.06;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };

    const apply = () => {
      reduced = prefersReducedMotion();
      if (reduced) cancelAnimationFrame(raf);
      else if (!raf) raf = requestAnimationFrame(tick);
    };

    resize();
    raf = requestAnimationFrame(tick);
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", apply);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", apply);
    const unsub = calmStore.subscribe(apply);
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    return () => {
      running.current = false;
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", apply);
      mq.removeEventListener("change", apply);
      unsub();
      ro.disconnect();
      io.disconnect();
      geo.dispose();
      knot.geometry.dispose();
      knot.material.dispose();
      ring.geometry.dispose();
      ring.material.dispose();
      dots.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="hero-three" aria-hidden="true" />;
}
