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
  };
  letter: {
    salutation: string;
    paragraphs: string[];
    closing: string;
    signature: string;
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
