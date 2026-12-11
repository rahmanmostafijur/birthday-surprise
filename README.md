# For Priya

An interactive 3D birthday surprise you scroll through, in five chapters: the locked heart, the birthday reveal, our story, reasons I love you, and the gift.

Built with Next.js (App Router), React Three Fiber, drei and GSAP ScrollTrigger.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

Checks: `npm run typecheck` and `npm test`.

## Personalise

Everything she sees comes from one file: [config/birthday.ts](config/birthday.ts).

| What | Where in the config |
| --- | --- |
| Her name | `name` |
| Birthday and time zone | `birthday` (`month`, `day`, `hour`, `timeZone`, optional `year`) |
| Intro text | `intro` |
| The five memories | `story.memories` (`image`, `alt`, `date`, `title`, `caption`) |
| Reasons | `reasons` (the featured one is shown up close) |
| Love letter | `letter` |
| Music | `music.src` |
| Final gift | `gift` (photo, title, message, signature) |
| Footer | `footer` |

### Photos

The images in `public/images/memories/` are **illustrated placeholders**. Put your own photos in that folder and update the `image` paths. JPG, PNG, WebP and SVG all work, and portrait 4:5 images around 1200×1500 look best. Replace `gift.photo` the same way.

The `date` values ("Chapter I" to "Chapter V") are placeholders too. Change them to real dates such as "March 2018".

### Music

Add your song at `public/audio/our-song.mp3`, or point `music.src` at another file. Music never plays on its own; it starts only when the music button is pressed. Until the file exists, the button plays a soft music-box *Happy Birthday* instead.

### Countdown and locking

- The countdown targets the next `birthday` in its `timeZone` (Asia/Dhaka by default). On the day itself it shows the "arrived" line.
- `lockUntilBirthday: true` keeps the page on the countdown until the birthday. Add `?preview` to the URL to see the whole experience anyway.

## Accessibility and fallbacks

- Without WebGL, a static, fully styled version of the page is shown with the same content.
- With *prefers-reduced-motion*, camera and particle motion are reduced.
- All story text is also available to screen readers.

## Fonts

The 3D title uses a typeface JSON generated from Playfair Display. The script regenerates it and copies the WOFF files used by in-scene text:

```bash
npm run fonts
```
