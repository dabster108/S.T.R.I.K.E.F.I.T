import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";

const ACES_FILMIC = 6; // postprocessing ToneMappingMode.ACES_FILMIC

/** Heat blooms, steel does not (the threshold sits above anything the lights alone reach). High-tier devices only. */
export default function Glow() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.95} luminanceSmoothing={0.2} radius={0.72} />
      <Vignette offset={0.28} darkness={0.62} />
      <ToneMapping mode={ACES_FILMIC} />
    </EffectComposer>
  );
}
