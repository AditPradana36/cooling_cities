/** Content guard: required fields, links well-formed, images present, and no emoji/flags/"mading" slipping back in. */
import { existsSync } from 'node:fs';
import { IMAGE_SIZES } from '../src/content/image-sizes';
import { ABOUT, ASSISTANTS, DATASETS, FUNDING, INVESTIGATORS, NEWS, OUTPUTS, RELATED } from '../src/content/index';

const fail: string[] = [], warn: string[] = [];
const emoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u{FE0F}]/u;
const text = JSON.stringify({ ABOUT, OUTPUTS, DATASETS, RELATED, FUNDING, NEWS, INVESTIGATORS, ASSISTANTS });
if (emoji.test(text)) fail.push('emoji or flag characters found in content (the design is typographic only)');
if (/mading/i.test(text)) fail.push('"mading" found: use "Notice Board" in English');
const img = (src: string, where: string) => { if (src && !existsSync('public/' + src)) (where.startsWith('team') ? warn : fail).push(`${where}: missing image public/${src}`); else if (src && !IMAGE_SIZES[src]) fail.push(`${where}: no size recorded for ${src}; run npm run sizes`); };
for (const p of [...INVESTIGATORS, ...ASSISTANTS]) { if (!p.name || !p.role) fail.push(`team: incomplete entry ${p.name}`); img(p.photo, `team ${p.name}`); for (const l of p.links) if (!/^(https?:|mailto:)/.test(l.href)) fail.push(`team ${p.name}: bad link ${l.href}`); }
for (const o of OUTPUTS) { if (!o.title || !o.authors) fail.push(`output incomplete: ${o.title}`); if (o.doi && !/^https?:\/\//.test(o.doi)) fail.push(`output DOI should be a URL: ${o.doi}`); }
for (const g of FUNDING) if (!g.title || !g.funder || !g.period) fail.push(`grant incomplete: ${g.title}`);
for (const n of NEWS) { if (!n.date || !n.text) fail.push('news item incomplete'); if (n.image) img(n.image, 'news'); }
for (const r of RELATED) for (const f of r.figures) { img(f.src, 'related'); if (!f.alt) fail.push(`figure without alt text: ${f.src}`); }
if (warn.length) console.warn('warnings (the site shows initials instead):\n  ' + warn.join('\n  '));
if (fail.length) { console.error('check-content FAILED\n - ' + fail.join('\n - ')); process.exit(1); }
console.log(`check-content ok (${INVESTIGATORS.length + ASSISTANTS.length} people, ${OUTPUTS.length} outputs, ${NEWS.length} news items)`);
