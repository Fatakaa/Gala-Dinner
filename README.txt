ONEderland Gala 2026 – Voice Guestbook

FILES
- index.html  : halaman untuk tamu/user
- admin.html  : halaman khusus organiser/admin
- styles.css  : stylesheet utama yang digunakan kedua halaman
- admin.css   : stylesheet tambahan khusus halaman admin

CARA MENGGUNAKAN
1. Letakkan keempat file dalam folder/direktori yang sama.
2. Buka index.html untuk halaman tamu.
3. Buka admin.html untuk halaman organiser/admin.
4. Jika di-hosting, upload semua file ke folder/domain yang sama.

CATATAN
- Sebagian style yang dibuat secara dinamis oleh JavaScript tetap ditulis saat runtime.
- Kedua halaman menggunakan localStorage dengan key yang sama. Data masih tersimpan
  per browser/perangkat dan belum tersinkron antarperangkat.
- Halaman admin belum dilindungi autentikasi server. Memisahkan file HTML bukan
  pengamanan akses; jangan publikasikan admin.html secara terbuka jika data harus dibatasi.
