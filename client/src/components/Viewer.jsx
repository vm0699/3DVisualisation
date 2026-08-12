import { Suspense, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, ContactShadows, Html } from '@react-three/drei';
import * as THREE from 'three';
import PhotoBuilding from './PhotoBuilding.jsx';
import GlbModel from './GlbModel.jsx';

const TARGET = new THREE.Vector3(0, 1.4, 0);

const VIEWS = {
  front: [0, 2.2, 11],
  back: [0, 2.2, -11],
  left: [-11, 2.2, 0],
  right: [11, 2.2, 0],
  top: [0, 15, 0.01],
  iso: [7.5, 6, 7.5],
};

// Smoothly flies the camera to a requested position. `command` is a ref:
// { pos: Vector3 } set by the toolbar, consumed here.
function CameraPilot({ command, controlsRef }) {
  const { camera } = useThree();
  const flight = useRef(null);

  useFrame((_, delta) => {
    if (command.current) {
      flight.current = { to: command.current.pos.clone() };
      command.current = null;
    }
    const f = flight.current;
    if (!f) return;
    const k = 1 - Math.pow(0.0001, delta); // exponential ease
    camera.position.lerp(f.to, k);
    controlsRef.current?.target.lerp(TARGET, k);
    controlsRef.current?.update();
    if (camera.position.distanceTo(f.to) < 0.05) flight.current = null;
  });
  return null;
}

// Coloured uplights for night mode. The spotlight targets must live in the
// scene graph for the lights to aim correctly.
function DecorationLights({ accent }) {
  const t1 = useRef(null);
  const t2 = useRef(null);
  const [ready, setReady] = useState(false);
  return (
    <>
      <object3D ref={(o) => { t1.current = o; if (o && !ready) setReady(true); }} position={[0, 1.5, 0]} />
      <object3D ref={t2} position={[0, 1.5, 0]} />
      {ready && t1.current && t2.current && (
        <>
          <spotLight
            position={[6, 1.2, 8]}
            angle={0.55}
            penumbra={0.6}
            intensity={90}
            color={accent}
            target={t1.current}
          />
          <spotLight
            position={[-6, 1.2, 8]}
            angle={0.55}
            penumbra={0.6}
            intensity={70}
            color="#3aa0ff"
            target={t2.current}
          />
        </>
      )}
    </>
  );
}

function Loading() {
  return (
    <Html center>
      <div className="viewer-loading">Loading textures…</div>
    </Html>
  );
}

export default function Viewer({ model }) {
  const controlsRef = useRef(null);
  const canvasRef = useRef(null);
  const command = useRef(null);
  const [spin, setSpin] = useState(true);
  const [speed, setSpeed] = useState(1.5);
  const [night, setNight] = useState(false);
  const [accent, setAccent] = useState('#ff7a1a');

  const flyTo = (name) => {
    command.current = { pos: new THREE.Vector3(...VIEWS[name]) };
  };

  const zoom = (factor) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const cam = controls.object;
    const dir = cam.position.clone().sub(controls.target);
    const len = THREE.MathUtils.clamp(dir.length() * factor, 3, 40);
    command.current = { pos: controls.target.clone().add(dir.setLength(len)) };
  };

  const screenshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'savro-3d-view.png';
    a.click();
  };

  return (
    <div className={`viewer ${night ? 'viewer-night' : ''}`}>
      <Canvas
        shadows
        gl={{ preserveDrawingBuffer: true, antialias: true }}
        camera={{ position: VIEWS.iso, fov: 45 }}
        onCreated={({ gl }) => {
          canvasRef.current = gl.domElement;
        }}
      >
        <color attach="background" args={[night ? '#0b0d1a' : '#dfe9f2']} />
        <fog attach="fog" args={[night ? '#0b0d1a' : '#dfe9f2', 30, 70]} />

        {/* lighting: day = sun + sky, night = dim moon + decoration accents */}
        <ambientLight intensity={night ? 0.12 : 0.55} />
        <directionalLight
          position={[8, 12, 6]}
          intensity={night ? 0.15 : 1.4}
          color={night ? '#8899ff' : '#fff5e6'}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-15}
          shadow-camera-right={15}
          shadow-camera-top={15}
          shadow-camera-bottom={-15}
        />
        {night && <DecorationLights accent={accent} />}

        <Suspense fallback={<Loading />}>
          {model.type === 'photobox' ? (
            <PhotoBuilding textures={model.textures} />
          ) : (
            <GlbModel url={model.url} />
          )}
        </Suspense>

        {/* ground */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
          <circleGeometry args={[40, 64]} />
          <meshStandardMaterial color={night ? '#11131f' : '#c8cfd4'} roughness={1} />
        </mesh>
        <ContactShadows position={[0, 0, 0]} opacity={night ? 0.6 : 0.35} scale={25} blur={2.2} />

        <OrbitControls
          ref={controlsRef}
          target={TARGET.toArray()}
          autoRotate={spin}
          autoRotateSpeed={speed}
          enableDamping
          dampingFactor={0.08}
          minDistance={3}
          maxDistance={40}
          maxPolarAngle={Math.PI / 2 - 0.02}
        />
        <CameraPilot command={command} controlsRef={controlsRef} />
      </Canvas>

      <div className="viewer-toolbar">
        <div className="tool-group">
          <button className={spin ? 'on' : ''} onClick={() => setSpin(!spin)}>
            {spin ? '⏸ Spin' : '▶ Spin'}
          </button>
          <input
            type="range"
            min="0.3"
            max="6"
            step="0.1"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            title="Spin speed"
          />
        </div>
        <div className="tool-group">
          {['front', 'right', 'back', 'left', 'top', 'iso'].map((v) => (
            <button key={v} onClick={() => flyTo(v)}>
              {v === 'iso' ? '3D' : v[0].toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
        <div className="tool-group">
          <button onClick={() => zoom(0.75)} title="Zoom in">
            ＋
          </button>
          <button onClick={() => zoom(1.35)} title="Zoom out">
            －
          </button>
        </div>
        <div className="tool-group">
          <button className={night ? 'on' : ''} onClick={() => setNight(!night)}>
            {night ? '☀ Day' : '🌙 Night'}
          </button>
          {night && (
            <input
              type="color"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
              title="Decoration light colour"
            />
          )}
          <button onClick={screenshot} title="Save a PNG of the current view">
            📷
          </button>
        </div>
      </div>
    </div>
  );
}
