/** Small helpers shared by the music button and the recorded voice messages. */

const availability = new Map<string, Promise<boolean>>();

/** True when a real audio file is served at `src` (checked once per path). */
export function audioFileAvailable(src: string): Promise<boolean> {
  let check = availability.get(src);
  if (!check) {
    check = fetch(src, { method: 'HEAD' })
      .then((res) => {
        const type = res.headers.get('content-type') ?? '';
        return res.ok && (type.startsWith('audio/') || type === 'application/octet-stream');
      })
      .catch(() => false);
    availability.set(src, check);
  }
  return check;
}

/** Fired with `true` when a recorded voice starts speaking and `false` when none is. */
export const DUCK_EVENT = 'birthday:duck';

interface SpeakingVoice {
  stop: () => void;
}

let speaking: SpeakingVoice | null = null;

/** True while a recorded voice is speaking, so newly started music begins softened. */
export function isMusicDucked(): boolean {
  return speaking !== null;
}

function announce(): void {
  window.dispatchEvent(new CustomEvent<boolean>(DUCK_EVENT, { detail: speaking !== null }));
}

/** Pauses whichever voice message is speaking (e.g. when the secret chapter opens). */
export function silenceVoices(): void {
  speaking?.stop();
}

/**
 * Registers a voice message as the one now speaking. Any other voice is
 * stopped first (two letters never talk over each other) and the music is
 * softened until the returned release function is called.
 */
export function startVoice(stop: () => void): () => void {
  const self: SpeakingVoice = { stop };
  speaking?.stop();
  speaking = self;
  announce();
  return () => {
    if (speaking !== self) return;
    speaking = null;
    announce();
  };
}
