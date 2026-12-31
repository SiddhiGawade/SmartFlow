import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

/** Soft shading in corners, and a glow around lights. Only for fast devices. */
export default function Effects() {
  return (
    <EffectComposer multisampling={0}>
      <N8AO halfRes aoRadius={4} distanceFalloff={1} intensity={2} quality="performance" />
      <Bloom mipmapBlur luminanceThreshold={1} intensity={0.55} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      {/* Smooths edges at a fraction of the cost of multisampling */}
      <SMAA />
    </EffectComposer>
  );
}
