# Latsol

Latihan UTBK dengan 15 soal Pengetahuan Kuantitatif. Sesi latihan menyimpan soal aktif, jawaban, dan saldo kredit.

## Pengembangan lokal

Gunakan versi Node.js yang tercantum di package.json. Perintah berikut memasang dependensi, menyiapkan data, dan menjalankan aplikasi.

```sh
pnpm install
pnpm db:setup
pnpm dev
```

`db:setup` menjalankan migrasi Drizzle dan mengisi 15 soal awal di `.data/latsol.db`. Perintah ini dapat dijalankan kembali tanpa menghapus progres latihan. Soal ditulis di `scripts/questions.mjs`.

```sh
pnpm typecheck
pnpm build
```

## Turso

Gunakan basis data Turso Cloud dengan mesin libSQL. Set `NUXT_DATABASE_URL` ke URL `libsql://` dan `NUXT_DATABASE_AUTH_TOKEN` ke token server. Jalankan `pnpm db:setup` dengan kedua variabel tersebut untuk menerapkan skema dan mengisi soal, lalu gunakan variabel yang sama di lingkungan penerapan Nuxt.

Sesi anonim menggunakan cookie HttpOnly. Sesi mendapat tiga kredit awal. Melewati soal atau membuka pembahasan setelah jawaban salah masing-masing memakai satu kredit. Debit dan perubahan progres disimpan dalam satu transaksi. Progres dapat dilanjutkan di browser yang sama selama cookie masih tersedia.
