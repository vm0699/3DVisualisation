import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

// Renders a GLB produced by a cloud AI engine (Tripo3D / Meshy), normalised to
// a consistent size and grounded at y=0 so the viewer presets work unchanged.
export default function GlbModel({ url }) {
  const { scene } = useGLTF(url);

  const normalised = useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const scale = 3.5 / Math.max(size.x, size.y, size.z, 0.001);
    clone.scale.setScalar(scale);
    const scaledBox = new THREE.Box3().setFromObject(clone);
    const center = scaledBox.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -scaledBox.min.y, -center.z);
    clone.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return clone;
  }, [scene]);

  return <primitive object={normalised} />;
}
