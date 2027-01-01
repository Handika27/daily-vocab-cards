import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const TIMEZONE = "Asia/Jakarta";
const LANG_ORDER = ["en", "ja", "zh"];
const COOLDOWN_DAYS = 180; // Anti-duplikat selama 6 bulan (180 hari)

function getWibParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function daysBetween(dateStrA, dateStrB) {
  const a = new Date(`${dateStrA}T00:00:00Z`).getTime();
  const b = new Date(`${dateStrB}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return Infinity;
  return Math.floor(Math.abs(b - a) / 86400000);
}

function buildDailySvg(todayData, totalPublished, totalBank) {
  const cards = todayData.items.slice(0, 3);
  const accentMap = { en: "#74c0fc", ja: "#ffd43b", zh: "#69db7c" };

  const cardWidth = 256;
  const gap = 22;
  const startX = 34;

  const cardsMarkup = cards
    .map((item, idx) => {
      const x = startX + idx * (cardWidth + gap);
      const badgeBg = accentMap[item.lang] || "#ffd43b";
      const meaningShort = item.meaning.length > 42 ? item.meaning.slice(0, 39) + "..." : item.meaning;
      return `
      <g transform="translate(${x}, 102)">
        <!-- Hard shadow -->
        <rect x="6" y="6" width="${cardWidth}" height="184" rx="16" fill="#111111" />
        <!-- Card body -->
        <rect width="${cardWidth}" height="184" rx="16" fill="#ffffff" stroke="#111111" stroke-width="3" />
        <!-- Badge bahasa + shadow -->
        <rect x="20" y="20" width="80" height="26" rx="8" fill="#111111" />
        <rect x="18" y="18" width="80" height="26" rx="8" fill="${badgeBg}" stroke="#111111" stroke-width="2" />
        <text x="58" y="35.5" text-anchor="middle" font-size="11" font-weight="800" fill="#111111">${escapeXml(item.langLabel)}</text>
        <!-- Konten kata -->
        <text x="18" y="96" font-size="33" font-weight="800" fill="#111111">${escapeXml(item.word)}</text>
        <text x="18" y="122" font-size="12.5" font-weight="700" fill="#1971c2">${escapeXml(item.reading)}</text>
        <line x1="18" y1="138" x2="${cardWidth - 18}" y2="138" stroke="#111111" stroke-width="2" />
        <text x="18" y="162" font-size="12.5" font-weight="700" fill="#111111">${escapeXml(meaningShort)}</text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 348" width="880" height="348" role="img" aria-label="Daily Vocab Cards Neo-Brutalism">
  <defs>
    <pattern id="dots" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.2" fill="#111111" fill-opacity="0.14" />
    </pattern>
  </defs>
  <g font-family="'Space Grotesk', 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif">
    <!-- Latar krem kertas + pola titik -->
    <rect x="1.5" y="1.5" width="877" height="345" rx="22" fill="#fff8e7" stroke="#111111" stroke-width="3" />
    <rect x="1.5" y="1.5" width="877" height="345" rx="22" fill="url(#dots)" />

    <!-- Header -->
    <text x="34" y="38" font-size="11.5" font-weight="800" letter-spacing="1.4" fill="#111111">ENGLISH • 日本語 • 中文</text>
    <text x="846" y="38" text-anchor="end" font-size="12" font-weight="700" fill="#3f3f46">Update ${escapeXml(todayData.updated_at)}</text>
    <text x="34" y="72" font-size="27" font-weight="900" letter-spacing="-0.5" fill="#111111">Kosakata Hari Ini (${escapeXml(todayData.date)})</text>

    <!-- 3 Kartu Neo-Brutalism -->
    ${cardsMarkup}

    <!-- Footer -->
    <line x1="34" y1="312" x2="846" y2="312" stroke="#111111" stroke-width="2" />
    <text x="34" y="331" font-size="11.5" font-weight="700" fill="#3f3f46">Arsip: ${totalPublished} / ${totalBank} kata tayang  •  Anti-duplikat ${COOLDOWN_DAYS} hari  •  Otomatis via GitHub Actions</text>
  </g>
</svg>`;
}

function main() {
  mkdirSync("data", { recursive: true });
  mkdirSync("assets", { recursive: true });

  const bankPath = join("data", "bank.json");
  const todayPath = join("data", "today.json");
  const publishedPath = join("data", "published.json");

  const bank = readJson(bankPath, []);
  if (!bank.length) {
    throw new Error("data/bank.json kosong atau tidak ditemukan.");
  }

  let published = readJson(publishedPath, []);
  const existingToday = readJson(todayPath, null);
  const wib = getWibParts(new Date());
  const dateStr = `${wib.year}-${wib.month}-${wib.day}`;
  const updatedAt = `${dateStr} ${wib.hour}:${wib.minute} WIB`;

  // Jika hari ini sudah punya kata terpilih, JANGAN ganti kata lagi (tetap 1 kata/hari)
  let picked = [];
  if (
    existingToday &&
    existingToday.date === dateStr &&
    Array.isArray(existingToday.items) &&
    existingToday.items.length > 0
  ) {
    picked = existingToday.items;
    console.log(`Kata untuk ${dateStr} sudah dikunci (${picked.length} kata). Tidak memilih ulang.`);
  } else {
    // Catat tanggal tayang terakhir setiap ID kata
    const lastUsedMap = new Map();
    for (const item of published) {
      const prev = lastUsedMap.get(item.id);
      if (!prev || String(item.date) > String(prev)) {
        lastUsedMap.set(item.id, item.date);
      }
    }

    // Pilih 1 kata per bahasa (EN, JA, ZH) yang belum pernah tayang dalam 180 hari terakhir
    for (const lang of LANG_ORDER) {
      const langBank = bank.filter((item) => item.lang === lang);
      if (!langBank.length) continue;

      // Prioritas 1: belum pernah tayang sama sekali
      const neverUsed = langBank.filter((item) => !lastUsedMap.has(item.id));
      let chosen;

      if (neverUsed.length > 0) {
        chosen = neverUsed[0];
      } else {
        // Prioritas 2: sudah pernah tayang, tapi sudah lewat >= 180 hari
        const cooledDown = langBank
          .filter((item) => daysBetween(lastUsedMap.get(item.id), dateStr) >= COOLDOWN_DAYS)
          .sort((a, b) => String(lastUsedMap.get(a.id)).localeCompare(String(lastUsedMap.get(b.id))));

        if (cooledDown.length > 0) {
          chosen = cooledDown[0];
        } else {
          // Fallback teraman: jika stok bank habis sebelum 180 hari, ambil yang PALING LAMA tidak tayang
          chosen = [...langBank].sort((a, b) =>
            String(lastUsedMap.get(a.id)).localeCompare(String(lastUsedMap.get(b.id))),
          )[0];
        }
      }

      if (chosen) {
        picked.push({ ...chosen, date: dateStr });
      }
    }

    for (const item of picked) {
      const exists = published.some((p) => p.id === item.id && p.date === item.date);
      if (!exists) {
        published.unshift(item);
      }
    }
  }

  const todayData = {
    date: dateStr,
    updated_at: updatedAt,
    items: picked,
  };

  writeFileSync(todayPath, JSON.stringify(todayData, null, 2) + "\n", "utf8");
  writeFileSync(publishedPath, JSON.stringify(published, null, 2) + "\n", "utf8");
  writeFileSync(
    join("assets", "daily-card.svg"),
    buildDailySvg(todayData, new Set(published.map((p) => p.id)).size, bank.length),
    "utf8",
  );

  console.log(`Updated Daily Vocab (${updatedAt}) — ${picked.length} kata aktif hari ini.`);
}

main();
