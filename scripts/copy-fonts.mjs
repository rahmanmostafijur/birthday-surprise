// Copies WOFF files used by in-scene (troika) text into /public/fonts.
import { copyFileSync } from 'node:fs';

const FILES = [
  ['@fontsource/dancing-script/files/dancing-script-latin-600-normal.woff', 'dancing-script-600.woff'],
  ['@fontsource/playfair-display/files/playfair-display-latin-400-italic.woff', 'playfair-display-400-italic.woff'],
  ['@fontsource/playfair-display/files/playfair-display-latin-600-normal.woff', 'playfair-display-600.woff'],
  ['@fontsource/inter/files/inter-latin-500-normal.woff', 'inter-500.woff'],
];

for (const [from, to] of FILES) {
  copyFileSync(`node_modules/${from}`, `public/fonts/${to}`);
  console.log(`font: public/fonts/${to}`);
}
