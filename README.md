# Spot GTD

Halaman registrasi spot GTD (FCFS) dengan verifikasi holder NFT on-chain di Robinhood Chain.

- `index.html` — halaman publik (GitHub Pages). Cek syarat jalan murni dari browser ke RPC.
- `Code.gs` — backend registrasi (Google Apps Script). Data pendaftar masuk ke Google Sheet.

## Cara menyambungkan backend registrasi

1. Buat Google Spreadsheet baru (nama bebas, mis. "Spot GTD").
2. Menu **Extensions → Apps Script**. Hapus isi editor, tempel seluruh isi `Code.gs`.
3. **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy, salin URL-nya (akhiran `/exec`).
4. Buka `index.html`, isi `appsScriptUrl` di bagian CONFIG dengan URL itu. Push ulang.

Selesai — pendaftaran aktif, kuota FCFS ditegakkan di server, wallet dobel ditolak,
dan kepemilikan NFT diverifikasi ulang saat mendaftar.

## Ganti koleksi / kuota

Ubah nilai di bagian CONFIG pada `index.html` **dan** di bagian atas `Code.gs`
(kontrak NFT, syarat minimal, kuota) — keduanya harus sama.
