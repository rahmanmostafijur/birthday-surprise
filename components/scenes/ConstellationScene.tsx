'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  MathUtils,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type Camera,
} from 'three';
import {
  CONSTELLATION_CAMERA,
  CONSTELLATION_DISTANCE,
  CONSTELLATION_PITCH,
  STAR_ANGLES,
  STAR_HOMES,
  buildPath,
  constellationButtons,
  staggered,
  starPosition,
} from '@/lib/constellation';
import { heartPoint } from '@/lib/geometry/heart';
import { mulberry32 } from '@/lib/noise';
import { experience } from '@/lib/store';
import { easeInOutCubic, easeOutCubic } from '@/lib/timeline';

/** Size of the heart in world units, and where it moves while a memory is open. */
const LAYOUT = {
  landscape: { scale: 2.25, y: -0.15, asideX: -2.55, asideY: -0.1, asideScale: 0.86 },
  portrait: { scale: 1.6, y: 0.15, asideX: 0, asideY: 2.0, asideScale: 0.72 },
} as const;
const LINE_WIDTH = 0.16;
const STAR_SIZE = 1.5;
const DUST = { high: 900, low: 420 } as const;

const flatVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

/** A bright point with a soft halo and four fine rays, as a lens sees a star. */
const starFragment = /* glsl */ `
  uniform float uLight;
  uniform float uFocus;
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float twinkle = 0.88 + 0.12 * sin(uTime * 2.1 + uSeed * 9.0);
    float core = exp(-r * r * 620.0) * 3.2;
    float halo = exp(-r * 8.5) * (0.55 + uFocus * 0.5);
    float reach = mix(9.0, 5.5, uFocus) / twinkle;
    float rays = exp(-abs(p.x) * 95.0) * exp(-abs(p.y) * reach) + exp(-abs(p.y) * 95.0) * exp(-abs(p.x) * reach);
    vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.7071;
    rays += 0.35 * (exp(-abs(q.x) * 110.0) * exp(-abs(q.y) * 17.0) + exp(-abs(q.y) * 110.0) * exp(-abs(q.x) * 17.0));
    vec3 col = vec3(1.0, 0.66, 0.3) * halo + vec3(1.0, 0.84, 0.58) * rays * 1.5 + vec3(1.0, 0.95, 0.86) * core;
    col *= smoothstep(1.0, 0.7, r) * uLight * twinkle;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const lineFragment = /* glsl */ `
  uniform float uLink;
  uniform float uHeart;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float drawn = smoothstep(uLink + 0.004, uLink - 0.004, vUv.x) * step(0.001, uLink);
    float d = abs(vUv.y - 0.5) * 2.0;
    float thread = exp(-d * d * 260.0) * 1.15 + exp(-d * 6.0) * 0.16;
    // The tip that is still being drawn burns brighter, then light keeps running round the heart.
    float ahead = (vUv.x - uLink) * 34.0;
    float tip = exp(-ahead * ahead) * step(uLink, 0.999) * 3.0;
    float run = pow(0.5 + 0.5 * sin((vUv.x * 2.0 - uTime * 0.09) * 6.2832), 14.0) * uHeart * 1.3;
    vec3 col = mix(vec3(1.0, 0.6, 0.28), vec3(1.0, 0.86, 0.62), exp(-d * d * 60.0));
    gl_FragColor = vec4(col * thread * (0.75 + tip + run) * drawn * (1.0 - d * d), 1.0);
  }
`;

const dustVertex = /* glsl */ `
  uniform float uLink;
  uniform float uHeart;
  uniform float uTime;
  uniform float uPixelRatio;
  /** x: when it lights up along the line (or 2 for the heart's interior), y: seed, z: size. */
  attribute vec3 aStar;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float inside = step(1.5, aStar.x);
    p.xy += inside * vec2(sin(uTime * 0.21 + aStar.y * 40.0), cos(uTime * 0.17 + aStar.y * 57.0)) * 0.018;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float lit = mix(smoothstep(aStar.x - 0.002, aStar.x + 0.03, uLink), uHeart, inside);
    float twinkle = 0.6 + 0.4 * sin(uTime * (0.7 + aStar.y * 1.8) + aStar.y * 60.0);
    vAlpha = lit * twinkle * mix(1.0, 0.62, inside);
    gl_PointSize = aStar.z * uPixelRatio * (10.0 / -mv.z);
  }
`;
const dustFragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vec3(1.0, 0.8, 0.54) * 1.35 * a * a * vAlpha, 1.0);
  }
`;

const emberFragment = /* glsl */ `
  uniform float uLight;
  varying vec2 vUv;
  void main() {
    float r = length((vUv - vec2(0.5, 0.53)) * 2.0);
    float glow = exp(-r * r * 5.5) * smoothstep(1.0, 0.6, r);
    gl_FragColor = vec4(mix(vec3(0.62, 0.14, 0.2), vec3(1.0, 0.56, 0.36), exp(-r * r * 26.0)) * glow * uLight, 1.0);
  }
`;

/** A flat strip along the outline; `uv.x` runs with the line so it can be drawn in. */
function lineGeometry(): BufferGeometry {
  const path = buildPath();
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = (-(b.y - a.y) / length) * (LINE_WIDTH / 2);
    const ny = ((b.x - a.x) / length) * (LINE_WIDTH / 2);
    const base = i * 4;
    position.push(a.x + nx, a.y + ny, 0, a.x - nx, a.y - ny, 0, b.x + nx, b.y + ny, 0, b.x - nx, b.y - ny, 0);
    uv.push(a.at, 1, a.at, 0, b.at, 1, b.at, 0);
    index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** The small stars on the line, and the star dust that fills the finished heart. */
function dustGeometry(count: number): BufferGeometry {
  const rnd = mulberry32(11);
  const joints = buildPath().filter((p) => p.star === null).map((p) => ({ x: p.x, y: p.y, z: 0, at: p.at, size: 11 }));
  const inside = Array.from({ length: count }, () => {
    // More dust near the outline than in the middle, so the message stays readable.
    const edge = heartPoint(rnd() * Math.PI * 2, 0.95 * Math.sqrt(0.16 + 0.84 * rnd()));
    return { x: edge.x, y: edge.y, z: (rnd() - 0.5) * 0.35, at: 2, size: rnd() < 0.08 ? 7 : 2 + rnd() * 2.6 };
  });
  const all = [...joints, ...inside];
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(all.flatMap((s) => [s.x, s.y, s.z])), 3));
  g.setAttribute('aStar', new BufferAttribute(new Float32Array(all.flatMap((s) => [s.at, rnd(), s.size])), 3));
  return g;
}

const additive = { transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending } as const;

function createResources() {
  const star = () => new ShaderMaterial({
    vertexShader: flatVertex, fragmentShader: starFragment, ...additive,
    uniforms: { uLight: { value: 0 }, uFocus: { value: 0 }, uTime: { value: 0 }, uSeed: { value: 0 } },
  });
  const quality = experience.quality;
  return {
    plane: new PlaneGeometry(1, 1),
    line: lineGeometry(),
    dust: dustGeometry(DUST[quality]),
    stars: STAR_ANGLES.map(star),
    lineMat: new ShaderMaterial({
      vertexShader: flatVertex, fragmentShader: lineFragment, side: 2, ...additive,
      uniforms: { uLink: { value: 0 }, uHeart: { value: 0 }, uTime: { value: 0 } },
    }),
    dustMat: new ShaderMaterial({
      vertexShader: dustVertex, fragmentShader: dustFragment, ...additive,
      uniforms: { uLink: { value: 0 }, uHeart: { value: 0 }, uTime: { value: 0 }, uPixelRatio: { value: 1 } },
    }),
    ember: new ShaderMaterial({
      vertexShader: flatVertex, fragmentShader: emberFragment, ...additive, uniforms: { uLight: { value: 0 } },
    }),
  };
}

/** Moves a DOM element over a point of the scene. */
function pin(el: HTMLElement | null | undefined, point: Vector3, camera: Camera, width: number, height: number): void {
  if (!el) return;
  point.project(camera);
  el.style.transform = `translate3d(${((point.x * 0.5 + 0.5) * width).toFixed(1)}px, ${((0.5 - point.y * 0.5) * height).toFixed(1)}px, 0) translate(-50%, -50%)`;
}

/** Two soft beats, then a rest. */
const heartbeat = (t: number): number => {
  const c = (t * 0.62) % 1;
  return Math.exp(-((c - 0.12) ** 2) * 260) + 0.6 * Math.exp(-((c - 0.3) ** 2) * 260);
};

/** The reward for all five keys: one star per chapter, joined into a heart in the night sky. */
export function ConstellationScene({ portrait }: { portrait: boolean }) {
  const heart = useRef<Group>(null);
  const stars = useRef<(Mesh | null)[]>([]);
  const focus = useRef<number[]>(STAR_ANGLES.map(() => 0));
  const point = useMemo(() => new Vector3(), []);
  const res = useMemo(createResources, []);
  const layout = portrait ? LAYOUT.portrait : LAYOUT.landscape;

  useEffect(() => () => {
    const { stars: starMats, ...rest } = res;
    starMats.forEach((m) => m.dispose());
    Object.values(rest).forEach((r) => r.dispose());
  }, [res]);

  useFrame((state, delta) => {
    const c = experience.constellation;
    const group = heart.current;
    if (!c.active || !group) return;
    const t = state.clock.elapsedTime * Math.max(0.3, experience.motion);
    const aside = easeInOutCubic(c.aside);
    const beat = heartbeat(t) * c.heart * experience.motion;

    group.position.set(layout.asideX * aside, layout.y + layout.asideY * aside, -CONSTELLATION_DISTANCE);
    group.scale.setScalar(layout.scale * MathUtils.lerp(1, layout.asideScale, aside) * (1 + beat * 0.012));

    const ease = 1 - Math.exp(-delta * 7);
    res.stars.forEach((material, i) => {
      const mesh = stars.current[i];
      if (!mesh) return;
      const born = easeOutCubic(staggered(c.rise, i, 0.6));
      const p = starPosition(i, easeInOutCubic(staggered(c.gather, i, 0.35)));
      mesh.position.set(p.x, p.y - (1 - born) * 0.16, 0.01);
      focus.current[i] += ((c.focus === i ? 1 : 0) - focus.current[i]) * ease;
      mesh.scale.setScalar((STAR_SIZE / layout.scale) * (0.6 + born * 0.4 + focus.current[i] * 0.45));
      material.uniforms.uLight.value = born * (1 + beat * 0.2);
      material.uniforms.uFocus.value = focus.current[i];
      material.uniforms.uTime.value = t;
      material.uniforms.uSeed.value = i;
    });
    for (const m of [res.lineMat, res.dustMat]) {
      m.uniforms.uLink.value = c.link;
      m.uniforms.uHeart.value = c.heart;
      m.uniforms.uTime.value = t;
    }
    res.dustMat.uniforms.uPixelRatio.value = state.gl.getPixelRatio();
    res.ember.uniforms.uLight.value = c.heart * (0.2 + beat * 0.08);

    group.updateWorldMatrix(true, false);
    STAR_HOMES.forEach((home, i) => {
      pin(constellationButtons.stars.get(i), group.localToWorld(point.set(home.x, home.y, 0)), state.camera, state.size.width, state.size.height);
    });
    pin(constellationButtons.centre, group.localToWorld(point.set(0, 0.08, 0)), state.camera, state.size.width, state.size.height);
  });

  return (
    // The heart hangs up in the sky, square to the camera's gaze.
    <group position={[...CONSTELLATION_CAMERA]} rotation={[CONSTELLATION_PITCH, 0, 0]}>
      <group ref={heart} position={[0, 0, -CONSTELLATION_DISTANCE]}>
        <mesh geometry={res.plane} material={res.ember} scale={2.6} frustumCulled={false} />
        <mesh geometry={res.line} material={res.lineMat} frustumCulled={false} />
        <points geometry={res.dust} material={res.dustMat} frustumCulled={false} />
        {res.stars.map((material, i) => (
          <mesh key={i} ref={(el) => { stars.current[i] = el; }} geometry={res.plane} material={material} frustumCulled={false} />
        ))}
      </group>
    </group>
  );
}
