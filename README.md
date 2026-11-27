# Latsol

Latihan UTBK dengan 15 soal Pengetahuan Kuantitatif. Sesi latihan menyimpan soal aktif, jawaban, dan saldo koin.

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

Sesi anonim menggunakan cookie HttpOnly. Sesi mendapat tiga koin awal. Setiap soal memberi dua percobaan gratis. Setelah dua jawaban salah, **Buka pembahasan** menampilkan jawaban benar dan pembahasannya seharga 2 koin. Setelah pembahasan dibuka, lanjut ke soal berikutnya gratis. **Lewati** memakai 3 koin dan langsung membuka soal berikutnya. Setelah jawaban benar, **Lanjut** memakai 1 koin untuk membuka soal berikutnya dan gratis untuk melihat hasil di akhir putaran. Biaya ditampilkan sebelum konfirmasi. Debit dan perubahan progres disimpan dalam satu transaksi.

Setiap soal diundi saat ditampilkan dari soal yang belum muncul di putaran itu. Setelah melihat hasil, pilih **Latihan lagi** untuk memulai putaran baru dengan saldo yang sama. Setiap soal kembali memberi dua percobaan. Tamu hanya mendapat soal bertanda `guestEligible: true` di `scripts/questions.mjs`. Progres tamu tersimpan selama cookie masih tersedia, dan tamu perlu masuk untuk menukar kode koin.

## Masuk dengan Discord

1. Buat aplikasi Latsol di [Discord Developer Portal](https://discord.com/developers/applications). Di **OAuth2 → Redirects**, tambahkan `https://latsol.app/api/auth/callback/discord`. Tambahkan `http://localhost:3000/api/auth/callback/discord` jika ingin menguji di lokal.
2. Isi `NUXT_AUTH_BASE_URL` dengan origin aplikasi, `NUXT_AUTH_SECRET` dengan hasil `openssl rand -base64 32`, dan `NUXT_DISCORD_CLIENT_ID` serta `NUXT_DISCORD_CLIENT_SECRET` dengan kredensial dari tab **OAuth2**. Docker Compose membaca variabel ini dari `.env` atau dari lingkungan shell yang menjalankan Compose.
3. Jalankan `pnpm db:setup` untuk penerapan lokal. Di server, `docker compose up -d --wait app` memuat ulang variabel autentikasi dan menerapkan migrasi saat aplikasi mulai.

Latihan tetap bisa digunakan sebagai tamu. Saat masuk dengan Discord, progres tamu di browser tersebut dipindahkan ke akun jika akun belum memiliki sesi latihan. Soal lain ditambahkan ke kumpulan soal yang bisa diundi. Jika akun sudah memiliki progres, aplikasi membuka progres akun dan tetap menyimpan sesi tamu di browser tersebut.

## Masuk dengan Google dan menghubungkan akun

1. Buat OAuth client bertipe **Web application** di Google Cloud Console. Tambahkan `https://latsol.app/api/auth/callback/google` sebagai authorized redirect URI, atau `http://localhost:3000/api/auth/callback/google` untuk lokal. Pakai origin yang sama di `NUXT_AUTH_BASE_URL`. [Panduan Google di Better Auth](https://better-auth.com/docs/authentication/google)
2. Isi `NUXT_GOOGLE_CLIENT_ID` dan `NUXT_GOOGLE_CLIENT_SECRET` di lingkungan aplikasi. Halaman Login dan Pengaturan membaca daftar metode dari konfigurasi server.
3. Untuk memakai kedua metode pada satu akun Latsol, masuk dengan metode yang sudah terhubung. Buka **Pengaturan → Metode login**, lalu pilih **Hubungkan**. Metode baru memakai progres dan saldo akun yang sama, termasuk saat email provider berbeda. [Pengaitan akun di Better Auth](https://better-auth.com/docs/concepts/users-accounts#account-linking)

Untuk menambahkan provider bawaan Better Auth lain, daftarkan kredensialnya di `nuxt.config.ts` dan `server/utils/account-auth.ts`. Kedua halaman akan memuat opsi baru secara otomatis.

## Riwayat soal

Buka **Pengaturan → Riwayat** untuk melihat soal yang pernah kamu jawab benar. Buka satu soal untuk melihat jawaban dan pembahasannya. Cari dengan kata kunci dari topik atau isi soal. Nomor halaman dan kata kunci tersimpan di URL. Riwayat tersedia di putaran berikutnya.

## Opsi Developer

Akun baru dan akun lama mendapat role `user`. Setelah migrasi, atur role lewat database SQLite atau shell Turso. Ganti contoh email dengan email akun Latsol yang ditampilkan di **Pengaturan → Profil**.

```sql
UPDATE auth_user SET role = 'developer' WHERE email = 'akun@example.com';
```

Buka kembali **Pengaturan → Developer** untuk melihat saldo, posisi soal, dan jumlah soal yang sudah dicoba. Di sana kamu bisa menambah koin atau mereset latihan akunmu ke soal pertama dengan saldo yang sama. Untuk mencabut akses, jalankan perintah di atas dengan `role = 'user'`.

## Kode redeem koin

Di **Pengaturan → Developer → Kode redeem**, pilih nominal koin (bawaan 2) dan pilih **Buat kode**. Salin kode berformat `AAAA-BBBB-CCCC` untuk dibagikan. Setiap kode hanya bisa ditukar sekali. Daftar kode terbaru menampilkan kode yang sudah ditukar dan yang masih bisa dibagikan.

Pengguna yang sudah masuk bisa mengetuk tombol saldo koin di halaman latihan untuk menukar kode. Koin langsung masuk ke saldo akun. Pembelian koin belum tersedia.
