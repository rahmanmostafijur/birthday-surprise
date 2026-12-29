# For Bou-Jaan

An interactive 3D birthday surprise you scroll through, in five chapters: the locked heart, the birthday reveal, our story, reasons I love you, and the gift. Along the way there are candles to blow out, a sealed letter, and five hidden golden keys that light a constellation of your memories and unlock a secret sixth chapter.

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
| Welcome dialog and shared-link description | `welcome` |
| The five memories | `story.memories` (`image`, `alt`, `date`, `title`, `caption`) |
| Reasons | `reasons` (the featured one is shown up close) |
| Love letter | `letter` (text, envelope label, seal hint, optional `voice`) |
| Candle wish | `wish` (prompt, button labels, privacy note, success line) |
| Memory constellation | `constellation` (heading, hint, final message); each star shows a memory from `story` |
| Golden keys | `keys` (found messages, the `guide` dialog, label of the button that opens the secret chapter) |
| Secret chapter | `secret` (unlock line, heading, `photo`, message, optional `voice`, final message) |
| Music | `music.src` |
| Gift | `gift` (button label and photo, for the box in the secret chapter; the title, message and signature are shown only on the page without 3D) |
| Footer | `footer` |

### Photos

The photos live in `public/images/memories/`. To change one, put the new photo in that folder and update its `image` path. JPG, PNG, WebP and SVG all work, and portrait 4:5 images around 1200×1500 look best. Replace `gift.photo` the same way.

The `date` values ("Chapter I" to "Chapter V") are placeholders too. Change them to real dates such as "March 2018".

### Music

Add your song at `public/audio/our-song.mp3`, or point `music.src` at another file. The song starts by itself when the golden key opens the heart, and the music button pauses it. Until the file exists, a soft music-box *Happy Birthday* plays instead.

### Countdown and locking

- The countdown targets `birthday` in its `timeZone` (Asia/Dhaka by default). With a `year`, the site stays open once that day has come; without one, it counts down to the next birthday when the day is over.
- `lockUntilBirthday: true` keeps the page on the countdown until the birthday. Add `?preview` to the URL to see the whole experience anyway. The lock hides the surprise from a visitor; it is not security, because the photos and text are still files on a public site.
- `welcome` holds the dialog shown when the page has loaded: when the surprise opens, or, from the birthday on, how to open it.

## Surprises

### Blow out the candles

In the birthday chapter she is asked to make a wish. **Blow into the microphone** asks for microphone permission only when she taps it. The page then listens for the steady noise of a breath (voices, music and claps do not count) and the candles go out one by one. The audio is analysed live in the browser: nothing is recorded, stored or uploaded, and the microphone is released as soon as the candles are out or she scrolls away. Without the microphone, she can touch the candles one by one, or press **Or tap the candles to blow them out** for all of them. Either way the flames bend, falter and let go of the wick; an ember glows for a moment, smoke rises, and the cake's candlelight goes with them (`lib/flame.ts`). After a short hush the celebration begins. A microphone hears how hard she blows but not from where, so a breath always parts at the middle of the cake.

### Five golden keys

A small golden key is hidden in each of the five chapters. Tapping one collects it, and a row of keys in the top-left corner tracks how many she has found. After the heart opens and she has found the secret password (below), a dialog explains the hunt and gives a hint for each key, with a **Show me** button that scrolls to it; tapping the key row opens it again. The last page also has an **Open the secret chapter** button; if keys are missing it shows the same dialog. The page ends at each chapter until its key is found; a message there says where to look. Progress lasts for one visit: opening the site again starts from the beginning, and only a refresh within half an hour continues (`lib/visit.ts`). When all five are found, the memory constellation opens. The key row then has two buttons: one for the secret chapter and one for the stars, so both can be visited again.

To start the hunt again while testing, open the page with `?reset-surprises`.

### Secret password

The first key leads to a dialog that asks for a password (`keys.checkpoint` in the config). Capitals and spaces around it are ignored, and she can try as often as she likes. Until it is right, the other four keys cannot be collected; tapping a key or the key row asks again, and the journey stops at the end of the birthday chapter. The secret chapter opens only with all five keys and the password. The answer is remembered for the visit, like the keys, and `?reset-surprises` clears both. It is a game, not security: the password is part of the page's code.

### Memory constellation

The reward for the fifth key. The world darkens, five golden stars rise over the hills, move into place and are joined into a heart. Each star is one chapter: touching it shows that memory's photo and caption (taken from `story.memories`). The heart in the middle holds the final message (`constellation.message` and `signoff`), and the button below leads on to the secret chapter. Keep five memories, because the heart has five stars.

### Voice recordings

Both letters can be read aloud in your own voice. Record yourself and save the files as:

- `public/audio/letter-voice.mp3` for the love letter (`letter.voice`)
- `public/audio/secret-voice.mp3` for the secret chapter (`secret.voice`)

Each recording gets a small golden play/pause button (its text is the voice's `label`) plus a replay button. Nothing ever plays on its own, and the music quietens while she listens. Until a file exists its button stays hidden and the letter works as normal. Restart `npm start` after adding a file, because the production server only picks up new files in `public/` when it starts.

While the voice plays, the line being read is highlighted. The timing is estimated from the length of each line. For exact timing, add `cues`: the second at which each line starts in the recording, in order (salutation, each paragraph, then the closing).

```ts
voice: { src: '/audio/letter-voice.mp3', label: 'Hear me read it', cues: [0, 3.2, 8.5, 14, 19.6, 22.4, 27] },
```

### The gift in the secret chapter

A gift box waits in the secret room, and nothing of the letter is shown until she opens it. After **Open your gift** the lid lifts, the gift photograph (`gift.photo`) rises into a gold frame, and she has a few seconds alone with it. Only then does the letter (`secret.message`) write itself, ending with `secret.finalMessage`. The timing is in `lib/giftSequence.ts`. Leaving the chapter and coming back starts it again from the closed box.

### Secret chapter photo

`secret.photo` is the large framed picture in the secret room before the gift is opened. It is `public/images/memories/secret.jpg`; portrait 4:5 looks best.

## Accessibility and fallbacks

- Without WebGL, a static, fully styled version of the page is shown with the same content (the keys, candle wish and secret chapter need the 3D scene, so they are not part of it).
- With *prefers-reduced-motion*, camera and particle motion are reduced, and the surprise animations play shorter and calmer.
- Keys, the wax seal, the voice buttons and the secret chapter all work from the keyboard. Escape leaves the secret chapter.
- All story text is also available to screen readers.

## Fonts

The 3D title uses a typeface JSON generated from Playfair Display. The script regenerates it and copies the WOFF files used by in-scene text:

```bash
npm run fonts
```
