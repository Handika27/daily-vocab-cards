import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const TIMEZONE = 'Asia/Jakarta';
const LANG_ORDER = ['en', 'ja', 'zh'];

function getWibParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}

function buildDailySvg(todayData, totalPublished, totalBank) {
  const cards = todayData.items.slice(0, 3);
  const accentMap = { en: '#38bdf8', ja: '#fbbf24', zh: '#34d399' };

  const cardWidth = 258;
  const gap = 18;
  const startX = 34;

  const cardsMarkup = cards
    .map((item, idx) => {
      const x = startX + idx * (cardWidth + gap);
      const accent = accentMap[item.lang] || '#60a5fa';
      const meaningShort = item.meaning.length > 52 ? item.meaning.slice(0, 49) + '...' : item.meaning;
      return `
      <g transform="translate(${x}, 98)">
        <rect width="${cardWidth}" height="186" rx="18" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.11)" stroke-width="1.2" />
        <rect x="20" y="20" width="76" height="24" rx="12" fill="rgba(255,255,255,0.07)" stroke="${accent}" stroke-opacity="0.55" stroke-width="1" />
        <text x="58" y="36" text-anchor="middle" font-size="10.5" font-weight="700" fill="${accent}">${escapeXml(item.langLabel)}</text>
        <text x="20" y="92" font-size="34" font-weight="800" fill="#f8fafc">${escapeXml(item.word)}</text>
        <text x="20" y="118" font-size="12.5" font-weight="600" fill="#94a3b8">${escapeXml(item.reading)}</text>
        <line x1="20" y1="134" x2="${cardWidth - 20}" y2="134" stroke="rgba(255,255,255,0.08)" />
        <text x="20" y="156" font-size="12" fill="#e2e8f0">${escapeXml(meaningShort)}</text>
      </g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 340" width="880" height="340" role="img" aria-label="Daily Vocab Cards">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="55%" stop-color="#162135" />
      <stop offset="100%" stop-color="#0b111d" />
    </linearGradient>
    <radialGradient id="glow" cx="88%" cy="14%" r="48%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.18" />
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
    </radialGradient>
  </defs>
  <g font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif">
    <rect x="0.75" y="0.75" width="878.5" height="338.5" rx="22" fill="url(#bg)" stroke="rgba(255,255,255,0.12)" stroke-width="1.5" />
    <rect x="0.75" y="0.75" width="878.5" height="338.5" rx="22" fill="url(#glow)" />

    <text x="34" y="38" font-size="11.5" font-weight="700" letter-spacing="1.2" fill="#38bdf8">DAILY VOCAB CARDS • AUTO-ARCHIVE</text>
    <text x="846" y="38" text-anchor="end" font-size="11.5" fill="#94a3b8">${escapeXml(todayData.updated_at)}</text>
    <text x="34" y="68" font-size="24" font-weight="800" fill="#f8fafc">Kosakata Hari Ini (${escapeXml(todayData.date)})</text>

    ${cardsMarkup}

    <line x1="34" y1="304" x2="846" y2="304" stroke="rgba(255,255,255,0.08)" />
    <text x="34" y="324" font-size="11.5" fill="#94a3b8">Arsip: ${totalPublished} / ${totalBank} kata tayang  •  Diperbarui otomatis setiap hari pukul 07:00 WIB via GitHub Actions</text>
  </g>
</svg>`;
}

function main() {
  mkdirSync('data', { recursive: true });
  mkdirSync('assets', { recursive: true });

  const bankPath = join('data', 'bank.json');
  const todayPath = join('data', 'today.json');
  const publishedPath = join('data', 'published.json');

  const bank = readJson(bankPath, []);
  if (!bank.length) {
    throw new Error('data/bank.json kosong atau tidak ditemukan.');
  }

  let published = readJson(publishedPath, []);
  const wib = getWibParts(new Date());
  const dateStr = `${wib.year}-${wib.month}-${wib.day}`;
  const updatedAt = `${dateStr} ${wib.hour}:${wib.minute} WIB`;

  // Pilih 1 kata baru per bahasa (EN, JA, ZH) yang belum pernah tayang
  const usedIds = new Set(published.map((item) => item.id));
  const picked = [];

  for (const lang of LANG_ORDER) {
    const candidates = bank.filter((item) => item.lang === lang && !usedIds.has(item.id));
    let chosen;
    if (candidates.length > 0) {
      chosen = candidates[0];
    } else {
      // Jika semua kata bahasa ini sudah tayang, putar ulang dari awal (tetap update tanggal)
      const fallback = bank.filter((item) => item.lang === lang);
      if (fallback.length > 0) {
        const dayIndex = Math.floor(Date.now() / 86400000) % fallback.length;
        chosen = fallback[dayIndex];
      }
    }
    if (chosen) {
      picked.push({ ...chosen, date: dateStr });
    }
  }

  const todayData = {
    date: dateStr,
    updated_at: updatedAt,
    items: picked,
  };

  // Simpan ke published.json tanpa duplikasi (id + date)
  for (const item of picked) {
    const exists = published.some((p) => p.id === item.id && p.date === item.date);
    if (!exists) {
      published.unshift(item);
    }
  }

  writeFileSync(todayPath, JSON.stringify(todayData, null, 2) + '\n', 'utf8');
  writeFileSync(publishedPath, JSON.stringify(published, null, 2) + '\n', 'utf8');
  writeFileSync(
    join('assets', 'daily-card.svg'),
    buildDailySvg(todayData, new Set(published.map((p) => p.id)).size, bank.length),
    'utf8'
  );

  console.log(`Updated Daily Vocab (${updatedAt}) — ${picked.length} kata baru.`);
}

main();
