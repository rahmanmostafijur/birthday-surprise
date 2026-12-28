'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Group, type Camera, type Object3D, type Scene, type WebGLRenderer } from 'three';
import { Sky } from '@/components/atmosphere/Sky';
import { Bokeh, Fireflies, GoldenDust } from '@/components/atmosphere/Particles';
import { RosePetals } from '@/components/atmosphere/RosePetals';
import { FlameClock } from '@/components/objects/Candle';
import { IntroScene } from '@/components/scenes/IntroScene';
import { BirthdayRevealScene } from '@/components/scenes/BirthdayRevealScene';
import { OurStoryScene } from '@/components/scenes/OurStoryScene';
import { ReasonsScene } from '@/components/scenes/ReasonsScene';
import { FinaleScene } from '@/components/scenes/FinaleScene';
import { SecretScene } from '@/components/scenes/SecretScene';
import { CameraRig } from './CameraRig';
import { LightRig } from './LightRig';
import { ScreenAnchor } from './ScreenAnchor';
import { KeyProjector } from './KeyProjector';
import { isSceneActive, type SceneKey } from '@/lib/timeline';
import { experience } from '@/lib/store';

let compiled = false;

interface SceneGroupProps {
  scene: SceneKey;
  children: ReactNode;
}

/** Only renders a chapter while the scroll position is inside (or near) it. */
function SceneGroup({ scene, children }: SceneGroupProps) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (ref.current) {
      ref.current.visible = !compiled || (!experience.secret.active && isSceneActive(experience.progress, scene, 0.012));
    }
  });
  return <group ref={ref}>{children}</group>;
}

/** The secret chapter: rendered only while its sequence is playing. */
function SecretGroup({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.visible = !compiled || experience.secret.active;
  });
  return <group ref={ref}>{children}</group>;
}

/**
 * Draws every object once with culling off, behind the loader. Some drivers
 * (Chrome's Direct3D backend on Windows) finish preparing an object's shaders
 * only on its first real draw, which otherwise stalls each chapter's first
 * appearance on screen.
 */
function warmUp(gl: WebGLRenderer, scene: Scene, camera: Camera): void {
  const culled: Object3D[] = [];
  scene.traverse((object) => {
    if (!object.frustumCulled) return;
    object.frustumCulled = false;
    culled.push(object);
  });
  try {
    gl.render(scene, camera);
  } finally {
    for (const object of culled) object.frustumCulled = true;
  }
}

/** Compiles every shader once up-front so chapter changes never stutter. */
function Precompile({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let cancelled = false;
    gl.compileAsync(scene, camera)
      .catch(() => undefined)
      .finally(() => {
        if (cancelled) return;
        warmUp(gl, scene, camera);
        compiled = true;
        onReady();
      });
    return () => {
      cancelled = true;
    };
  }, [gl, scene, camera, onReady]);
  return null;
}

function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#120a18']} />
      <Lightformer form="rect" intensity={3} color="#ffd2a0" position={[0, 5, -6]} scale={[10, 2, 1]} />
      <Lightformer form="rect" intensity={2} color="#ff9fb0" position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
      <Lightformer form="rect" intensity={2.4} color="#ffcb83" position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
      <Lightformer form="ring" intensity={4} color="#fff0df" position={[0, 2, 6]} scale={3} />
      <Lightformer form="circle" intensity={1.2} color="#64243c" position={[0, -5, 0]} rotation-x={Math.PI / 2} scale={10} />
    </Environment>
  );
}

interface SceneManagerProps {
  onReady: () => void;
}

export function SceneManager({ onReady }: SceneManagerProps) {
  const size = useThree((s) => s.size);
  const portrait = size.width / size.height < 0.9;
  // Read synchronously by the chapters rendered below.
  experience.isPortrait = portrait;

  useEffect(() => () => {
    compiled = false;
  }, []);

  return (
    <>
      <Studio />
      <CameraRig portrait={portrait} />
      <LightRig portrait={portrait} />
      <ScreenAnchor />
      <KeyProjector />
      <FlameClock />

      <Sky />
      <Bokeh />
      <GoldenDust />
      <Fireflies />
      <RosePetals />

      <SceneGroup scene="intro"><IntroScene /></SceneGroup>
      <SceneGroup scene="reveal"><BirthdayRevealScene /></SceneGroup>
      <SceneGroup scene="story"><OurStoryScene key={String(portrait)} /></SceneGroup>
      <SceneGroup scene="reasons"><ReasonsScene key={String(portrait)} /></SceneGroup>
      <SceneGroup scene="finale"><FinaleScene /></SceneGroup>
      <SecretGroup><SecretScene /></SecretGroup>

      <Precompile onReady={onReady} />
    </>
  );
}
