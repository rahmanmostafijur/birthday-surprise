import type { KeyId } from '@/lib/keys';

export interface Memory {
  /** Stable id, used as React key. */
  id: string;
  /** Path under /public, e.g. "/images/memories/first-meeting.jpg". Any web image format works. */
  image: string;
  /** Accessible description of the photograph. */
  alt: string;
  /** Shown in the glowing date label, e.g. "March 2018". */
  date: string;
  title: string;
  caption: string;
}

/**
 * A personally recorded voice message. If the file at `src` does not exist,
 * the play button is simply hidden and the text is shown on its own.
 */
export interface VoiceRecording {
  /** Path under /public, e.g. "/audio/letter-voice.mp3". */
  src: string;
  /** Text beside the play button, e.g. "Hear me read it". */
  label: string;
  /**
   * Optional start time (in seconds) of each paragraph in the recording, used
   * to follow along in the text. Without it, timing is estimated from the
   * length of each paragraph.
   */
  cues?: number[];
}

export interface BirthdayDate {
  /** 1–12 */
  month: number;
  /** 1–31 */
  day: number;
  /**
   * Optional fixed year. Leave undefined to always count down to the next
   * upcoming birthday.
   */
  year?: number;
  /** Hour of the day (0–23) the surprise unlocks, in `timeZone`. Defaults to 0. */
  hour?: number;
  /** IANA time zone, e.g. "Asia/Dhaka". */
  timeZone: string;
}

export interface WelcomeStep {
  title: string;
  text: string;
}

export interface BirthdayConfig {
  name: string;
  birthday: BirthdayDate;
  /**
   * When true, scrolling stays locked on the countdown until the birthday
   * arrives. Add `?preview` to the URL to bypass the lock while testing.
   */
  lockUntilBirthday: boolean;
  intro: {
    headline: string;
    /** Rendered as `${comeBackPrefix} ${day} ${Month}`. */
    comeBackPrefix: string;
    /** Replaces the "come back" line once the day has arrived. */
    arrivedLine: string;
    scrollHint: string;
  };
  reveal: { greeting: string };
  story: { heading: string; subheading: string; memories: Memory[] };
  reasons: {
    heading: string;
    subheading: string;
    /** The card the camera flies to. A trailing ❤️ becomes a 3D heart. */
    featured: string;
    others: string[];
    /** Shown while the notes circle the heart and can be picked up. */
    pickHint: string;
  };
  letter: {
    salutation: string;
    paragraphs: string[];
    closing: string;
    signature: string;
    /** Shown on the folded letter before the wax seal is broken. */
    envelopeLabel: string;
    sealHint: string;
    voice: VoiceRecording;
  };
  wish: {
    prompt: string;
    micButton: string;
    tapButton: string;
    privacyNote: string;
    listening: string;
    micUnavailable: string;
    /** Shown when nothing has been heard for a while. */
    blowCloser: string;
    success: string;
  };
  keys: {
    /** Toast shown each time a key is found. */
    foundMessage: string;
    /** Shown instead when the last key is found, just before the secret chapter opens. */
    allFoundMessage: string;
    /** The dialog that explains the hunt. */
    guide: {
      title: string;
      intro: string;
      places: Record<KeyId, { name: string; hint: string }>;
      foundLabel: string;
      showLabel: string;
      /** Beside the keys of chapters that are still closed. */
      laterLabel: string;
      /** Shown where a chapter ends while its key is missing, above that key's hint. */
      gateMessage: string;
      closeLabel: string;
      /** Read out for the key row, which reopens the dialog. */
      openLabel: string;
    };
    /** The password asked after the first key. A game, not security: visitors can find it in the page's code. */
    checkpoint: {
      title: string;
      message: string;
      placeholder: string;
      /** Read out for the input. */
      inputLabel: string;
      /** Capitals and spaces around it are ignored. */
      password: string;
      buttonLabel: string;
      wrongMessage: string;
      unlockedMessage: string;
      /** Read out for the close button. */
      closeLabel: string;
    };
    /** Label of the indicator button once all keys are found. */
    enterSecretLabel: string;
    /** Follows the count on the last page, e.g. "1 / 5 keys". */
    countLabel: string;
  };
  /** The sky that opens once all five keys are found: one star per memory. */
  constellation: {
    heading: string;
    /** Shown under the heading until a star is opened. */
    hint: string;
    /** The final message at the centre of the heart. */
    message: string;
    signoff: string;
    /** Label of the button at the centre of the heart. */
    centreLabel: string;
    closeMemoryLabel: string;
    /** Label of the button that opens the constellation again. */
    openLabel: string;
  };
  /** The landing gate: drag the golden key into the heart lock to begin. */
  /** The dialog shown when the page has loaded. */
  welcome: {
    /** Greets her once the surprise is open; also the description of the shared link. */
    message: string;
    /** Before the birthday, while `lockUntilBirthday` is on. */
    locked: {
      title: string;
      /** Rendered as `${opensPrefix} ${day} ${Month}`. */
      opensPrefix: string;
      intro: string;
      closeLabel: string;
      /** Screen-reader label of the key, which reopens the dialog. */
      keyLabel: string;
    };
    /** From the birthday on: how to open the surprise. */
    open: {
      title: string;
      intro: string;
      steps: [WelcomeStep, WelcomeStep, WelcomeStep];
      closeLabel: string;
    };
  };
  gate: {
    /** Hint shown under the heart until the key is in the lock. */
    hint: string;
    /** Hint shown when the key is tapped instead of dragged. */
    tapHint: string;
    /** Screen-reader label of the key. */
    keyLabel: string;
  };
  secret: {
    /** Shown while the heart-shaped door appears. */
    unlockLine: string;
    heading: string;
    subheading: string;
    photo: string;
    photoAlt: string;
    message: { salutation: string; paragraphs: string[]; closing: string };
    voice: VoiceRecording;
    finalMessage: string;
    backLabel: string;
  };
  music: {
    /** Path under /public. If the file is missing a soft music-box melody plays instead. */
    src: string;
    title: string;
    volume: number;
  };
  gift: {
    buttonLabel: string;
    title: string;
    message: string;
    photo: string;
    photoAlt: string;
    signoff: string;
  };
  footer: string;
}
