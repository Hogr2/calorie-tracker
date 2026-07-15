// توليد أيقونات التطبيق من public/icon-source.png — شغّله من جذر المشروع:
//   node scripts/generate-icons.mjs
//
// انظر docs/TASK-PWA-ICON.md للفخّين: iOS يقرأ apple-touch-icon من <head>
// لا من manifest، ويرسمه على مربع أسود إن كانت فيه شفافية — 180×180 بلا ألفا.
//
// ملاحظة مقيسة لا مفترضة: المصدر «بلا» قناة ألفا — زواياه المستديرة مرسومة
// على أسود مصمت. لذا نقصّ الزوايا بقناع مستدير أولاً، ثم نملأ بالكريمي.
import sharp from "sharp";

const SRC = "public/icon-source.png";

const meta = await sharp(SRC).metadata();
const S = meta.width; // مربع

// لون خلفية الصورة نفسها (عيّنة من حافة اليسار عند منتصف الارتفاع —
// داخل الشكل المستدير قطعاً) حتى لا يظهر أي تدرّج لوني عند الملء
const { data: px } = await sharp(SRC)
  .extract({ left: Math.round(S * 0.02), top: Math.round(S / 2), width: 1, height: 1 })
  .raw()
  .toBuffer({ resolveWithObject: true });
const BG = `#${[px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
console.log(`لون خلفية المصدر المقيس: ${BG}`);

// قناع مستدير: يقصّ الزوايا السوداء (نصف قطر ~24% مع انكماش 1% للأمان —
// ما يضيع سوى شريط رفيع من الخلفية الموحّدة)
const inset = Math.round(S * 0.01);
const radius = Math.round(S * 0.24);
const mask = Buffer.from(
  `<svg width="${S}" height="${S}"><rect x="${inset}" y="${inset}" width="${S - 2 * inset}" height="${S - 2 * inset}" rx="${radius}" fill="#fff"/></svg>`
);
const rounded = await sharp(SRC)
  .composite([{ input: mask, blend: "dest-in" }])
  .png()
  .toBuffer(); // زوايا شفافة الآن

// iOS: خلفية صلبة بلا ألفا، بلا تدوير مسبق (iOS يدوّر بنفسه)
await sharp(rounded)
  .flatten({ background: BG })
  .resize(180, 180)
  .removeAlpha()
  .png()
  .toFile("public/apple-touch-icon.png");

// purpose "any": زوايا شفافة (أفضل من السوداء على أندرويد والمتصفح)
await sharp(rounded).resize(192, 192).png().toFile("public/icon-192.png");
await sharp(rounded).resize(512, 512).png().toFile("public/icon-512.png");

// purpose "maskable": الشعار داخل منطقة الأمان 80% (410px من 512)
// على ملء كامل بلون الخلفية حتى يبدو قصّ القناع مقصوداً
const inner = await sharp(rounded)
  .flatten({ background: BG })
  .resize(410, 410)
  .png()
  .toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 3, background: BG } })
  .composite([{ input: inner, gravity: "center" }])
  .removeAlpha()
  .png()
  .toFile("public/icon-512-maskable.png");

// favicon.ico: حاوية ICO بداخلها PNG بحجمي 16 و32 (صيغة صالحة منذ Vista)
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + 16 * images.length;
  for (const { size, buf } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size, 0);
    entry.writeUInt8(size, 1);
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += buf.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.buf)]);
}

const png16 = await sharp(rounded).flatten({ background: BG }).resize(16, 16).png().toBuffer();
const png32 = await sharp(rounded).flatten({ background: BG }).resize(32, 32).png().toBuffer();
const { writeFile } = await import("node:fs/promises");
await writeFile("public/favicon.ico", buildIco([{ size: 16, buf: png16 }, { size: 32, buf: png32 }]));

// تحقق: الأبعاد وقناة الألفا وعيّنة زاوية (يجب ألا تكون سوداء بعد الآن)
for (const file of [
  "public/apple-touch-icon.png",
  "public/icon-192.png",
  "public/icon-512.png",
  "public/icon-512-maskable.png",
]) {
  const m = await sharp(file).metadata();
  const { data: c } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const corner = m.hasAlpha
    ? `alpha الزاوية=${c[3]}`
    : `لون الزاوية=#${[c[0], c[1], c[2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  console.log(`${file}: ${m.width}×${m.height}, hasAlpha=${m.hasAlpha}, channels=${m.channels}, ${corner}`);
}
console.log(`public/favicon.ico: ${(await import("node:fs")).statSync("public/favicon.ico").size} bytes (16+32 PNG entries)`);
