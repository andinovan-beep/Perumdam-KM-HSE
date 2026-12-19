# Pembaruan tampilan PDAM Makassar

Jalankan **MULAI.cmd** di Windows, lalu buka **http://127.0.0.1:8765/**. Hentikan server lama dengan Ctrl+C sebelum menjalankan versi baru. Untuk sistem lain, gunakan `python server.py` seperti pada PANDUAN.txt.

Simpan `index.html`, `ui.css`, `ui.js`, `logo-pdam.png`, dan `server.py` dalam folder yang sama. Seluruh aset berjalan lokal tanpa CDN.

- Identitas PDAM, sidebar hijau tua, dashboard dengan kartu ringkasan, grafik pencatatan, distribusi area, dan status catatan izin.
- Halaman terpisah untuk temuan, inspeksi, insiden, dan izin kerja. Navigasi dapat digeser horizontal di ponsel.
- Pencarian dan filter status izin, dengan detail catatan terpilih.
- Ekspor temuan CSV mengikuti periode, area, status, dan pencarian yang sedang dipilih. Cadangan JSON tetap mencakup seluruh data.
- Data dan format penyimpanan lama tetap kompatibel. Angka dashboard berasal dari catatan tersimpan; instalasi tanpa data memakai contoh awal yang sudah tersedia.

## Lingkup versi ini

Ini adalah pembaruan antarmuka prototipe lokal, belum seluruh MVP dalam PRD. Login individual, pembatasan peran/area, alur persetujuan resmi, tautan lengkap antarmodul pekerjaan jaringan, unggahan foto, audit log, serta checklist empat tahap belum diimplementasikan. Status izin tetap Diajukan, Ditinjau, dan Ditutup sebagai catatan lokal.

Grafik mengelompokkan tanggal catatan menurut bulan. Daftar terbaru diurutkan berdasarkan tanggal catatan, bukan log waktu aktivitas. Area grafik mencakup gabungan insiden dan inspeksi. Masa berlaku lewat dihitung dari tanggal akhir izin yang belum ditutup.

## Verifikasi

Uji Chrome headless lulus untuk navigasi, pemuatan logo/grafik, penyimpanan temuan/inspeksi/insiden/izin, perubahan status izin, pencarian, ekspor CSV sesuai filter, persistensi setelah reload, dan tata letak 390 px tanpa overflow halaman. Tidak ditemukan exception JavaScript.

Jalankan ulang dengan `node test_ui.cjs`; Node.js 22+ dengan WebSocket bawaan, Python 3 dan Chrome diperlukan. Variabel `HSE_TEST_PYTHON` dan `HSE_TEST_CHROME` dapat menentukan lokasi executable. Uji menggunakan data terpisah di `.qa`, bukan data pengguna.

## Penggabungan repositori

Modul pekerjaan jaringan dan validasi server dari repositori sebelumnya dipertahankan, termasuk pemeriksaan tiket duplikat dan kelengkapan checklist sebelum penutupan. Demo statis GitHub Pages di folder `docs` kini menggunakan tampilan terbaru. Buka https://andinovan-beep.github.io/Perumdam-KM-HSE/ tanpa memasang Python. Data demo disimpan di browser masing-masing, bukan server bersama.
