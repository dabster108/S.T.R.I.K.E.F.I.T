import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import * as THREE from "three";
import { audio } from "../../audio/engine.js";
import { useUiStore } from "../../store/ui.js";

/** Data cubes into a download tray; `flying` triggers a packet stream. */
export default function ExportPackets({ flying = false, files = 3 }) {
  const cubes = useRef([]);
  const packet = useRef();
  const curve = useRef(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.6, 0.8, 0),
      new THREE.Vector3(0, 1.4, 0.4),
      new THREE.Vector3(1.4, 0.2, 0),
    ])
  );

  useEffect(() => {
    cubes.current.forEach((m, i) => {
      if (!m) return;
      gsap.fromTo(m.position, { y: 1.4 + i * 0.15 }, { y: 0.15 + i * 0.22, duration: 0.7, delay: i * 0.06, ease: "expo.out" });
    });
  }, [files]);

  useEffect(() => {
    if (!flying || !packet.current) return undefined;
    const obj = { t: 0 };
    const tl = gsap.to(obj, {
      t: 1,
      duration: 1.1,
      ease: "power2.inOut",
      onUpdate: () => {
        const p = curve.current.getPointAt(obj.t);
        packet.current.position.copy(p);
      },
      onComplete: () => {
        if (useUiStore.getState().soundOn) audio.click();
      },
    });
    if (useUiStore.getState().soundOn) audio.whoosh();
    return () => tl.kill();
  }, [flying]);

  useFrame((_, dt) => {
    cubes.current.forEach((m) => {
      if (m) m.rotation.y += dt * 0.4;
    });
  });

  return (
    <group>
      <mesh position={[1.5, -0.2, 0]}>
        <boxGeometry args={[1.4, 0.2, 1]} />
        <meshStandardMaterial color="#1E201B" />
      </mesh>
      {Array.from({ length: Math.min(6, files) }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            cubes.current[i] = el;
          }}
          position={[-1.2 + i * 0.35, 0.4, 0]}
        >
          <boxGeometry args={[0.28, 0.28, 0.28]} />
          <meshStandardMaterial color="#ECE9DF" emissive="#121210" emissiveIntensity={0.2} />
        </mesh>
      ))}
      <mesh ref={packet} position={[-1.6, 0.8, 0]}>
        <boxGeometry args={[0.2, 0.2, 0.2]} />
        <meshStandardMaterial color="#C8F03C" emissive="#C8F03C" emissiveIntensity={0.9} />
      </mesh>
    </group>
  );
}
