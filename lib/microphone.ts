import { startVoice } from './audio';
import { BreathDetector, measureSound, type BreathState } from './breath';

/** About 90 ms of sound: long enough to tell the tones of a voice from the noise of a breath. */
const FFT_SIZE = 4096;
/** Some phones never answer when audio cannot start (a call coming in, for example). */
const START_TIMEOUT_MS = 3000;

interface ListenOptions {
  onBreath: (state: BreathState, seconds: number) => void;
  /** The microphone was unplugged, interrupted by a call, or its permission taken back. */
  onLost: () => void;
  /** Abort to let the microphone go, at any moment, even while it is still starting. */
  signal: AbortSignal;
}

async function startAudio(ctx: AudioContext): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Audio did not start')), START_TIMEOUT_MS);
  });
  await Promise.race([ctx.resume(), timeout]).finally(() => clearTimeout(timer));
}

/** True when this browser can offer a microphone at all (it needs a secure address). */
export const canListen = (): boolean => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== 'undefined';

/**
 * Asks for the microphone and reports how strongly someone is blowing. Call it
 * only from a click. Sound is measured live and never recorded or sent; the
 * browser's voice filters are off because they would remove a breath as noise.
 * Rejects when the microphone is refused, missing or cannot start.
 */
export async function listenForBreath({ onBreath, onLost, signal }: ListenOptions): Promise<void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  let ctx: AudioContext | null = null;
  let raf = 0;
  let isStopped = false;
  // The music goes quiet meanwhile, so the microphone hears her and not the speakers.
  let releaseMusic: () => void = () => undefined;

  const stop = (): void => {
    if (isStopped) return;
    isStopped = true;
    cancelAnimationFrame(raf);
    stream.getTracks().forEach((track) => track.stop());
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
    releaseMusic();
  };
  const lose = (): void => {
    if (isStopped) return;
    stop();
    onLost();
  };
  signal.addEventListener('abort', stop, { once: true });
  if (signal.aborted) stop();
  stream.getAudioTracks().forEach((track) => track.addEventListener('ended', lose));

  try {
    if (isStopped) throw new Error('The microphone is no longer wanted');
    ctx = new AudioContext();
    await startAudio(ctx);
    if (isStopped) throw new Error('The microphone is no longer wanted');
    ctx.addEventListener('statechange', () => {
      if (ctx?.state !== 'running') lose();
    });
    const { sampleRate } = ctx;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    analyser.smoothingTimeConstant = 0;
    // Measured only: the source is never connected to a recorder or the speakers.
    ctx.createMediaStreamSource(stream).connect(analyser);
    releaseMusic = startVoice(() => undefined);

    const samples = new Float32Array(analyser.fftSize);
    const spectrum = new Float32Array(analyser.frequencyBinCount);
    const detector = new BreathDetector();
    const start = performance.now();
    let last = start;
    const tick = (): void => {
      if (isStopped) return;
      const now = performance.now();
      analyser.getFloatTimeDomainData(samples);
      analyser.getFloatFrequencyData(spectrum);
      const state = detector.feed({ ...measureSound(samples, spectrum, sampleRate), dt: (now - last) / 1000 });
      last = now;
      raf = requestAnimationFrame(tick);
      onBreath(state, (now - start) / 1000);
    };
    raf = requestAnimationFrame(tick);
  } catch (error) {
    stop();
    throw error;
  }
}
