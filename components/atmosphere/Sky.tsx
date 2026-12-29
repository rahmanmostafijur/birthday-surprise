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
  Vector3,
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
  uniform float uDeep;
  uniform vec3 uMoon;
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
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
    return v;
  }
  /** Skyline of distant hills, as a height above the horizon for a compass direction. */
  float hills(vec2 dir, float scale, float seed) {
    vec3 q = vec3(dir * scale, seed);
    return noise(q) * 0.6 + noise(q * 2.3) * 0.28 + noise(q * 5.1) * 0.12;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;

    // Midnight overhead, plum lower down, a breath of rose gold where the sun has gone.
    vec3 zenith = vec3(0.008, 0.012, 0.034);
    vec3 navy = vec3(0.016, 0.023, 0.06);
    vec3 plum = vec3(0.05, 0.026, 0.07);
    vec3 col = mix(plum, navy, smoothstep(0.02, 0.34, h));
    col = mix(col, zenith, smoothstep(0.3, 0.95, h));
    float dusk = 0.55 + 0.45 * d.x;
    col += vec3(0.2, 0.075, 0.07) * exp(-max(h, 0.0) * 13.0) * (0.35 + 0.65 * dusk) * (1.0 - uDeep * 0.6);

    // The moon, its halo, and the clouds it lights from behind.
    float toMoon = dot(d, uMoon);
    float away = acos(clamp(toMoon, -1.0, 1.0));
    float lit = exp(-away * 3.2);
    vec3 moonlight = vec3(1.0, 0.86, 0.72);
    vec3 cp = vec3(d.xz / (max(h, 0.0) + 0.22), uTime * 0.006);
    float cloud = smoothstep(0.46, 0.8, fbm(vec3(cp.x * 0.9 + uTime * 0.004, cp.y * 1.7, cp.z)));
    cloud *= smoothstep(0.02, 0.16, h) * (1.0 - smoothstep(0.5, 0.95, h)) * (1.0 - uDeep * 0.75);
    vec3 cloudCol = mix(vec3(0.03, 0.026, 0.06), moonlight * 0.3, lit);

    float disc = smoothstep(0.034, 0.0322, away) * (1.0 - uDeep);
    float seas = noise(d * 70.0) * 0.55 + noise(d * 150.0) * 0.3 + noise(d * 330.0) * 0.15;
    vec3 face = vec3(1.0, 0.83, 0.62) * (0.66 + 0.5 * smoothstep(0.32, 0.62, seas)) * (0.7 + 0.3 * smoothstep(0.034, 0.006, away));
    col += moonlight * (exp(-away * 16.0) * 0.16 + exp(-away * 5.0) * 0.035) * (1.0 - uDeep);
    col = mix(col, face * 0.98, disc);
    col = mix(col, cloudCol, cloud * 0.72);

    // A band of star dust, brightest in the constellation's sky.
    vec3 across = normalize(vec3(0.42, 0.62, 0.66));
    float off = dot(d, across);
    float band = exp(-off * off * 16.0);
    float dust = fbm(d * 5.0 + 3.0);
    col += (vec3(0.1, 0.055, 0.11) * dust + vec3(0.14, 0.09, 0.06) * dust * dust) * band
      * smoothstep(0.05, 0.4, h) * (0.4 + uDeep * 1.5);

    // Two ranges of hills, the nearer one darker, with mist settled between them.
    vec2 dir = normalize(d.xz + vec2(1e-5));
    float far = 0.012 + hills(dir, 3.1, 1.7) * 0.075;
    float near = -0.012 + hills(dir, 4.3, 8.2) * 0.058;
    float edge = 0.0022;
    vec3 mist = vec3(0.085, 0.045, 0.07) + moonlight * lit * 0.05;
    vec3 farCol = mix(mist * 0.8, vec3(0.026, 0.021, 0.05), smoothstep(-0.03, 0.06, h));
    vec3 nearCol = mix(mist * 0.62, vec3(0.011, 0.011, 0.027), smoothstep(-0.045, 0.03, h));
    col = mix(col, farCol, smoothstep(far + edge, far - edge, h));
    col = mix(col, nearCol, smoothstep(near + edge, near - edge, h));

    // Dither away the banding that smooth dark gradients show on 8-bit screens.
    col += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) * 0.0032;
    gl_FragColor = vec4(max(col, 0.0), 1.0);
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
    float tw = 0.62 + 0.38 * sin(uTime * (0.6 + aSeed * 2.2) + aSeed * 50.0);
    vAlpha = tw * smoothstep(0.05, 0.3, normalize(position).y);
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

/** Where the moon hangs: clear of the headline on wide and on tall screens. */
const MOON_WIDE = new Vector3(-0.5, 0.17, -0.94).normalize();
const MOON_TALL = new Vector3(0.155, 0.306, -1).normalize();

/** Sky dome + twinkling stars. Both follow the camera so they read as infinitely far. */
export function Sky() {
  const dome = useRef<Mesh>(null);
  const stars = useRef<Points>(null);
  const gl = useThree((s) => s.gl);

  const { skyMat, starMat, starGeo } = useMemo(() => {
    const skyMat = new ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms: { uTime: { value: 0 }, uDeep: { value: 0 }, uMoon: { value: MOON_WIDE.clone() } },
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
    skyMat.uniforms.uTime.value = t * experience.motion;
    skyMat.uniforms.uDeep.value = experience.constellation.active ? 1 : 0;
    skyMat.uniforms.uMoon.value.copy(experience.isPortrait ? MOON_TALL : MOON_WIDE);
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
