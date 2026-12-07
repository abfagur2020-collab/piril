import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = path.join(root, 'www');
const files = [
  'index.html',
  'privacy.html',
  'sw.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png'
];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'js'), { recursive: true });

for (const f of files) {
  const src = path.join(root, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(out, f));
}
for (const f of fs.readdirSync(path.join(root, 'js'))) {
  if (f.endsWith('.js')) fs.copyFileSync(path.join(root, 'js', f), path.join(out, 'js', f));
}
const audioSrc = path.join(root, 'audio', 'tr');
if (fs.existsSync(audioSrc)) {
  fs.mkdirSync(path.join(out, 'audio', 'tr'), { recursive: true });
  for (const f of fs.readdirSync(audioSrc)) {
    if (f.endsWith('.mp3')) fs.copyFileSync(path.join(audioSrc, f), path.join(out, 'audio', 'tr', f));
  }
}
console.log(`sync:web -> ${out} (${files.length} kök dosya + js/*.js)`);
