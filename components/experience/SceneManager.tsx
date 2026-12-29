'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Group, HalfFloatType, WebGLRenderTarget, type Camera, type Object3D, type Scene, type WebGLRenderer } from 'three';
import { Sky } from '@/components/atmosphere/Sky';
import { Bokeh, Fireflies, GoldenDust } from '@/components/atmosphere/Particles';
import { RosePetals } from '@/components/atmosphere/RosePetals';
import { FlameClock } from '@/components/objects/Candle';
import { IntroScene } from '@/components/scenes/IntroScene';
import { BirthdayRevealScene } from '@/components/scenes/BirthdayRevealScene';
import { OurStoryScene } from '@/components/scenes/OurStoryScene';
import { Lake } from '@/components/scenes/StoryLake';
import { ReasonsScene } from '@/components/scenes/ReasonsScene';
import { FinaleScene } from '@/components/scenes/FinaleScene';
import { ConstellationScene } from '@/components/scenes/ConstellationScene';
import { SecretScene } from '@/components/scenes/SecretScene';
import { CameraRig } from './CameraRig';
import { LightRig } from './LightRig';
import { ScreenAnchor } from './ScreenAnchor';
import { CandleProjector } from './CandleProjector';
import { KeyProjector } from './KeyProjector';
import { UNMIRRORED_LAYER } from '@/lib/layers';
import { isSceneActive, type SceneKey } from '@/lib/timeline';
import { experience, isAway } from '@/lib/store';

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
      ref.current.visible = !compiled || (!isAway() && isSceneActive(experience.progress, scene, 0.012));
    }
  });
  return <group ref={ref}>{children}</group>;
}

/** A place outside the five chapters: rendered only while its sequence is playing. */
function AwayGroup({ place, children }: { place: 'secret' | 'constellation'; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.visible = !compiled || experience[place].active;
  });
  return <group ref={ref}>{children}</group>;
}

/**
 * Draws every object once, hidden and off-screen ones included, behind the
 * loader. Some drivers (Chrome's Direct3D backend on Windows) finish preparing
 * an object's shaders only on its first real draw, which otherwise stalls each
 * chapter's first appearance on screen.
 */
function warmUp(gl: WebGLRenderer, scene: Scene, camera: Camera): void {
  const culled: Object3D[] = [];
  const hidden: Object3D[] = [];
  scene.traverse((object) => {
    if (object.frustumCulled) culled.push(object);
    if (!object.visible) hidden.push(object);
  });
  culled.forEach((object) => { object.frustumCulled = false; });
  hidden.forEach((object) => { object.visible = true; });
  try {
    gl.render(scene, camera);
  } finally {
    culled.forEach((object) => { object.frustumCulled = true; });
    hidden.forEach((object) => { object.visible = false; });
  }
}

/** Compiles every shader once up-front so chapter changes never stutter. */
function Precompile({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let cancelled = false;
    camera.layers.enable(UNMIRRORED_LAYER);
    // Frames are drawn into the post-processing buffer, not the canvas, and that
    // changes every shader's output code. Warming up in a buffer of the same kind
    // prepares the shaders that are really used, instead of a second set.
    const target = new WebGLRenderTarget(16, 16, { type: HalfFloatType });
    const inTarget = <T,>(work: () => T): T => {
      const previous = gl.getRenderTarget();
      gl.setRenderTarget(target);
      try {
        return work();
      } finally {
        gl.setRenderTarget(previous);
      }
    };
    inTarget(() => gl.compileAsync(scene, camera))
      // A failed warm-up only means the first frames may stutter.
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) {
          inTarget(() => warmUp(gl, scene, camera));
          compiled = true;
          onReady();
        }
        target.dispose();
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
      {/* A night studio: cool navy surroundings, so warm highlights read as gold rather than orange. */}
      <color attach="background" args={['#10121f']} />
      <Lightformer form="rect" intensity={2.6} color="#ffe0bc" position={[0, 5, -6]} scale={[10, 2, 1]} />
      <Lightformer form="rect" intensity={1.5} color="#8f9ad8" position={[-6, 1.5, 2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
      <Lightformer form="rect" intensity={2.6} color="#ffd29a" position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
      <Lightformer form="rect" intensity={2.2} color="#fff2e0" position={[0, 4, 6]} rotation-x={-Math.PI / 5} scale={[7, 1.6, 1]} />
      <Lightformer form="rect" intensity={1.3} color="#ffc9a0" position={[0, -0.6, 7]} scale={[10, 0.7, 1]} />
      <Lightformer form="circle" intensity={0.9} color="#8a4a52" position={[0, -5, 0]} rotation-x={Math.PI / 2} scale={10} />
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
      <CandleProjector />
      <FlameClock />

      <Sky />
      <Bokeh />
      <GoldenDust />
      <Fireflies />
      <RosePetals />

      <Lake />
      <SceneGroup scene="intro"><IntroScene /></SceneGroup>
      <SceneGroup scene="reveal"><BirthdayRevealScene /></SceneGroup>
      <SceneGroup scene="story"><OurStoryScene key={String(portrait)} /></SceneGroup>
      <SceneGroup scene="reasons"><ReasonsScene key={String(portrait)} /></SceneGroup>
      <SceneGroup scene="finale"><FinaleScene /></SceneGroup>
      <AwayGroup place="constellation"><ConstellationScene portrait={portrait} /></AwayGroup>
      <AwayGroup place="secret"><SecretScene /></AwayGroup>

      <Precompile onReady={onReady} />
    </>
  );
}
