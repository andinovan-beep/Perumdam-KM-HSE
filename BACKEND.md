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

Untuk akses online, jalankan `node server.cjs` pada hosting Node.js di belakang HTTPS dan gunakan volume persisten untuk `HSE_DATA_DIR`. Jalankan satu proses per direktori data. Port dapat diatur lewat `PORT`. Atur `HSE_HOST` sesuai jaringan internal hosting. GitHub Pages tetap melayani versi statis. Akses server dari alamat HTTPS yang diberikan hosting Node.js.
