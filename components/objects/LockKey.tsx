'use client';

import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  Euler,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
  type Camera,
} from 'three';
import { GoldenKeyModel, createKeyMaterial } from './GoldenKey';
import { getGlowTexture } from '@/lib/textures';
import { dispatchGate, gate, gateRefs, gateStore, type GatePhase } from '@/lib/gate';
import { experience } from '@/lib/store';

/* Where the key rests: just beside the heart's lower edge. */
const HOME_POSITION = new Vector3(1.42, -1.02, 0.65);
const HOME_ROTATION = new Euler(0.1, -0.4, -0.75);
const HOME_SCALE = 0.4;
const HELD_SCALE = 0.56;
const INSERT_SCALE = 0.52;
/** Slight backward lean while held; leans further as it nears the lock. */
const HELD_TILT = 0.18;
const NEAR_TILT = 0.55;
/** Key-local heights of the bow's centre (where it is held) and the shaft's tip. */
const BOW_Y = 0.34;
const TIP_Y = -0.67;
/** While dragged, the key floats this far in front of the keyhole. */
const DRAG_DEPTH = 0.7;
/** Tip-to-keyhole distance (world units, screen plane) that counts as "in the lock". */
const SNAP_RADIUS = 0.95;
/** Inserted pose: shaft pointing into the heart, tilted so the bow stays visible. */
const INSERT_TILT = Math.PI / 2 - 0.75;
const APPROACH_GAP = 0.15;
const PUSH_DEPTH = 0.25;
const INSERT_SECONDS = 2.2;
const RETURN_EPSILON = 0.02;
/** Size of the invisible touch target pinned over the key. */
const TARGET_PX = 96;
const GLINT_PERIOD = 3;

const HIDDEN_PHASES: readonly GatePhase[] = ['inserting', 'open'];

/** Exponential smoothing factor for a frame of length `delta`. */
const damp = (rate: number, delta: number): number => 1 - Math.exp(-rate * delta);
const segment = (a: number, from: number, to: number): number => MathUtils.clamp((a - from) / (to - from), 0, 1);
const easeInOut = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

interface Pose {
  position: Vector3;
  rotation: Euler;
  scale: number;
}

const tmp = {
  world: new Vector3(),
  hole: new Vector3(),
  tip: new Vector3(),
  target: new Vector3(),
  ndc: new Vector2(),
  plane: new Plane(new Vector3(0, 0, 1), 0),
  ray: new Raycaster(),
};

/** Moves the touch target over the key's bow, or hides it. */
function pinButton(key: Group, camera: Camera, width: number, height: number, show: boolean): void {
  const btn = gateRefs.button;
  if (!btn) return;
  let visible = show;
  if (visible) {
    const p = key.localToWorld(tmp.world.set(0, BOW_Y * 0.5, 0)).project(camera);
    const x = (p.x * 0.5 + 0.5) * width;
    const y = (-p.y * 0.5 + 0.5) * height;
    visible = p.z < 1 && x > 0 && x < width && y > 0 && y < height;
    if (visible) {
      btn.style.width = `${TARGET_PX}px`;
      btn.style.height = `${TARGET_PX}px`;
      btn.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }
  const value = visible ? 'visible' : 'hidden';
  if (btn.style.visibility !== value) btn.style.visibility = value;
}

/** Publishes the keyhole's screen position and drop radius for LockGate. */
function publishHole(hole: Object3D, camera: Camera, width: number, height: number): void {
  const centre = hole.getWorldPosition(tmp.world);
  const edge = tmp.tip.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(SNAP_RADIUS).add(centre).project(camera);
  centre.project(camera);
  gate.hole.x = (centre.x * 0.5 + 0.5) * width;
  gate.hole.y = (-centre.y * 0.5 + 0.5) * height;
  gate.hole.radius = centre.z < 1 ? Math.abs(edge.x - centre.x) * 0.5 * width : 0;
}

/**
 * The golden key on the landing page. It rests beside the heart lock until
 * Priya grabs it (via LockGate's touch target), follows her finger, and when
 * dropped on the keyhole slides in, turns, and dissolves into light. That
 * opens the rest of the journey.
 */
export function LockKey() {
  const phase = useSyncExternalStore(gateStore.subscribe, gateStore.get, gateStore.getServer);
  const root = useRef<Group>(null);
  const glint = useRef<Mesh>(null);
  const insertStart = useRef<{ time: number; pose: Pose } | null>(null);
  const size = useThree((s) => s.size);

  const res = useMemo(() => {
    const material = createKeyMaterial();
    const glintMat = new MeshBasicMaterial({
      map: getGlowTexture(), color: '#ffd8a0', transparent: true, opacity: 0,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    return { material, glintMat };
  }, []);

  useEffect(() => () => {
    res.material.dispose();
    res.glintMat.dispose();
  }, [res]);

  useFrame((state, delta) => {
    const key = root.current;
    if (!key || !key.parent) return;
    const t = state.clock.elapsedTime;
    const { camera } = state;
    const current = gate.phase;
    const hole = gateRefs.keyhole;
    if (hole) {
      publishHole(hole, camera, size.width, size.height);
      key.parent.worldToLocal(hole.getWorldPosition(tmp.hole));
    }

    if (current === 'dragging' && hole) followPointer(key, camera, delta);
    else if (current === 'inserting' && hole) animateInsert(key, t);
    else rest(key, t, delta, current === 'returning');

    if (current !== 'inserting') {
      const held = current === 'dragging' ? (gate.near ? 1.6 : 0.7) : 0;
      const cycle = t % GLINT_PERIOD;
      const shine = cycle < 0.6 ? Math.sin((cycle / 0.6) * Math.PI) : 0;
      const hover = gate.hover ? 1 : 0;
      res.material.emissiveIntensity = 0.3 + shine * 1.3 + hover * 1.2 + held;
      res.glintMat.opacity = shine * 0.8 + hover * 0.5 + held * 0.4;
      glint.current?.scale.setScalar(0.9 + shine * 0.6 + hover * 0.4 + held * 0.3);
    }

    const pinnable = !HIDDEN_PHASES.includes(current) && experience.progress < 0.02 && !experience.secret.active;
    pinButton(key, camera, size.width, size.height, pinnable);
  });

  /** Dragging: the key hangs from the pointer in a plane just in front of the lock. */
  function followPointer(key: Group, camera: Camera, delta: number): void {
    const parent = key.parent!;
    const holeWorld = parent.localToWorld(tmp.world.copy(tmp.hole));
    tmp.plane.constant = -(holeWorld.z + DRAG_DEPTH);
    tmp.ray.setFromCamera(tmp.ndc.set(gate.pointer.x, gate.pointer.y), camera);
    if (!tmp.ray.ray.intersectPlane(tmp.plane, tmp.target)) return;
    parent.worldToLocal(tmp.target);
    tmp.target.y -= BOW_Y * key.scale.x;

    const k = damp(18, delta);
    key.position.lerp(tmp.target, k);
    parent.worldToLocal(key.localToWorld(tmp.tip.set(0, TIP_Y, 0)));
    gate.near = Math.hypot(tmp.tip.x - tmp.hole.x, tmp.tip.y - tmp.hole.y) < SNAP_RADIUS;

    const sway = MathUtils.clamp((tmp.target.x - key.position.x) * -1.5, -0.5, 0.5);
    key.rotation.x = MathUtils.lerp(key.rotation.x, gate.near ? NEAR_TILT : HELD_TILT, k);
    key.rotation.y = MathUtils.lerp(key.rotation.y, 0, k);
    key.rotation.z = MathUtils.lerp(key.rotation.z, sway, damp(8, delta));
    key.scale.setScalar(MathUtils.lerp(key.scale.x, HELD_SCALE, k));
  }

  /** Resting (or floating back): bob gently at the home pose. */
  function rest(key: Group, t: number, delta: number, returning: boolean): void {
    const m = experience.motion;
    const k = damp(returning ? 7 : 10, delta);
    tmp.target.copy(HOME_POSITION);
    tmp.target.y += Math.sin(t * 1.1) * 0.04 * m;
    key.position.lerp(tmp.target, k);
    key.rotation.x = MathUtils.lerp(key.rotation.x, HOME_ROTATION.x, k);
    key.rotation.y = MathUtils.lerp(key.rotation.y, HOME_ROTATION.y + Math.sin(t * 0.6) * 0.35 * m, k);
    key.rotation.z = MathUtils.lerp(key.rotation.z, HOME_ROTATION.z, k);
    key.scale.setScalar(MathUtils.lerp(key.scale.x, HOME_SCALE, k));
    if (returning && key.position.distanceTo(tmp.target) < RETURN_EPSILON) dispatchGate('returned');
  }

  /** Inserting: approach, push into the keyhole, turn, then dissolve into light. */
  function animateInsert(key: Group, t: number): void {
    if (!insertStart.current) {
      insertStart.current = {
        time: t,
        pose: { position: key.position.clone(), rotation: key.rotation.clone(), scale: key.scale.x },
      };
    }
    const { time, pose } = insertStart.current;
    const seconds = INSERT_SECONDS * (experience.motion < 1 ? 0.6 : 1);
    const a = Math.min(1, (t - time) / seconds);
    const approach = easeInOut(segment(a, 0, 0.38));
    const push = easeInOut(segment(a, 0.38, 0.52));
    const turn = easeInOut(segment(a, 0.52, 0.76));
    const fade = segment(a, 0.76, 1);
    gate.insert = a;

    const scale = MathUtils.lerp(pose.scale, INSERT_SCALE, approach);
    // Once fully tilted, the shaft points from the key's origin into the heart.
    const tipLength = -TIP_Y * scale;
    const dirY = -Math.cos(INSERT_TILT);
    const dirZ = -Math.sin(INSERT_TILT);
    const reach = tipLength + MathUtils.lerp(APPROACH_GAP, -PUSH_DEPTH, push);
    tmp.target.set(tmp.hole.x, tmp.hole.y - dirY * reach, tmp.hole.z - dirZ * reach);
    key.position.lerpVectors(pose.position, tmp.target, approach);
    key.rotation.set(
      MathUtils.lerp(pose.rotation.x, INSERT_TILT, approach),
      MathUtils.lerp(pose.rotation.y, 0, approach) + turn * Math.PI * 0.5,
      MathUtils.lerp(pose.rotation.z, 0, approach),
    );
    key.scale.setScalar(scale * (1 - fade * fade));

    res.material.emissiveIntensity = 0.5 + push * 0.8 + Math.sin(turn * Math.PI) * 0.6 + fade * 2.5;
    res.glintMat.opacity = Math.min(1.2, turn * 0.6 + fade * 1.2) * (1 - fade * fade * fade);
    glint.current?.scale.setScalar(1 + turn * 0.8 + fade * 3);

    if (a >= 1) dispatchGate('inserted');
  }

  if (phase === 'open') return null;

  return (
    <group ref={root} position={HOME_POSITION} rotation={HOME_ROTATION} scale={HOME_SCALE}>
      <mesh ref={glint} material={res.glintMat} position={[0, 0.3, 0.06]}>
        <planeGeometry args={[1.1, 1.1]} />
      </mesh>
      <GoldenKeyModel material={res.material} />
    </group>
  );
}
