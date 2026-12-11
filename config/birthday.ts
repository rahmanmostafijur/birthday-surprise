/**
 * ─────────────────────────────────────────────────────────────────────────
 *  THE ONE FILE TO PERSONALISE.
 *
 *  Everything Priya sees (name, date, memories, reasons, letter, music and
 *  the final gift) is defined here. Scene components only read this object.
 *
 *  Replacing photos: drop your images into /public/images/memories/ and
 *  update the `image` paths below (jpg, png, webp and svg all work).
 *  Portrait 4:5 images around 1200×1500 look best.
 * ─────────────────────────────────────────────────────────────────────────
 */
import type { BirthdayConfig } from './types';

export const birthdayConfig: BirthdayConfig = {
  name: 'Priya',

  birthday: {
    month: 1,
    day: 11,
    // year: 2027,          // optional: pin a specific year
    hour: 0,
    timeZone: 'Asia/Dhaka',
  },

  lockUntilBirthday: false,

  intro: {
    headline: 'Something special is waiting for you...',
    comeBackPrefix: 'Come back on',
    arrivedLine: 'It’s your day. Scroll, my love',
    scrollHint: 'Scroll to open',
  },

  reveal: {
    greeting: 'Happy Birthday',
  },

  story: {
    heading: 'Our Story',
    subheading: 'Beautiful memories...',
    // SAMPLE CONTENT: replace images, dates and captions with your own.
    // The "Chapter" labels are placeholders for real dates such as "March 2018".
    memories: [
      {
        id: 'first-meeting',
        image: '/images/memories/memory-1.svg',
        alt: 'Placeholder for a photo from the day we first met',
        date: 'Chapter I',
        title: 'First Meeting',
        caption: 'The day our beautiful journey began.',
      },
      {
        id: 'wedding',
        image: '/images/memories/memory-2.svg',
        alt: 'Placeholder for a wedding photo',
        date: 'Chapter II',
        title: 'Our Wedding',
        caption: 'The beginning of forever.',
      },
      {
        id: 'favourite-trip',
        image: '/images/memories/memory-3.svg',
        alt: 'Placeholder for a photo from our favourite trip',
        date: 'Chapter III',
        title: 'Our Favorite Trip',
        caption: 'Every journey became special with you.',
      },
      {
        id: 'beautiful-memories',
        image: '/images/memories/memory-4.svg',
        alt: 'Placeholder for a favourite everyday memory',
        date: 'Chapter IV',
        title: 'Beautiful Memories',
        caption: 'A thousand little moments worth remembering.',
      },
      {
        id: 'always-us',
        image: '/images/memories/memory-5.svg',
        alt: 'Placeholder for a recent photo of us',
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
  },

  letter: {
    salutation: 'My Dearest Priya,',
    paragraphs: [
      'You make my life brighter in ways words can never fully explain.',
      'Every moment with you becomes a memory I want to keep forever.',
      'Thank you for being my happiness, my comfort, and my favorite person.',
      'Happy Birthday, my love.',
      'I love you more than words can say.',
    ],
    closing: 'Forever yours. ❤️',
    signature: '',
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
    photo: '/images/memories/final.svg',
    photoAlt: 'Placeholder for a favourite photo of us together',
    signoff: 'All my love, always',
  },

  footer: 'Made with love, just for you. ❤️',
};
