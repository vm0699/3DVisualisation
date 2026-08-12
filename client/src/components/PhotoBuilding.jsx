import { useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';

const WALL_HEIGHT = 3;
const FALLBACK_WALL = '#b6b0a4';

// Renders the "photo shell" building produced by the demo engine: the uploaded
// photos become the wall textures of a simple 3D building volume whose
// proportions follow the photos' aspect ratios.
export default function PhotoBuilding({ textures }) {
  const sides = ['front', 'back', 'left', 'right'];
  const urls = sides.filter((s) => textures[s]).map((s) => textures[s]);
  const loaded = useLoader(THREE.TextureLoader, urls);

  const texBySide = useMemo(() => {
    const map = {};
    let i = 0;
    for (const s of sides) {
      if (textures[s]) {
        const t = loaded[i++];
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        map[s] = t;
      }
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  // Building proportions from photo aspect ratios.
  const { width, depth } = useMemo(() => {
    const aspect = (t) =>
      t?.image?.width && t?.image?.height ? t.image.width / t.image.height : null;
    const frontAspect = aspect(texBySide.front) ?? aspect(texBySide.back) ?? 1.4;
    const sideAspect = aspect(texBySide.left) ?? aspect(texBySide.right) ?? frontAspect * 0.7;
    const clamp = (v) => Math.min(Math.max(v, 1.2), 10);
    return {
      width: clamp(WALL_HEIGHT * frontAspect),
      depth: clamp(WALL_HEIGHT * sideAspect),
    };
  }, [texBySide]);

  const h = WALL_HEIGHT;
  const walls = [
    { side: 'front', pos: [0, h / 2, depth / 2], rot: [0, 0, 0], size: [width, h] },
    { side: 'back', pos: [0, h / 2, -depth / 2], rot: [0, Math.PI, 0], size: [width, h] },
    { side: 'right', pos: [width / 2, h / 2, 0], rot: [0, Math.PI / 2, 0], size: [depth, h] },
    { side: 'left', pos: [-width / 2, h / 2, 0], rot: [0, -Math.PI / 2, 0], size: [depth, h] },
  ];

  return (
    <group>
      {walls.map((w) => (
        <mesh key={w.side} position={w.pos} rotation={w.rot} castShadow>
          <planeGeometry args={w.size} />
          {texBySide[w.side] ? (
            <meshStandardMaterial map={texBySide[w.side]} roughness={0.85} />
          ) : (
            <meshStandardMaterial color={FALLBACK_WALL} roughness={0.95} />
          )}
        </mesh>
      ))}
      {/* roof slab with a small overhang */}
      <mesh position={[0, h + 0.09, 0]} castShadow>
        <boxGeometry args={[width + 0.25, 0.18, depth + 0.25]} />
        <meshStandardMaterial color="#43434c" roughness={0.7} />
      </mesh>
      {/* interior blocker so the open box doesn't look hollow at angles */}
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[width - 0.02, h, depth - 0.02]} />
        <meshStandardMaterial color="#2a2a30" side={THREE.BackSide} />
      </mesh>
    </group>
  );
}
