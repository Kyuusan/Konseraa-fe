# Panduan Testing Manual Konsera (Browser, Lokal)

Dokumen ini memandu pengujian Konsera dari nol lewat browser: menyiapkan, menjalankan, lalu menguji setiap fitur per peran. Semuanya berjalan lokal (demo UKK), tanpa server produksi.

> **Catatan pembayaran.** Order berbayar memakai **Midtrans Snap sandbox** tanpa ngrok: backend mengecek status langsung ke Midtrans (lihat [Bagian 6](#6-order-berbayar-dengan-midtrans-snap-sandbox)). Skenario lain memakai **tier gratis (Rp 0)** agar cepat. Kartu kredit dan paylater tidak diuji.

## Daftar isi

1. [Persiapan sekali saja](#1-persiapan-sekali-saja)
2. [Menjalankan aplikasi](#2-menjalankan-aplikasi)
3. [Kredensial Google Sign-In](#3-kredensial-google-sign-in)
4. [Akun uji](#4-akun-uji)
5. [Skenario uji per fitur](#5-skenario-uji-per-fitur)
6. [Order berbayar dengan Midtrans Snap (sandbox)](#6-order-berbayar-dengan-midtrans-snap-sandbox)
7. [Yang sengaja tidak dibuat](#7-yang-sengaja-tidak-dibuat)
8. [Masalah umum](#8-masalah-umum)

---

## 1. Persiapan sekali saja

| Kebutuhan | Keterangan |
| --- | --- |
| Go | Untuk menjalankan `konsera-backend`. |
| Node.js + npm | Untuk menjalankan `konsera-frontend`. Jalankan `npm install` sekali di folder frontend. |
| Browser | Chrome atau Edge. Siapkan juga satu jendela **Incognito** untuk login sebagai peran kedua. |
| HP dengan kamera | Hanya untuk uji gate (scan QR). |

**File `.env` backend** (`konsera-backend/.env`) harus sudah berisi: `DB_*` (Aiven), `JWT_SECRET`, `SMTP_*` (agar email terkirim), `KONSERA_FE_URL=http://localhost:3000`, `IMAGE_UPLOAD_*` (upload poster), dan `MIDTRANS_*` (sandbox). Untuk login Google tambahkan tiga variabel di [Bagian 3](#3-kredensial-google-sign-in). Contoh lengkapnya ada di `konsera-backend/.env.example`.

**File `.env.local` frontend** (`konsera-frontend/.env.local`) berisi:

```
KONSERA_API_URL=http://localhost:8080
```

**Database** sudah berada di migrasi **15**. Tidak perlu migrasi ulang dan data lama tidak hilang.

---

## 2. Menjalankan aplikasi

Buka dua terminal.

**Terminal 1, backend** (port 8080):

```powershell
cd "C:\Data_Ahsan\tugas\CODINGAN\UKK XII RPL\konsera-backend"; go run cmd/api/main.go
```

Tunggu sampai muncul log server berjalan. Cek di browser: `http://localhost:8080/ping` harus menjawab `pong`. Dokumentasi API: `http://localhost:8080/swagger/index.html`.

**Terminal 2, frontend** (port 3000):

```powershell
cd "C:\Data_Ahsan\tugas\CODINGAN\UKK XII RPL\konsera-frontend"; npm run dev
```

Buka `http://localhost:3000`.

> Backend juga menjalankan **pengirim pengingat email** otomatis: sekali saat start, lalu tiap 5 menit.

---

## 3. Kredensial Google Sign-In

Tanpa langkah ini, tombol **Continue with Google** menampilkan pesan bahwa login Google belum disiapkan. Fitur lain tetap jalan.

1. Buka **https://console.cloud.google.com** dan login dengan akun Google Anda.
2. Klik pemilih project di kiri atas, lalu **New Project**. Beri nama, misalnya `Konsera Lokal`, lalu **Create**. Pastikan project itu yang aktif.
3. Buka menu **APIs & Services → OAuth consent screen**. Di versi terbaru namanya **Google Auth Platform**. Klik **Get started**.
   - **App name**: `Konsera`. **User support email**: email Anda.
   - **Audience**: pilih **External**.
   - **Contact information**: email Anda. Centang persetujuan, lalu **Create**.
4. Buka **Audience**. Status aplikasi biarkan **Testing**. Di **Test users** klik **Add users** dan masukkan email Gmail yang akan dipakai login saat demo. Selama status Testing, hanya email di daftar ini yang bisa login.
5. Buka **Clients**, lalu **Create client**:
   - **Application type**: `Web application`. **Name**: `Konsera localhost`.
   - **Authorized JavaScript origins**: `http://localhost:3000`
   - **Authorized redirect URIs**: `http://localhost:3000/auth/google/callback`
   - Klik **Create**.
6. Salin **Client ID** dan **Client secret**. Secret bisa jadi hanya tampil sekali, jadi klik **Download JSON** sebagai cadangan dan simpan di tempat aman, **bukan** di folder repo.
7. Buka `konsera-backend/.env` dan tambahkan di baris paling bawah:

   ```
   GOOGLE_CLIENT_ID=isi-client-id-anda
   GOOGLE_CLIENT_SECRET=isi-client-secret-anda
   GOOGLE_REDIRECT_URL=http://localhost:3000/auth/google/callback
   ```

8. Hentikan backend (`Ctrl+C`) lalu jalankan lagi.

Scope yang diminta hanya `openid email profile`, jadi tidak perlu verifikasi Google.

---

## 4. Akun uji

Email dan password akun uji ada di `konsera-frontend/.env.test-accounts.local`. File ini tidak di-commit; buka di editor Anda sendiri.

| Variabel | Peran | Login di |
| --- | --- | --- |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Super admin | `/admin/login` |
| `ORGANIZER_EMAIL` / `ORGANIZER_PASSWORD` | Organizer (sudah terverifikasi) | `/login` |
| `CUSTOMER_EMAIL` / `CUSTOMER_PASSWORD` | Pembeli | `/login` |
| `AHSAN_EMAIL` / `AHSAN_PASSWORD` | Pembeli kedua | `/login` |
| `ORG_LINTAS_*`, `ORG_AURORA_*` | Organizer pemilik event katalog | `/login` |

Akun gatekeeper dibuat sendiri oleh organizer di skenario G.

> Tips: pakai jendela biasa untuk satu peran dan jendela **Incognito** untuk peran lain, supaya tidak perlu bolak-balik logout.

---

## 5. Skenario uji per fitur

Urutan di bawah saling menyambung: event yang dibuat di C dipakai sampai K. Setiap langkah punya **hasil yang diharapkan** (✅).

### A. Login dengan Google

1. Buka `http://localhost:3000/login`. Hanya ada satu tombol sosial, **Continue with Google**; tombol Apple sudah dihapus.
2. Klik tombol itu, pilih akun Gmail yang ada di daftar *Test users*.
   - ✅ Kembali ke Konsera dalam keadaan login. Akun baru diarahkan ke `/profiling` (pilih genre); akun lama langsung ke beranda.
   - ✅ Kalau email Gmail itu sudah terdaftar dengan password, akunnya **disambungkan**, bukan dibuat ganda.
3. Uji batal: klik Google lagi lalu tekan **Cancel** di layar Google.
   - ✅ Kembali ke `/login` dengan pesan error yang ramah.

### B. Katalog: rating organizer

1. Buka `/events`.
   - ✅ Kartu event dari organizer yang punya review menampilkan ⭐ dan angka rating (misalnya `4.5`) di pojok kanan bawah.
2. Buka panel filter, pilih **Organizer rating → 4 stars and up**.
   - ✅ Hanya event dari organizer dengan rata-rata ≥ 4 yang tersisa. Organizer tanpa review ikut tersaring.
   - ✅ Label harga tertulis **Starting price (Rp)**.
3. Buka salah satu event.
   - ✅ Di bawah judul ada kolom **Organizer** berisi nama dan `x.x / 5 from N reviews`, atau `No reviews yet`.

### C. Organizer: event baru dengan jendela penjualan dan multi-entry

Login sebagai **organizer** (`ORGANIZER_*`).

1. Buka `/organizer/events/new` dan isi wizard. Buat **satu sesi besok** dengan jam mulai **1–2 jam lebih awal dari jam sekarang** (misalnya sekarang 14:00, sesi besok mulai 12:30). Dengan begitu email pengingat H-1 terkirim hari ini, dan uji gate dilakukan besok.
2. Di langkah **Tickets**, buat tiga tier:

   | Tier | Harga | Sales open | Sales close | Multi-entry pass |
   | --- | --- | --- | --- | --- |
   | `Festival Free` | 0 | kosong | kosong | mati |
   | `Weekend Pass` | 0 | kosong | kosong | **nyala** |
   | `Presale Besok` | 50000 | besok jam 10:00 | kosong | mati |

   - ✅ Kalau *Sales close* diisi lebih awal dari *Sales open*, muncul error **Sales must close after they open.**
3. Kirim untuk review.
4. Login sebagai **admin** (Incognito, `/admin/login`) → **Events** → setujui event itu.
   - ✅ Event tampil di katalog.
5. Kembali ke organizer, buka detail event.
   - ✅ Tabel tier menandai `Weekend Pass` dengan label **Multi-entry**.

### D. Pembeli: pilih tiket dan checkout gratis

Login sebagai **customer** (`CUSTOMER_*`).

1. Buka event dari skenario C → **Get tickets**.
   - ✅ `Presale Besok` redup dan bertuliskan **Sales open …(tanggal)**, tanpa tombol jumlah.
   - ✅ `Weekend Pass` punya lencana **Multi-entry pass** dan keterangan *You can leave and come back in during the show.*
2. Pilih 1 `Festival Free` dan 1 `Weekend Pass` → **Hold tickets** → checkout → konfirmasi.
   - ✅ Order langsung **Paid** (gratis) dan tiket muncul di `/tickets`.
   - ✅ Dalam ±5 menit masuk email **konfirmasi pesanan** ke email customer (lihat [H](#h-pengingat-email-dan-preferensi)).

### E. Q&A per event

1. **Customer**: buka event → tab **Q&A**. Tulis pertanyaan, misalnya *"Boleh bawa kamera?"*, lalu **Post question**.
   - ✅ Pertanyaan muncul dengan nama dan waktu. Ada tombol **Delete** karena itu milik sendiri.
   - ✅ Pesan 1 karakter ditolak: *Write at least 2 characters.*
2. **Organizer**: buka lonceng notifikasi.
   - ✅ Ada notifikasi pertanyaan baru. Kliknya membuka event langsung di tab Q&A.
3. **Organizer**: klik **Answer** di bawah pertanyaan, tulis jawaban → **Post answer**.
   - ✅ Jawaban diberi label hijau **Organizer**.
   - ✅ Customer mendapat notifikasi jawaban baru.
4. **Customer**: klik **Delete** pada pertanyaannya sendiri.
   - ✅ Pertanyaan hilang dari daftar.
5. Saat logout, tab Q&A hanya bisa dibaca dan menampilkan tombol **Sign in**.

### F. Laporan (report) dan moderasi admin

1. **Customer kedua** (`AHSAN_*`): di tab Q&A, klik **Report** di bawah post orang lain. Pilih alasan, isi detail (opsional) → **Send report**.
   - ✅ Muncul *Thanks for letting us know*.
   - ✅ Melaporkan post yang sama lagi ditolak: *You already reported this…*
2. Pada event yang punya review, klik **Report** di bawah review orang lain. Tombol ini tidak muncul di review milik sendiri.
3. Di halaman event (kolom kanan, di bawah peta kursi) klik **Report this event**.
4. **Customer**: buka `/orders`, pada order yang sudah dibayar klik **Report a problem** (keluhan pesanan).
5. **Admin**: buka **Reports** di sidebar (`/admin/reports`).
   - ✅ Tab **Open** berisi semua laporan: jenis (Review / Q&A post / Event / Order), alasan, pelapor, dan waktu.
   - Klik **Handle** pada laporan post Q&A, centang **Hide this post…**, isi catatan → **Resolve**.
   - ✅ Laporan pindah ke tab **Handled** dengan status **Resolved**. Post Q&A hilang dari halaman event.
   - Klik **Handle** pada laporan lain → **Dismiss**.
   - ✅ Statusnya **Dismissed** dan kontennya tetap tampil.

### G. Gatekeeper: scan tiket dan multi-entry

Gerbang dibuka **2 jam sebelum** sesi mulai dan ditutup **1 jam setelah** sesi berakhir. Uji ini dilakukan pada hari sesi, di dalam jam itu. Kalau gerbang belum buka, hasil scan memang **Gate not open**.

1. **Organizer**: `/organizer/gatekeepers` → **Add gatekeeper**. Isi nama dan email `.test`, centang event dari C → simpan. Catat password yang ditampilkan.
2. Login sebagai gatekeeper (Incognito, `/login`).
   - ✅ Otomatis masuk ke `/gate`. Pilih sesi, lalu izinkan kamera laptop.
3. **Customer**: buka `/tickets` → tiket `Weekend Pass`.
   - ✅ QR tampil dan berganti tiap 30 detik. Setiap QR berlaku 5 menit.
4. **Foto QR itu dengan kamera HP**, lalu arahkan foto di layar HP ke webcam laptop di halaman `/gate`.
   - ✅ Scan pertama: **berhasil (hijau)**.
   - ✅ Scan kedua tiket yang sama: tetap berhasil dengan pesan **Multi-entry pass. Let them in again.**
5. Ulangi dengan tiket `Festival Free`.
   - ✅ Scan pertama berhasil. Scan kedua ditolak sebagai **duplikat**.

### H. Pengingat email dan preferensi

Pengirim berjalan saat backend start dan tiap 5 menit, ke email akun pembeli. Pastikan `SMTP_*` sudah benar.

| Email | Kapan terkirim |
| --- | --- |
| Konfirmasi pesanan | Order baru dibayar (maksimal 1 hari lalu). |
| Pengingat bayar | 10–20 menit sebelum batas bayar order yang belum lunas. |
| Pengingat H-3 / H-1 | 3 hari / 1 hari sebelum sesi. Juga muncul sebagai **notifikasi in-app**. |

1. Setelah skenario D, cek inbox customer: ✅ email konfirmasi ada.
2. Karena sesi C berlangsung besok, dalam ±5 menit: ✅ email **pengingat H-1** masuk dan lonceng notifikasi menampilkannya. Klik notifikasi membuka `/tickets`.
3. Buka `/profile` → bagian notifikasi.
   - ✅ Hanya ada satu switch, **Show reminders by email**. Push dan SMS sudah tidak ada.
   - Matikan switch. Pengingat H-3/H-1 berikutnya hanya muncul in-app. Email konfirmasi dan pengingat bayar tetap terkirim.

### I. Admin System: biaya platform dan maintenance

Login sebagai **admin** → **System** (`/admin/system`).

**Biaya platform**

1. Di **Platform fee**, pilih **Every event (default)**, isi `5` → **Set fee**.
   - ✅ Baris baru muncul dengan status **In force**.
2. Tambah fee **One event** untuk event C sebesar `8`.
   - ✅ Kedua baris aktif. Fee event mengalahkan fee default.
3. **Customer**: hold 1 tiket berbayar di event lain, lalu buka checkout.
   - ✅ Ringkasan menampilkan baris biaya platform sesuai fee yang berlaku (5%), dibayar pembeli di atas harga tiket.
   - Fee hanya berlaku untuk order baru, dan payout organizer tidak dipotong.
4. Hapus fee dengan ikon tempat sampah.
   - ✅ Fee sebelumnya untuk target yang sama berlaku lagi. Tanpa fee sama sekali, checkout tidak mengenakan biaya platform.

**Maintenance mode**

1. Nyalakan switch **Maintenance mode**, isi pesan misalnya *"Upgrade sistem, kembali pukul 22:00 WIB"* → **Save**.
2. Di jendela customer, muat ulang halaman mana saja (tunggu hingga ±15 detik).
   - ✅ Muncul halaman **We're tuning up** beserta pesan admin.
   - ✅ Aksi yang sempat terbuka menampilkan *Konsera is down for maintenance…*
3. Di jendela admin, semua halaman `/admin` tetap bisa dipakai.
4. Matikan switch → **Save**.
   - ✅ Dalam ±15 detik situs normal lagi. Membuka `/maintenance` langsung menampilkan **We're back**.

### J. Audit log

Admin → **Audit log** (`/admin/audit-log`).

- ✅ Ada baris untuk tindakan admin sebelumnya: persetujuan event, keputusan laporan, perubahan fee, maintenance, dan **Signed in** setiap kali staf login.
- ✅ Kolom **Request** bisa dibuka dan memperlihatkan rute serta isi permintaan. Password dan token tersamar.
- Gunakan filter **Every action → Approved / Signed in / …**, dan tombol **Older / Newer** untuk berpindah halaman.

### K. Analitik: prediksi kehadiran

Organizer → **Analytics** → pilih event.

- ✅ Bagian **Attendance forecast** tampil.
  - Kalau organizer belum punya sesi lampau dengan tiket terjual: *Not enough history yet…*
  - Kalau sudah ada: tiga kartu berisi **Expected to attend**, **Show-up rate**, dan **Based on**.
- Prediksi dihitung backend: tiket terjual × persentase pemegang tiket yang benar-benar hadir di sesi-sesi organizer yang sudah lewat.

---

## 6. Order berbayar dengan Midtrans Snap (sandbox)

Pembayaran memakai **Midtrans Snap**. Pembeli memilih metode (VA, QRIS, GoPay, dan lain-lain) di jendela Midtrans, bukan di halaman Konsera. Webhook Midtrans tidak bisa mencapai `localhost`, jadi **backend menanyakan status ke Midtrans** sendiri: saat halaman pembayaran dibuka, tiap 5 detik selama halaman itu terbuka, dan tiap 1 menit di latar belakang. Tidak perlu ngrok.

**Sekali saja: client key.** Agar Snap tampil sebagai popup, `MIDTRANS_CLIENT_KEY` di `konsera-backend/.env` harus berisi **Client Key** sandbox (biasanya `SB-Mid-client-…` atau `Mid-client-…`), sedangkan `MIDTRANS_SERVER_KEY` berisi **Server Key** dari akun yang sama. Keduanya ada di Midtrans Dashboard (mode Sandbox) → **Settings → Access Keys**. Restart backend setelah mengubahnya.
- Akun Midtrans baru: key sandbox bisa tanpa awalan `SB-` (misalnya `Mid-client-…`); itu normal. **Signature Secret Key** di halaman yang sama boleh diisi ke `MIDTRANS_SIGNATURE_KEY` (dipakai webhook nanti); pengecekan status tidak membutuhkannya.
- Jika client key kosong atau salah, Konsera **tidak** mengirimnya ke browser. Pembeli dibawa ke halaman Snap penuh (redirect), lalu kembali ke halaman pembayaran Konsera. Alurnya tetap berfungsi.

Langkah uji:

1. Customer: pilih tier berbayar → **Continue to checkout**.
   - ✅ Tidak ada lagi daftar metode; ada kartu "Payment" yang menjelaskan Midtrans.
2. (Opsional) Pasang kode promo, lalu klik **Pay Rp …**.
   - ✅ Jendela Midtrans terbuka dengan total yang sama dengan ringkasan order.
3. Di jendela Midtrans pilih misalnya **BCA Virtual Account**, lalu tutup jendela.
   - ✅ Halaman pindah ke `/payment/{kode}` berjudul **Complete your payment**, status "Waiting for payment", dan hitung mundur sama dengan sisa hold.
   - ✅ Tombol **Continue payment** membuka lagi jendela Midtrans yang sama (nomor VA tetap).
4. Salin nomor VA, buka **Midtrans Payment Simulator** sandbox (`https://simulator.sandbox.midtrans.com`), pilih BCA Virtual Account, tempel nomornya, lalu bayar.
   - Untuk QRIS/GoPay: pakai simulator QRIS dengan URL gambar QR dari jendela Midtrans.
5. Kembali ke tab Konsera dan tunggu ≤ 5 detik (atau klik **Check now**).
   - ✅ Muncul "Payment received", lalu halaman sukses terbuka.
   - ✅ `/orders` menunjukkan **Paid**, tiket terbit di `/tickets`, dan email konfirmasi menyusul.
   - ✅ Metode pembayaran order berubah dari "Midtrans" menjadi bank/channel yang dipakai.
6. Uji batal: buat order baru, buka Midtrans, tutup tanpa membayar, lalu klik **Cancel order** di halaman pembayaran.
   - ✅ Order **Cancelled** dan kuota tier kembali.

> Jalan pintas admin (`PUT /checkout/payments/{id}` dengan `{"status":"success"}`) masih ada untuk darurat, tetapi tidak dibutuhkan lagi.

---

## 7. Yang sengaja tidak dibuat

| Fitur PRD | Alasan |
| --- | --- |
| Aplikasi mobile | Di luar cakupan (web saja). |
| Push notification & SMS | Keputusan user: notifikasi in-app + email saja. |
| Login Apple | Dihapus, hanya Google. |
| WebSocket / real-time | Keputusan user: cukup refresh/polling. |
| Pilih kursi ala bioskop | Pembeli memilih area/tier (misalnya CAT 5). Kursi tidak dipilih per nomor. |
| Partial refund | Keputusan user: refund selalu penuh. |
| Webhook via ngrok | Diganti pengecekan status ke Midtrans; endpoint webhook tetap ada untuk nanti. |
| Redis, PgBouncer, CDN, Kubernetes, enkripsi PII, CSP | Infrastruktur produksi. Demo ini lokal saja. |

---

## 8. Masalah umum

| Gejala | Penyebab & solusi |
| --- | --- |
| "We can't reach Konsera right now" | Backend belum jalan atau `KONSERA_API_URL` salah. Cek `http://localhost:8080/ping`. |
| Tombol Google: "Sign-in with Google is not set up" | Tiga variabel `GOOGLE_*` belum diisi, atau backend belum di-restart. |
| Google: `redirect_uri_mismatch` | Redirect URI di Google Console harus persis `http://localhost:3000/auth/google/callback`, tanpa garis miring di akhir. |
| Google: "Access blocked / app not verified" | Email belum ditambahkan di **Audience → Test users**. |
| Email tidak masuk | Periksa `SMTP_*` di `.env` backend dan folder Spam. Pengirim berjalan tiap 5 menit, dan log backend menulis `[REMINDER]` bila gagal. |
| Scan: "Gate not open" | Sesi belum masuk jam gerbang (2 jam sebelum mulai). |
| Scan: "invalid" | Gatekeeper tidak ditugaskan ke event ini, sesi yang dipilih salah, atau QR sudah lebih dari 5 menit. |
| Klik Pay langsung pindah ke halaman Midtrans (bukan popup) | `MIDTRANS_CLIENT_KEY` kosong atau berisi server key. Isi dengan Client Key sandbox (`SB-Mid-client-…` atau `Mid-client-…`), restart backend. |
| Sudah bayar di simulator tapi tetap "Waiting for payment" | Tunggu ±5 detik atau klik **Check now**. Pastikan backend jalan dan `MIDTRANS_SERVER_KEY` adalah server key sandbox. |
| Situs masih maintenance setelah dimatikan | Tunggu ±15 detik (cache) lalu muat ulang. |
| `Hold tickets` gagal: "not on sale right now" | Tier di luar jendela *Sales open/close*. Ini memang perilaku yang benar. |
