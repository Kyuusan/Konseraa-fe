# backend-alignment.md — Kesesuaian Frontend ↔ Backend Konsera

> **Status per 26 Nov 2026**, dicek terhadap backend commit `5261fe0` dan frontend setelah integrasi auth.
> Backend dipegang tim lain dan **tidak disentuh** oleh frontend. Dokumen ini adalah bahan diskusi dengan tim backend.
> Kontrak yang berlaku adalah backend asli (`konsera-backend/internal/server/routes.go` + models + DTO), **bukan** `openapi-spec.yaml` (sudah usang).
>
> Cara baca: **§1 = daftar permintaan** (yang perlu dibahas). §2 = keputusan bersama. §3 = yang sudah beres. §4–§6 = referensi kontrak.

## 1. Daftar permintaan ke tim backend

Prioritas: **P0** = memblokir pengujian atau membuka celah serius · **P1** = keamanan & aturan bisnis yang disepakati · **P2** = data/endpoint yang dibutuhkan layar.

### P0 — Memblokir

| # | Masalah | Lokasi | Dampak ke FE | Usulan |
|---|---|---|---|---|
| 1 | **Database tidak bisa dijangkau.** `konseradb-konsera.d.aivencloud.com` tidak ada di DNS (dicek lewat DNS lokal dan 8.8.8.8, 26 Nov). Backend berhenti saat start: `lookup … no such host` | Aiven console | Backend tidak bisa dijalankan sama sekali | Nyalakan lagi layanan Aiven (paket gratis mati otomatis bila lama tidak dipakai), atau beri `DB_HOST`/`DB_PORT` baru |
| 2 | **`.env.example` di copy lokal berisi nilai asli** (password DB, app password Gmail, JWT secret). File ini dilacak git | `.env.example` (perubahan lokal, belum di-commit) | Bila ter-commit, semua secret bocor ke repo | Kembalikan ke placeholder (`git checkout .env.example`). Bila sempat ter-push/terbagi, ganti password DB, app password Gmail, dan `JWT_SECRET` |
| 3 | **Login & register gagal bila email gagal terkirim.** Login menolak bila notifikasi login gagal; OTP dikirim di dalam transaksi register | `services/user/user_services.go` `Login`, `CreateUser` | SMTP bermasalah = auth mati total | Notifikasi login dikirim tanpa menggagalkan login (log saja). Register boleh tetap gagal bila OTP gagal |
| 4 | **OTP berawalan 0 terkirim 5 digit.** `GenerateOTP` → `int`, jadi `012345` tampil `12345` di email; kolom OTP FE 6 digit (±10% pendaftar) | `utils/generatorOTP.go`, template `otp_register.html` | Pendaftar tidak bisa memasukkan kode | Format `%06d` di email (dan sebaiknya simpan sebagai string) |
| 5 | **Akun belum terverifikasi terkunci.** Login akun `pending_verification` hanya membalas "Account is not active yet" tanpa `profile_id`, padahal `resend-otp` butuh `profile_id` | `services/user` `Login`, `ResendOTP` | Pendaftar yang menutup halaman OTP tidak bisa verifikasi lagi | `resend-otp` menerima `email`, atau login mengembalikan `profile_id` untuk akun belum aktif |
| 6 | **Promo tidak memotong tagihan Midtrans.** Snap dibuat saat `POST /checkout/bookings`; promo baru bisa dipasang sesudahnya (`POST /checkout/bookings/:id/promo`) | `services/checkout` `Checkout`, `services/promo` `Apply` | Pembeli ditagih harga penuh walau promo terpasang | Terima `promo_code` di `POST /checkout/bookings` sebelum Snap dibuat, atau buat ulang Snap setelah promo |
| 7 | **Risiko oversell.** Request Snap tanpa `expiry`, sedangkan booking kedaluwarsa 1 jam dan stoknya dilepas. Bayar setelahnya tetap menerbitkan tiket lewat webhook | `services/midtrans` `CreateSnapTransaction`, `ApplyPaymentNotification` | Tiket bisa terjual melebihi kuota | Kirim `expiry` 60 menit ke Snap; tolak/refund notifikasi `success` untuk booking yang sudah `expired` |
| 8 | **`gross_amount` bisa desimal.** Fee `round(subtotal×rate)/100` → mis. 7.5% × Rp65.500 = Rp4.912,5. Midtrans IDR butuh bilangan bulat | `repository/checkout` `Checkout` | Transaksi berisiko ditolak Midtrans | Bulatkan fee (dan total) ke rupiah utuh |

### P1 — Keamanan & aturan bisnis yang disepakati

| # | Masalah | Backend sekarang | Aturan yang disepakati / usulan |
|---|---|---|---|
| 9 | **Kepemilikan sub-resource** | Sesi, tier, inventory, lineup, venue/section/seat bisa diubah organizer mana pun | Cek pemilik event/venue seperti pada `PUT /events/:id` |
| 10 | **Status review** | Pemilik review bisa mengubah `status` review sendiri; admin **tidak bisa** menyembunyikan review orang lain (query memfilter `user_id = pemanggil`); `GET /community/reviews` ikut mengembalikan yang `hidden` | `status` hanya untuk admin (endpoint moderasi), list publik hanya `visible` |
| 11 | **Syarat review** | Tanpa cek kehadiran, waktu, maupun jumlah foto | Hanya penonton yang sudah check-in, setelah event selesai, maks 3 foto |
| 12 | **QR statis** | `qr_token` tetap dan ikut terkirim di response tiket | QR dinamis 30 detik (PRD §7.1) dari endpoint khusus; jangan kirim token mentah di list tiket |
| 13 | **Alur status event** | Organizer tidak bisa mengubah status sama sekali → tidak ada jalan `draft → pending_review`. Setelah publish, semua field masih bisa diedit | Endpoint "submit for review" untuk organizer; setelah `published` hanya `banner_url` & `description` yang boleh diubah; approve admin langsung `published` |
| 14 | **Refund** | Diputuskan admin (route admin-only), nominal diisi pembeli, tanpa cek H-7, tanpa cek tiket ditransfer, tanpa alasan penolakan | Refund penuh per pesanan (nominal dari BE), diputuskan **organizer** pemilik event, tutup 7 hari sebelum acara (zona venue), ditolak bila ada tiket ditransfer, simpan alasan penolakan; admin boleh force majeure |
| 15 | **Transfer tiket** | `to_user_id` (UUID), langkah accept/reject/cancel, tanpa kunci H-1 | Kirim ke **email** penerima, langsung berlaku, tidak bisa dibatalkan, terkunci H-1 |
| 16 | **Check-in & gatekeeper** | Body wajib `ticket_id` + `result` (diabaikan server); tidak ada akun/penugasan gatekeeper; check-in tidak cek penugasan | Terima `qr_token` (yang dibaca scanner), hapus `result` dari body; endpoint organizer membuat akun gatekeeper + tabel penugasan per event; validasi penugasan di `POST /check-ins` |
| 17 | **Promo milik organizer** | Promo tanpa `organizer_id`; `event_id = null` = berlaku di seluruh platform; edit/hapus tidak dibatasi | Promo milik organizer (null = semua event organizer itu); promo yang sudah dipakai tidak boleh diedit/dihapus, hanya dimatikan |
| 18 | **Urutan komisi** | `commission_rate_override` organizer dipakai **sebelum** setting per event | Konfirmasi: rules FE berasumsi event → organizer → global (paling spesifik menang) |

### P2 — Data & endpoint yang dibutuhkan layar

| # | Kebutuhan | Dipakai layar FE |
|---|---|---|
| 19 | **Katalog publik:** `GET /events` tanpa login, hanya `published`, filter (kota, tanggal, genre, harga), sort, pagination, `starts_at` (sesi pertama), venue & nama kategori ter-join; `category_ids` terisi; lookup by **slug** | Home, explore, detail event |
| 20 | **Akun:** `GET/PUT /users/me` (profil `user_profiles`), `GET/PUT` preferensi (sekarang hanya POST sekali), ganti password, lupa/reset password, refresh token, logout; opsional `verify-otp` mengembalikan token | Profile, profiling, forgot/reset password |
| 21 | **Data ter-join:** booking + `booking_items` + event/sesi/venue/metode bayar (order history); tiket + event/sesi/tier/kursi/venue/holder (e-ticket) | Orders, my tickets, e-ticket, payment success |
| 22 | **Kolom baru:** `venues.timezone` (IANA), izin keramaian per event | Semua tampilan waktu, wizard & review event admin |
| 23 | **Upload dokumen privat:** KTP/NIB organizer dan izin keramaian (bukan host gambar publik seperti ImgBB) | Pengajuan organizer, wizard event |
| 24 | **Area organizer:** dashboard/analytics/penjualan, refund per event, payout milik organizer | Organizer dashboard, analytics, refunds, payouts |
| 25 | **Area admin:** daftar user + ubah status, ringkasan keuangan/GMV, antrean event pending & verifikasi, kandidat payout dengan angka **dihitung BE** (sekarang `POST /admin/payouts` menerima gross/komisi/net dari client) | Admin dashboard, users, verifications, events, transactions |
| 26 | **Statistik check-in** per sesi | Gate stats, organizer analytics |
| 27 | **Notifikasi otomatis** (booking, pembayaran, refund, verifikasi) — sekarang hanya admin yang bisa membuat | Notification center semua role |
| 28 | **Wizard event:** endpoint batch kursi (grid 26×60 = 1.560 request satu per satu) | Create event |
| 29 | **Client key Midtrans** untuk popup Snap (bila opsi popup dipilih, lihat §2) | Checkout |
| 30 | File migrasi `down` untuk `000002`/`000003` (`000001.down` kosong) | — |

## 2. Keputusan yang perlu disepakati FE + BE

| Topik | Pilihan | Catatan |
|---|---|---|
| **Pembayaran** | (a) Midtrans **Snap** seperti sekarang: metode bayar dipilih di halaman Midtrans, pemilih metode & halaman instruksi VA/QRIS buatan FE tidak dipakai. (b) Midtrans **Core API**: BE mengembalikan nomor VA/QRIS, UX FE yang sudah disetujui tetap dipakai | **Diputuskan 9 Des 2026: (a) Snap popup** (permintaan pemilik BE). Snap dibuat saat `POST /checkout/bookings/:id/pay` tanpa `payment_method_id` (setelah promo, dengan `expiry` = sisa hold), jadi #6 dan #7 tertangani. Status disinkronkan lewat `POST /checkout/bookings/:id/payment-status` + loop 1 menit, tanpa ngrok |
| **Role baru** | Role organizer diberikan saat approve, tapi roles ada di JWT (tanpa refresh) | Tanpa refresh token, FE meminta user login ulang setelah approve |
| **Webhook di lokal** | Midtrans tidak bisa menjangkau `localhost` | Untuk tes lokal: tunnel (ngrok) atau konfirmasi manual admin `PUT /checkout/payments/:id` |

## 3. Sudah beres di backend (sampai `5261fe0`)

- Tiket terbit saat payment `success` (webhook Midtrans atau konfirmasi manual admin).
- Webhook Midtrans dengan verifikasi signature; refund lewat Midtrans.
- Role `organizer` diberikan saat organizer/dokumen di-approve; `GET /organizers` = organizer milik user (admin: semua).
- Booking kedaluwarsa **1 jam** (sesuai kesepakatan), job tiap menit melepas stok cart & booking kedaluwarsa; cancel melepas stok.
- Platform fee dihitung dari `commission_settings`.
- Pembeli hanya bisa membatalkan booking (tidak bisa set `paid`); organizer tidak bisa self-approve; kepemilikan event dicek; status event hanya admin; `user_id`/`organizer_id` dari token.
- Tiket `transferred` tidak bisa di-scan ulang.
- CORS (`CORS_ALLOWED_ORIGINS`) dan upload gambar (lihat §5).
- `.env` lokal sudah berisi `JWT_SECRET`, `SMTP_USERNAME`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`, `KONSERA_FE_URL` (26 Nov). Belum ada `IMAGE_UPLOAD_*` dan `MIDTRANS_*`.

## 4. Fakta dasar backend

| Hal | Nilai |
|---|---|
| Lokasi | `../konsera-backend`. Go + Gin, `database/sql` (tanpa ORM). Database PostgreSQL di Aiven (remote) |
| Base URL lokal | `http://localhost:8080`, **tanpa** prefix `/api/v1`. Swagger `/swagger/index.html`. Health `/ping` |
| Envelope | `{ success, message, data?, error? }`. **Tanpa `meta`/pagination** |
| Status error | Hampir semua error 400 dengan `message` teks Go (mis. `"[ERROR] Invalid email or password"`); `sql.ErrNoRows` → 404; 403 untuk bukan pemilik; tanpa kode `ERR_*` |
| Auth | Header `Authorization: Bearer <jwt>`. HS256, **15 menit**, tanpa refresh/logout. Claims `user_id, name, email, roles[]` |
| Publik | Hanya `/auth/*` (kecuali preferences), `/ping`, `/swagger`, webhook Midtrans. Selainnya wajib login, termasuk `GET /events` |
| Rate limit | Login 5/menit, auth lain 20/menit, sisanya 60/menit per IP |
| Env dibaca kode | `DB_*`, `JWT_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_NAME`, `SMTP_FROM_EMAIL`, `KONSERA_FE_URL`, `CORS_ALLOWED_ORIGINS`, `IMAGE_UPLOAD_PATH`, `IMAGE_UPLOAD_API_KEY`, `MIDTRANS_*`. `SMTP_EMAIL` **tidak** dibaca kode |
| Seed | Roles (`super_admin, admin_event, organizer, customer, gatekeeper`), `commission_settings` global 7.5%. Belum ada akun admin, payment method, kategori |

## 5. Kontrak per domain (backend sekarang vs frontend)

Kolom FE menunjukkan keadaan `src/types/*` sekarang. Nama yang maknanya sama sudah diselaraskan di FE (promo `usage_count/valid_from/valid_until/fixed_amount`, review `visible`, artist `photo_url`, session `session_name`, payment method `type`, payout `scheduled_at`, refund `created_at`).

| Domain | Backend | Frontend / status |
|---|---|---|
| Register | `POST /auth/register { full_name, email, phone, password }` → `UserResponse { id, profile_id, name, email, phone, status }` | ✅ Terhubung (field phone ditambahkan) |
| Verify / resend OTP | `POST /auth/verify-otp { profile_id, code:int }`, `POST /auth/resend-otp { profile_id }`. OTP 5 menit | ✅ Terhubung (`profile_id` di cookie httpOnly 30 menit) |
| Login | `POST /auth/login { email, password }` → `{ token, user }` | ✅ Terhubung (token di cookie httpOnly, redirect per role) |
| Preferensi | Hanya `POST /auth/users/preferences` (sekali) | Belum dipakai (profiling) |
| Venue | Tanpa timezone; lat/long nullable; ada `address, province, country` | FE butuh `timezone` (#22) |
| Event | `venue_id`, `organizer_id`, `category_ids` (kosong saat dibaca), tanpa `starts_at`, lookup by id. `POST /events` tanpa `organizer_id`; poster/banner via `POST /events/:id/images` | FE butuh venue/kategori/`starts_at`/slug (#19) |
| Session | `{ session_name?, start_at, end_at, gate_open_at, gate_close_at, status }`; lineup terpisah `GET /sessions/:id/artists` → `{ artist_id, role, performance_order, stage_time }` | Nama sudah sama; FE menempelkan `artists[]` |
| Ticket tier | Tanpa `available_quota`; kuota di `GET /ticket-tiers/:tier_id/inventory` per sesi | FE memakai `available_quota` |
| Cart | `{ id, ticket_tier_id, event_session_id, seat_id?, quantity, held_until }`, hold 15 menit, maks 6 per item | FE memakai `unit_price, line_total` |
| Booking / checkout | `POST /checkout/bookings { event_id }` → `{ booking, snap_token, redirect_url }`; tanpa `items`; lookup by id; promo `POST /checkout/bookings/:id/promo { code }` | Bergantung keputusan §2 |
| Payment | `{ booking_id, payment_method_id, provider_transaction_id?, amount, status, expires_at?, paid_at? }`; tanpa VA/QRIS | FE memakai `va_number, qr_string` |
| Ticket | `{ id, booking_item_id, owner_user_id, ticket_code, qr_token, qr_token_updated_at, status, watermark_user_hash, issued_at }` | FE butuh data ter-join (#21) |
| Transfer | `POST /tickets/:id/transfers { to_user_id }` → `pending`; `PUT /ticket-transfers/:id { status }` | FE: `to_email`, langsung berlaku (#15) |
| Check-in | `POST /check-ins { ticket_id, event_session_id, result, … }`; hasil `success, duplicate, invalid, expired, not_yet_open, closed`; `GET /check-ins?ticket_id=` | FE: 4 hasil, kirim token QR (#16) |
| Promo | `usage_limit` nullable, tanpa `status`, tanpa pemilik | FE: `status` dihitung, milik organizer (#17) |
| Review | `{ event_id, user_id, booking_id, rating, comment?, photo_urls?, status }`; foto `POST /community/reviews/:id/photos` (mengganti semua) | FE butuh nama penulis |
| Favorit | `GET/POST /community/favorites`, `DELETE /community/favorites/:event_id` | ✅ Cocok (belum dipakai, FE masih cookie demo) |
| Refund | `POST /checkout/refunds { booking_id, payment_id, amount, reason? }`; status `requested/approved/rejected/processed` | FE: alasan enum, kelayakan dari BE (#14) |
| Notification | `{ channel, title?, body?, status?, metadata?, read_at? }`; tandai dibaca `PUT /notifications/:id { read: true }` | FE: `type, link, is_read` |
| Organizer | `POST /organizers` tanpa `user_id`; `GET /organizers` = milik user; verifikasi `{ document_type, document_url }` | Upload dokumen belum ada (#23) |
| Payout | 5 status (`scheduled, processing, paid, failed, on_hold`); angka dikirim client | FE: angka dari BE (#25) |
| Mata uang | NUMERIC, email & Midtrans dalam Rupiah | Keputusan: Rupiah (FE `formatPrice` masih USD) |

### Endpoint upload

Semua `multipart/form-data`, maks **5 MB**, `jpeg/png/webp/gif`, disimpan ke ImgBB (URL publik). Butuh `IMAGE_UPLOAD_PATH` & `IMAGE_UPLOAD_API_KEY`.

| Endpoint | Field | Siapa |
|---|---|---|
| `POST /users/me/avatar` | `file` | user login |
| `POST /events/:id/images` | `poster`, `banner` | pemilik event / admin |
| `POST /artists` (multipart) | `photo` + `name`, `bio` | organizer/admin |
| `POST /artists/:id/photo` | `file` | organizer/admin |
| `POST /event-categories/:id/icon` | `file` | organizer/admin |
| `POST /payment-methods/:id/icon` | `file` | admin |
| `POST /community/reviews/:id/photos` | `files` (banyak) | pemilik review |

## 6. Status konsumsi API di frontend

| Area | Status |
|---|---|
| Register, verify OTP, resend OTP, login | ✅ Terhubung (menunggu backend bisa dijalankan untuk uji end-to-end) |
| Forgot / reset password | ⛔ Endpoint belum ada (#20) |
| Middleware / guard per role, logout | Berikutnya (FE) |
| Event read, favorit, notifikasi, pengajuan organizer | Bisa dikerjakan setelah auth teruji |
| Checkout & pembayaran | Menunggu keputusan §2 dan perbaikan #6–#8 |
| Tiket, transfer, gate, refund, area organizer & admin | Menunggu P1/P2 terkait |
