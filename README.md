# Daily Vocab Cards (Inggris • Jepang • Mandarin)

Web app _flashcard_ kosakata harian minimalis yang menampilkan 1 kata **English**, 1 kata **日本語 (Jepang)**, dan 1 kata **中文 (Mandarin)** setiap hari.

Data harian, arsip, dan banner SVG di bawah diperbarui otomatis setiap hari pukul **07:00 WIB** via **GitHub Actions** (tanpa dependensi npm eksternal).

**Live Website:** [https://handika27.github.io/daily-vocab-cards/](https://handika27.github.io/daily-vocab-cards/)

![Daily Vocab Cards](./assets/daily-card.svg)
![Daily Vocab Cards](./assets/daily-card.svg)

## Fitur Utama

- **Flashcard 3D Interaktif:** Ketuk kartu untuk membalik dan melihat pelafalan, arti bahasa Indonesia, dan contoh kalimat.
- **Audio Pelafalan Gratis:** Menggunakan `window.speechSynthesis` bawaan browser (`en-US`, `ja-JP`, `zh-CN`).
- **Tab Arsip + Filter Bahasa:** Ulang kembali semua kosakata dari hari-hari sebelumnya.
- **Streak Otomatis:** Workflow GitHub Actions memakai identitas akun GitHub kamu (`Handika27`) agar commit harian tercatat di _contribution graph_.

## Cara Menjalankan Lokal

1. Jalankan skrip untuk memperbarui paket harian & banner SVG:
   ```bash
   node scripts/pick-daily-word.mjs
   ```
2. Buka `index.html` menggunakan ekstensi **Live Server** di VS Code.

## Catatan Penting untuk Commit Streak

Pastikan file `.github/workflows/daily-vocab.yml` memakai **email akun GitHub kamu** yang terverifikasi di bagian `git config user.email`, dan aktifkan GitHub Pages di **Settings → Pages → Branch: `main` / `(root)`**.
