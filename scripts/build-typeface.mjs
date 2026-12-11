// Converts a WOFF/TTF font into the three.js "typeface JSON" format used by
// <Text3D>. Run with: npm run fonts
import { readFileSync, writeFileSync } from 'node:fs';
import opentype from 'opentype.js';
const { parse } = opentype;

const SOURCES = [
  {
    in: 'node_modules/@fontsource/playfair-display/files/playfair-display-latin-700-italic.woff',
    out: 'public/fonts/playfair-display-bold-italic.typeface.json',
  },
];

const round = (n) => Math.round(n);

function convert(font) {
  const scale = (1000 * 100) / ((font.unitsPerEm || 2048) * 72);
  const result = {
    glyphs: {},
    familyName: font.names.fontFamily?.en ?? 'font',
    ascender: round(font.ascender * scale),
    descender: round(font.descender * scale),
    underlinePosition: round((font.tables.post?.underlinePosition ?? -100) * scale),
    underlineThickness: round((font.tables.post?.underlineThickness ?? 50) * scale),
    boundingBox: {
      yMin: round(font.tables.head.yMin * scale),
      xMin: round(font.tables.head.xMin * scale),
      yMax: round(font.tables.head.yMax * scale),
      xMax: round(font.tables.head.xMax * scale),
    },
    resolution: 1000,
    original_font_information: { format: 0, fontFamily: font.names.fontFamily?.en },
  };

  for (let i = 0; i < font.glyphs.length; i++) {
    const glyph = font.glyphs.get(i);
    const codes = glyph.unicodes?.length ? glyph.unicodes : glyph.unicode !== undefined ? [glyph.unicode] : [];
    for (const code of codes) {
      if (code < 32 || code > 0x2122) continue;
      let o = '';
      for (const cmd of glyph.path.commands) {
        const type = cmd.type.toLowerCase() === 'c' ? 'b' : cmd.type.toLowerCase();
        o += `${type} `;
        if (cmd.x !== undefined && cmd.y !== undefined) o += `${round(cmd.x * scale)} ${round(cmd.y * scale)} `;
        if (cmd.x1 !== undefined && cmd.y1 !== undefined) o += `${round(cmd.x1 * scale)} ${round(cmd.y1 * scale)} `;
        if (cmd.x2 !== undefined && cmd.y2 !== undefined) o += `${round(cmd.x2 * scale)} ${round(cmd.y2 * scale)} `;
      }
      const box = glyph.getBoundingBox();
      result.glyphs[String.fromCodePoint(code)] = {
        ha: round(glyph.advanceWidth * scale),
        x_min: round(box.x1 * scale),
        x_max: round(box.x2 * scale),
        o: o.trim(),
      };
    }
  }
  return result;
}

for (const src of SOURCES) {
  const buf = readFileSync(src.in);
  const font = parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const json = convert(font);
  writeFileSync(src.out, JSON.stringify(json));
  console.log(`typeface: ${src.out} (${Object.keys(json.glyphs).length} glyphs)`);
}
