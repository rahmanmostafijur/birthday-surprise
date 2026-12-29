'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Mesh,
  Points,
  ShaderMaterial,
} from 'three';
import { experience } from '@/lib/store';
import { BUDGET } from '@/lib/device';

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragment = /* glsl */ `
  uniform float uTime;
  varying vec3 vDir;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 navy = vec3(0.045, 0.06, 0.13);
    vec3 plum = vec3(0.085, 0.045, 0.12);
    vec3 rose = vec3(0.32, 0.11, 0.17);
    vec3 col = mix(plum, navy, smoothstep(0.02, 0.65, h));
    // Warm rose haze hugging the horizon, like distant city glow.
    col += rose * pow(max(0.0, 1.0 - abs(h - 0.02)), 14.0) * 0.32;
    // Soft nebula drifting through the upper sky.
    float n = fbm(d * 2.4 + vec3(uTime * 0.004, 0.0, 0.0));
    col += vec3(0.16, 0.06, 0.2) * smoothstep(0.45, 0.85, n) * smoothstep(-0.05, 0.5, h) * 0.8;
    // Deep night: a pale sky washes the contrast out of everything in front of it.
    gl_FragColor = vec4(col * 0.5, 1.0);
    #include <colorspace_fragment>
  }
`;

const starVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSeed;
  attribute float aSize;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed * 2.2) + aSeed * 50.0);
    vAlpha = tw * smoothstep(-0.15, 0.25, normalize(position).y);
    gl_PointSize = aSize * uPixelRatio;
  }
`;

const starFragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.85), a * a * vAlpha);
  }
`;

function buildStars(count: number): BufferGeometry {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const size = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const th = Math.random() * Math.PI * 2;
    const y = Math.abs(u) * 0.95 + 0.02;
    const r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(th) * r * 320, y * 320, Math.sin(th) * r * 320], i * 3);
    seed[i] = Math.random();
    size[i] = Math.random() < 0.06 ? 3.2 + Math.random() * 1.6 : 1 + Math.random() * 1.6;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new BufferAttribute(seed, 1));
  g.setAttribute('aSize', new BufferAttribute(size, 1));
  return g;
}

/** Sky dome + twinkling stars. Both follow the camera so they read as infinitely far. */
export function Sky() {
  const dome = useRef<Mesh>(null);
  const stars = useRef<Points>(null);
  const gl = useThree((s) => s.gl);

  const { skyMat, starMat, starGeo } = useMemo(() => {
    const skyMat = new ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms: { uTime: { value: 0 } },
      side: BackSide,
      depthWrite: false,
      fog: false,
    });
    const starMat = new ShaderMaterial({
      vertexShader: starVertex,
      fragmentShader: starFragment,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
    });
    const starGeo = buildStars(BUDGET[experience.quality].stars);
    return { skyMat, starMat, starGeo };
  }, []);

  useEffect(() => () => {
    skyMat.dispose();
    starMat.dispose();
    starGeo.dispose();
  }, [skyMat, starMat, starGeo]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    skyMat.uniforms.uTime.value = t;
    starMat.uniforms.uTime.value = t * experience.motion;
    starMat.uniforms.uPixelRatio.value = gl.getPixelRatio();
    dome.current?.position.copy(state.camera.position);
    stars.current?.position.copy(state.camera.position);
  });

  return (
    <>
      <mesh ref={dome} material={skyMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[400, 48, 24]} />
      </mesh>
      <points ref={stars} geometry={starGeo} material={starMat} renderOrder={-9} frustumCulled={false} />
    </>
  );
}
