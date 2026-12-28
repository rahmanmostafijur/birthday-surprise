'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  ShaderMaterial,
  Vector3,
} from 'three';
import { FRAME_H, FRAME_W, FloatingPhotoFrame } from '@/components/objects/FloatingPhotoFrame';
import { HiddenKey } from '@/components/objects/GoldenKey';

/** The memory whose frame hides a golden key. */
const KEY_MEMORY = 2;
import { birthdayConfig } from '@/config/birthday';
import { getWorld } from '@/lib/world';
import { memoryFocus } from '@/lib/timeline';
import { experience } from '@/lib/store';

const PATH_Y = -1.7;
const PATH_WIDTH = 1.8;
const UP = new Vector3(0, 1, 0);

const pathVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const pathFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    float edge = abs(vUv.x - 0.5) * 2.0;
    vec3 base = vec3(0.16, 0.06, 0.1) * (1.0 - edge) * 0.6;
    float rim = smoothstep(0.86, 0.97, edge) * smoothstep(1.0, 0.97, edge);
    // Light pooling down the centre, drifting forward like a lantern glow.
    float centre = smoothstep(0.55, 0.0, edge) * (0.5 + 0.5 * sin(vUv.y * 0.9 - uTime * 0.8));
    float sparkle = step(0.985, fract(sin(floor(vUv.y * 22.0) * 12.9898 + floor(vUv.x * 18.0) * 78.233) * 43758.5453));
    vec3 col = base + vec3(1.0, 0.72, 0.38) * (rim * 1.8 + centre * 0.12 + sparkle * 0.6);
    float fade = 1.0 - smoothstep(18.0, 42.0, vDepth);
    gl_FragColor = vec4(col * fade, 1.0);
  }
`;

function buildPath(curve: CatmullRomCurve3, samples = 220): BufferGeometry {
  const pos = new Float32Array((samples + 1) * 2 * 3);
  const uv = new Float32Array((samples + 1) * 2 * 2);
  const index: number[] = [];
  const length = curve.getLength();
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = curve.getPointAt(t);
    const n = new Vector3().crossVectors(curve.getTangentAt(t), UP).normalize().multiplyScalar(PATH_WIDTH / 2);
    pos.set([p.x - n.x, PATH_Y, p.z - n.z, p.x + n.x, PATH_Y, p.z + n.z], i * 6);
    uv.set([0, t * length * 0.25, 1, t * length * 0.25], i * 4);
    if (i < samples) {
      const a = i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Floating lantern orbs lining both sides of the path. */
function Lanterns({ curve }: { curve: CatmullRomCurve3 }) {
  const ref = useRef<InstancedMesh>(null);
  const spots = useMemo(() => {
    const list: Vector3[] = [];
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = curve.getPointAt(t);
      const side = new Vector3().crossVectors(curve.getTangentAt(t), UP).normalize();
      list.push(p.clone().addScaledVector(side, PATH_WIDTH / 2 + 0.35).setY(PATH_Y + 0.35));
      list.push(p.clone().addScaledVector(side, -(PATH_WIDTH / 2 + 0.35)).setY(PATH_Y + 0.35));
    }
    return list;
  }, [curve]);
  const material = useMemo(() => new MeshBasicMaterial({ color: new Color('#ffcb83').multiplyScalar(2.4), toneMapped: false }), []);
  useEffect(() => () => material.dispose(), [material]);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new Object3D();
    spots.forEach((s, i) => {
      d.position.copy(s);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [spots]);

  useFrame((state) => {
    const m = ref.current;
    if (!m) return;
    const t = state.clock.elapsedTime * experience.motion;
    m.position.y = Math.sin(t * 0.9) * 0.05;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, material, spots.length]}>
      <sphereGeometry args={[0.05, 12, 8]} />
    </instancedMesh>
  );
}

/** Smaller out-of-focus photos floating further from the path for depth. */
function useDecorFrames(curve: CatmullRomCurve3, count: number) {
  return useMemo(() => {
    const list: { position: Vector3; faceTarget: Vector3; scale: number; tilt: number; image: number }[] = [];
    for (let i = 0; i < count; i++) {
      const t = 0.06 + (i / count) * 0.9;
      const p = curve.getPointAt(t);
      const n = new Vector3().crossVectors(curve.getTangentAt(t), UP).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const position = p.clone().addScaledVector(n, side * (4.6 + (i % 3) * 1.4)).setY(-0.4 + ((i * 7) % 5) * 0.8);
      const faceTarget = p.clone().addScaledVector(curve.getTangentAt(t), 6).setY(position.y);
      list.push({ position, faceTarget, scale: 0.45 + (i % 3) * 0.12, tilt: ((i % 5) - 2) * 0.06, image: i });
    }
    return list;
  }, [curve, count]);
}

/** Chapter 3: a glowing path through floating memories. */
export function OurStoryScene() {
  const portrait = experience.isPortrait;
  const world = getWorld(portrait);
  const memories = birthdayConfig.story.memories;
  const textures = useTexture(memories.map((m) => m.image));

  const { pathGeo, pathMat } = useMemo(() => ({
    pathGeo: buildPath(world.storyCurve),
    pathMat: new ShaderMaterial({
      vertexShader: pathVertex, fragmentShader: pathFragment, uniforms: { uTime: { value: 0 } },
      transparent: true, depthWrite: false, blending: AdditiveBlending,
    }),
  }), [world]);
  useEffect(() => () => {
    pathGeo.dispose();
    pathMat.dispose();
  }, [pathGeo, pathMat]);

  const decor = useDecorFrames(world.storyCurve, experience.quality === 'high' ? 10 : 6);

  // Tuck the key just behind the outer top corner of the third memory's frame.
  const { keySpot, keyTurn } = useMemo(() => {
    const m = world.memories[KEY_MEMORY];
    const facing = m.faceTarget.clone().sub(m.position).setY(0).normalize();
    const side = new Vector3().crossVectors(UP, facing).normalize();
    const p = m.position.clone()
      .addScaledVector(side, -m.side * (FRAME_W / 2 + 0.06))
      .addScaledVector(UP, FRAME_H / 2 - 0.3)
      .addScaledVector(facing, -0.1);
    return { keySpot: [p.x, p.y, p.z] as [number, number, number], keyTurn: Math.atan2(facing.x, facing.z) };
  }, [world]);

  useFrame((state) => {
    pathMat.uniforms.uTime.value = state.clock.elapsedTime * experience.motion;
  });

  return (
    <group>
      <mesh geometry={pathGeo} material={pathMat} />
      <Lanterns curve={world.storyCurve} />

      {world.memories.map((m, i) => {
        const memory = memories[i];
        if (!memory) return null;
        return (
          <FloatingPhotoFrame
            key={memory.id}
            texture={textures[i]}
            position={m.position}
            faceTarget={m.faceTarget}
            date={memory.date}
            title={memory.title}
            tilt={m.side * 0.05}
            seed={i * 1.7}
            getFocus={() => {
              const f = memoryFocus(experience.progress);
              return f.index === i ? f.strength : 0;
            }}
          />
        );
      })}

      {/* Hidden key 3: peeking out from behind the top corner of the third photograph. */}
      <HiddenKey id="story" position={keySpot} rotation={[0, keyTurn, -0.5]} scale={0.3} />

      {decor.map((d, i) => (
        <FloatingPhotoFrame
          key={`decor-${i}`}
          texture={textures[d.image % textures.length]}
          position={d.position}
          faceTarget={d.faceTarget}
          scale={d.scale}
          tilt={d.tilt}
          seed={i * 3.1}
        />
      ))}
    </group>
  );
}
