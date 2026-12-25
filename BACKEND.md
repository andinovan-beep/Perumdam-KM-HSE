# Backend HSE

Jalankan dengan Node.js 22 atau lebih baru. Backend menyajikan frontend dari folder `docs` sehingga situs dan API menggunakan origin yang sama.

Di PowerShell 7, dari folder repository:

```powershell
$env:HSE_USER = 'admin'
$env:HSE_PASSWORD = Read-Host 'Kata sandi backend (minimal 16 karakter)' -MaskInput
node server.cjs
```

Buka `http://127.0.0.1:8080` dan gunakan akun yang dikonfigurasi di atas. Backend ini menggunakan satu akun untuk ruang kerja. Akses multiakun dan persetujuan berdasarkan peran belum tersedia.

Laporan insiden dan inspeksi menerima JPG, PNG, dan WebP. Izin kerja juga menerima PDF. Setiap catatan menerima hingga tiga lampiran dan setiap file dibatasi hingga 10 MB. Catatan dan file disimpan di `.hse-internal` secara default. Untuk mencadangkan backend, hentikan layanan dan salin direktori data lengkap beserta subfolder `uploads`. Unduhan JSON di dashboard berisi catatan dan metadata lampiran.

Untuk akses online, jalankan `node server.cjs` pada hosting Node.js di belakang HTTPS dan gunakan volume persisten untuk `HSE_DATA_DIR`. Jalankan satu proses per direktori data. Port dapat diatur lewat `PORT`. Atur `HSE_HOST` sesuai jaringan internal hosting. GitHub Pages tetap melayani demo statis publik tanpa autentikasi. Jangan masukkan data internal atau data pribadi ke demo. Kata sandi produksi hanya ditetapkan melalui konfigurasi server; jangan simpan kredensial di HTML/JavaScript atau repository. Akses server dari alamat HTTPS yang diberikan hosting Node.js.

## Ruang kerja Supabase

Halaman `docs/pilot.html` memakai Supabase Auth dan Data API untuk draf kebocoran pipa. Migrasi awal ada di `supabase/migrations/20261219000100_hse_pilot_drafts.sql`. Terapkan pada proyek HSE setelah memastikan target, lalu undang akun kerja melalui Supabase Auth. Administrator memasukkan ID pengguna yang sudah diundang ke `hse_pilot_members` dengan peran `operator` atau `member`. Operator bisa melihat draf tim. Anggota hanya bisa membuat, melihat, dan menghapus draf miliknya.

Ruang kerja ini memakai tabel terpisah dari data lama. Unggah foto, pengubahan draf, pengiriman, penugasan, review, dan audit penutupan mengikuti tahap berikutnya dari PRD. Sebelum menggunakan data nyata, uji akses dengan dua anggota dan satu operator serta verifikasi bahwa percobaan membaca atau menghapus draf milik anggota lain gagal.
