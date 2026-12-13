# Posko Bangkit

**Platform Koordinasi Kebutuhan hingga Pengiriman Bantuan Bencana (Tanggap Darurat hingga Pemulihan)**  
*Disaster Needs-to-Delivery Coordination Platform (Emergency Response through Recovery)*

Posko Bangkit menghubungkan koordinator posko/warga terdampak, aktor relawan (LSM, CSR perusahaan, komunitas), dan pemerintah daerah/BPBD dalam satu tampilan real-time untuk mencegah duplikasi pengiriman dan menemukan kesenjangan bantuan (`0%` terpenuhi) lebih cepat.

## Fitur Utama

- **Pelaporan Cepat Posko & Warga (< 2 menit)**: Pin lokasi/GPS, foto bukti dampak lapangan terkompresi, dan rincian kelompok rentan (anak, bayi, ibu hamil/menyusui, lansia, disabilitas).
- **Kalkulasi Kebutuhan Otomatis**: Menghitung kebutuhan logistik dasar dari jumlah pengungsi dengan pelacakan `Diminta · Dikomitmenkan · Terkirim · Sisa`.
- **Alur Komitmen & Konfirmasi 1-Ketuk**: Relawan mengklaim kebutuhan, memperbarui status (`Berkomitmen → Dikirim → Tiba`), dan koordinator posko mengonfirmasi penerimaan.
- **Dasbor Pemerintah / BPBD**: Peta status posko, metrik pemenuhan, peringatan kesenjangan prioritas (`0%`), antrean verifikasi laporan, serta ekspor laporan ke **Excel (.xlsx)** dan **PDF (.pdf)**.
- **Mode Pemulihan (Recovery)**: Transisi dari fase darurat ke pelaporan kerusakan rumah, fasilitas umum (sekolah, puskesmas, jembatan), dan pemulihan mata pencaharian.
- **Dwibahasa**: Bahasa Indonesia (default) dan English.

## Teknologi

- React 19 + TypeScript + Vite
- Tailwind CSS v4 + Lucide Icons
- Firebase Authentication (Google Sign-In) & Cloud Firestore + Security Rules
- SheetJS (`xlsx`) & `jsPDF` untuk ekspor laporan

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Aplikasi berjalan di `http://localhost:3000`.

### Build & Validasi

```bash
npm run lint        # Cek TypeScript (tsc --noEmit)
npm run lint:rules  # Cek keamanan firestore.rules
npm run build       # Build produksi ke folder dist/
```

## Deploy ke Vercel

Repositori ini sudah dilengkapi `vercel.json` untuk routing SPA dan header keamanan:

1. Push repositori ini ke GitHub publik Anda.
2. Buka [Vercel](https://vercel.com), klik **Add New Project**, lalu impor repositori GitHub tersebut.
3. Pengaturan build terdeteksi otomatis (`Framework: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
4. *(Opsional)* Jika menggunakan proyek Firebase Anda sendiri, tambahkan environment variables `VITE_FIREBASE_*` sesuai `.env.example` di **Vercel → Settings → Environment Variables**.
5. Klik **Deploy**.

### Penting: Aktifkan Login Google di Domain Vercel

Agar fitur **Masuk dengan Google** berfungsi di URL `.vercel.app` Anda:

1. Buka [Firebase Console](https://console.firebase.google.com/) → pilih proyek Firebase Anda.
2. Masuk ke **Authentication → Settings → Authorized domains**.
3. Klik **Add domain** dan masukkan domain produksi Vercel Anda (misalnya `posko-bangkit.vercel.app`) serta domain preview jika diperlukan.
4. Untuk memperbarui aturan keamanan database: `firebase deploy --only firestore:rules`.

## Lisensi

Proyek ini dirilis di bawah lisensi [Apache-2.0](./LICENSE).
