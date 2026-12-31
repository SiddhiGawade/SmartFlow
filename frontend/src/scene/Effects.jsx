import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

/** Soft shading in corners, and a glow around lights. Only for fast devices. */
export default function Effects() {
  return (
    <EffectComposer multisampling={4}>
      <N8AO halfRes aoRadius={4} distanceFalloff={1} intensity={2} quality="performance" />
      <Bloom mipmapBlur luminanceThreshold={1} intensity={0.55} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
    </EffectComposer>
  );
}
