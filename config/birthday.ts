/**
 * ─────────────────────────────────────────────────────────────────────────
 *  THE ONE FILE TO PERSONALISE.
 *
 *  Everything Bou-Jaan sees (name, date, memories, reasons, letter, music and
 *  the final gift) is defined here. Scene components only read this object.
 *
 *  Replacing photos: drop your images into /public/images/memories/ and
 *  update the `image` paths below (jpg, png, webp and svg all work).
 *  Portrait 4:5 images around 1200×1500 look best.
 * ─────────────────────────────────────────────────────────────────────────
 */
import type { BirthdayConfig } from './types';

export const birthdayConfig: BirthdayConfig = {
  name: 'Bou-Jaan',

  birthday: {
    month: 1,
    day: 11,
    year: 2027,             // keeps the site open after the day; change it for the next birthday
    hour: 0,
    timeZone: 'Asia/Dhaka',
  },

  // Everything stays closed until the birthday. Add ?preview to the address to look inside.
  lockUntilBirthday: true,

  intro: {
    headline: 'Something special is waiting for you...',
    comeBackPrefix: 'Come back on',
    arrivedLine: 'It’s your day, my love',
    scrollHint: 'Scroll to open',
  },

  reveal: {
    greeting: 'Happy Birthday',
  },

  story: {
    heading: 'Our Story',
    subheading: 'Beautiful memories...',
    // The "Chapter" labels are placeholders for real dates such as "March 2018".
    memories: [
      {
        id: 'first-meeting',
        image: '/images/memories/first-meeting.jpg',
        alt: 'The two of us close together in an early selfie',
        date: 'Chapter I',
        title: 'First Meeting',
        caption: 'The day our beautiful journey began.',
      },
      {
        id: 'wedding',
        image: '/images/memories/wedding.jpg',
        alt: 'The two of us holding hands, Bou-Jaan in a red and gold veil',
        date: 'Chapter II',
        title: 'Our Wedding',
        caption: 'The beginning of forever.',
      },
      {
        id: 'favourite-trip',
        image: '/images/memories/favourite-trip.jpg',
        alt: 'The two of us smiling at each other in the rain, green hills behind',
        date: 'Chapter III',
        title: 'Our Favorite Trip',
        caption: 'Every journey became special with you.',
      },
      {
        id: 'beautiful-memories',
        image: '/images/memories/beautiful-memories.jpg',
        alt: 'The two of us in a boat among water lilies at sunset',
        date: 'Chapter IV',
        title: 'Beautiful Memories',
        caption: 'A thousand little moments worth remembering.',
      },
      {
        id: 'always-us',
        image: '/images/memories/always-us.jpg',
        alt: 'The two of us looking at each other by a painted wall',
        date: 'Chapter V',
        title: 'Always Us',
        caption: 'And the best chapters are still ahead.',
      },
    ],
  },

  reasons: {
    heading: 'Reasons I Love You',
    subheading: 'A thousand reasons...',
    featured: 'You make my life brighter. ❤️',
    others: [
      'Your beautiful smile.',
      'Your kind heart.',
      'The way you make me laugh.',
      'The peace I find beside you.',
      'Your endless support.',
      'You make ordinary days special.',
    ],
    pickHint: 'Pick up a note to read it',
  },

  letter: {
    salutation: 'My Dearest Bou-Jaan,',
    paragraphs: [
      'You make my life brighter in ways words can never fully explain.',
      'Every moment with you becomes a memory I want to keep forever.',
      'Thank you for being my happiness, my comfort, and my favorite person.',
      'Happy Birthday, my love.',
      'I love you more than words can say.',
    ],
    closing: 'Forever yours,',
    signature: 'Emon. ❤️',
    envelopeLabel: 'For Bou-Jaan',
    sealHint: 'Touch the seal to open',
    // Record yourself reading the letter and save it as
    // /public/audio/letter-voice.mp3. Without the file the letter still opens,
    // just without the play button. Optional `cues`: the second each line of
    // the letter (salutation, each paragraph, closing) starts in the recording.
    voice: {
      src: '/audio/letter-voice.mp3',
      label: 'Hear me read it',
      // cues: [0, 3.2, 8.5, 14, 19.6, 22.4, 27],
    },
  },

  wish: {
    prompt: 'Make a wish and blow out your candles... ❤️',
    micButton: 'Blow into the microphone',
    tapButton: 'Or tap the candles to blow them out',
    privacyNote: 'The microphone only listens for your breath. Nothing is recorded.',
    listening: 'Close your eyes, make a wish… and blow',
    micUnavailable: 'The microphone isn’t available, so tap the candles instead.',
    blowCloser: 'Blow a little closer to the microphone, or tap the candles.',
    success: 'May all your wishes come true, my love.',
  },

  keys: {
    foundMessage: 'You found a golden key!',
    allFoundMessage: 'All keys found! Look up...',
    guide: {
      title: 'Find 5 keys to open a secret chapter',
      intro: 'A little golden key is hidden in every chapter. Find it, and the next chapter opens. When you have all five, look up: the stars will lead you to a secret chapter made just for you.',
      places: {
        intro: { name: 'The heart', hint: 'The key that opened it' },
        reveal: { name: 'Birthday cake', hint: 'On the right side of the cake' },
        story: { name: 'Our Story', hint: 'Behind our favorite trip photo' },
        reasons: { name: 'Reasons I Love You', hint: 'On the corner of “The way you make me laugh”' },
        finale: { name: 'Your gift', hint: 'On the table, right of the red box' },
      },
      foundLabel: 'Found',
      showLabel: 'Show me',
      laterLabel: 'Later',
      gateMessage: 'Find the golden key to go on',
      closeLabel: 'Continue',
      openLabel: 'See where the keys are.',
    },
    checkpoint: {
      title: 'A Little Secret ♥',
      message: 'You found the first key! But there’s another little secret waiting for you. Can you guess the password?',
      placeholder: 'Enter the secret password...',
      inputLabel: 'Secret password',
      password: 'emonlovesyou',
      buttonLabel: 'Unlock the surprise',
      wrongMessage: 'Not quite, my love. Listen to your heart and try again.',
      unlockedMessage: 'You unlocked another piece of my heart, Bou-Jaan. ♥',
      closeLabel: 'Come back to this later',
    },
    enterSecretLabel: 'Open the secret chapter',
    countLabel: 'keys',
  },

  // Opens once all five keys are found. Each star shows one memory from `story`.
  constellation: {
    heading: 'Five chapters. One heart.',
    hint: 'Touch a star to open its memory, then the heart itself',
    message: 'I love you more than words can say.',
    signoff: 'Forever yours, Emon.',
    centreLabel: 'Open the heart of the constellation',
    closeMemoryLabel: 'Close this memory',
    openLabel: 'See our stars',
  },

  welcome: {
    // Also the description shown when the link is shared.
    message: 'A little world, created with love, just for you, Bou-Jaan.',
    locked: {
      title: 'A surprise is waiting for you, Bou-Jaan',
      opensPrefix: 'It opens on',
      intro: 'Until then, the golden heart stays locked. Come back when the countdown reaches zero, and the key will open it.',
      closeLabel: 'I’ll come back',
      keyLabel: 'Golden key. It cannot be used yet. See when the surprise opens.',
    },
    open: {
      title: 'Your surprise is ready',
      intro: 'Turn your sound on, then:',
      steps: [
        { title: 'Open the heart', text: 'Hold the golden key and drag it into the lock.' },
        { title: 'Scroll slowly', text: 'Our story opens as you move down the page.' },
        { title: 'Find 5 golden keys', text: 'Together they open a secret chapter.' },
      ],
      closeLabel: 'Let’s begin',
    },
  },

  gate: {
    hint: 'Drag the golden key into the heart’s lock',
    tapHint: 'Hold the key and drag it into the lock ♥',
    keyLabel: 'Golden key. Drag it into the heart lock, or press Enter to unlock your surprise.',
  },

  secret: {
    unlockLine: 'There is one more thing I have been keeping for you...',
    heading: 'Our Secret Chapter',
    subheading: 'Only for you...',
    photo: '/images/memories/secret.jpg',
    photoAlt: 'Bou-Jaan in a flower crown and purple sari, holding red roses at sunset',
    message: {
      salutation: 'My love,',
      paragraphs: [
        'You found your way here, just like you found your way into every corner of my heart.',
        'This room is the place I keep the feeling I had the day I knew it would always be you.',
        'Thank you for the laughter, the patience, the quiet mornings and the brave adventures.',
      ],
      closing: 'Yours in every chapter, Emon.',
    },
    // Optional voice message for this room: /public/audio/secret-voice.mp3
    voice: {
      src: '/audio/secret-voice.mp3',
      label: 'Hear my voice',
    },
    finalMessage: 'No matter how many chapters we write, I will always choose you, Bou-Jaan. ❤️',
    backLabel: 'Back to our story',
  },

  music: {
    // Add your song at /public/audio/our-song.mp3 (or change the path).
    src: '/audio/our-song.mp3',
    title: 'Our song',
    volume: 0.55,
  },

  gift: {
    buttonLabel: 'Open your gift',
    title: 'Happy Birthday, my love',
    message:
      'Today the whole world celebrates you, but I get to celebrate you every single day. Thank you for every smile, every adventure, and every quiet moment. Here’s to you, to us, and to all the beautiful chapters still to come.',
    photo: '/images/memories/gift.jpg',
    photoAlt: 'Bou-Jaan lifted up in a hug among the trees',
    signoff: 'All my love, always, Emon',
  },

  footer: 'Made with love by Emon, just for you. ❤️',
};
