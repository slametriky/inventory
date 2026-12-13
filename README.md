# Inventory — Sistem Manajemen Stok Gudang

Aplikasi manajemen stok untuk perusahaan distribusi barang. Terdiri dari dua bagian:

- **Backend** (`backend/`) — REST API **NestJS 12 + Prisma 7 + MySQL/MariaDB**, autentikasi JWT, dan *stock movement ledger*.
- **Frontend** (`frontend/`) — SPA **React 19 + Vite + Tailwind CSS** (komponen bergaya shadcn/ui).

Fitur utama: manajemen data master (Kategori, Barang, Supplier), pencatatan transaksi
stok masuk/keluar secara *atomic*, pembatalan transaksi dengan pengembalian stok, serta
kontrol hak akses berbasis peran (`ADMIN` & `STAFF`).

Prinsip penting:

- **Stok tidak diinput manual.** Nilai stok dihitung dari akumulasi `stock_movements`, sehingga setiap perubahan punya jejak audit.
- **Pembatalan transaksi** tidak menghapus data, melainkan menulis baris `REVERSAL` agar stok kembali seperti semula.

---

## Struktur Folder

```text
inventory/
├── backend/                       # REST API (NestJS + Prisma)
│   ├── docs/
│   │   └── database-architecture.md   # Skema ULID, relasi, index & ledger reversal
│   ├── prisma/
│   │   ├── migrations/            # DDL MySQL + CHECK constraint
│   │   └── schema.prisma          # Category, Product, Supplier, User, Transaction, StockMovement
│   ├── prisma7.config.ts          # Konfigurasi Prisma 7 CLI & seed
│   ├── src/
│   │   ├── auth/                  # Login JWT, manajemen user (Admin), InventoryPolicy
│   │   ├── categories/            # CRUD Master Kategori
│   │   ├── common/                # ParseUlidPipe, ValidationPipe, Interceptor, Exception Filter
│   │   ├── prisma/                # PrismaService (@prisma/adapter-mariadb) & seed.ts
│   │   ├── products/              # CRUD Master Barang + stok dari stock_movements
│   │   ├── suppliers/             # CRUD Master Supplier
│   │   ├── transactions/          # Transaksi IN/OUT (atomic $transaction + FOR UPDATE + REVERSAL)
│   │   ├── app.module.ts
│   │   └── main.ts
│   └── test/
│       └── app.e2e-spec.ts        # Pengujian end-to-end API
│
└── frontend/                      # SPA (React + Vite)
    ├── src/
    │   ├── api/                   # Klien axios + modul endpoint per resource
    │   ├── components/            # Layout, Pagination, EmptyState, ConfirmDialog, dll.
    │   │   └── ui/                # Primitif shadcn/ui (button, dialog, table, select, ...)
    │   ├── context/               # AuthContext (token + user)
    │   ├── lib/                   # cn() dan helper format tanggal/angka
    │   ├── pages/                 # Halaman per fitur
    │   ├── App.jsx
    │   └── main.jsx
    └── index.html
```

---

## Setup & Menjalankan di Lokal

### Prasyarat

- Node.js >= 22 (backend) / 20+ (frontend)
- MySQL Server (disarankan MySQL 8.0+) atau MariaDB yang sudah aktif

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Sesuaikan isi `backend/.env`:

```env
PORT=3000
CORS_ORIGIN="http://localhost:5173"
DATABASE_URL="mysql://root:password@localhost:3306/inventory_db"
JWT_SECRET="ganti-dengan-secret-minimal-32-karakter-acak"
JWT_EXPIRES_IN="1d"
```

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `PORT` | Tidak | Port server (default `3000`). |
| `CORS_ORIGIN` | Tidak | Origin frontend yang diizinkan, pisahkan dengan koma bila lebih dari satu. Jika kosong, CORS terbuka. |
| `DATABASE_URL` | **Ya** | Koneksi MySQL/MariaDB. Buat database kosong (mis. `inventory_db`) terlebih dahulu. |
| `JWT_SECRET` | **Ya** | Secret HS256, minimal **32 byte** acak. |
| `JWT_EXPIRES_IN` | Tidak | Masa berlaku token (default `1d`). |

Migrasi database & seeder:

```bash
npm run prisma:generate   # generate Prisma Client ke src/generated/prisma
npm run prisma:migrate    # terapkan migrasi (prisma migrate deploy)
npm run prisma:seed       # build lalu jalankan seeder
```

Seeder bersifat *idempotent* (memakai `upsert`), aman dijalankan berulang. Data awal:

- **Admin:** `admin@gmail.com` / `Admin123!`
- **Staff:** `staff@gmail.com` / `Staff123!`
- **Kategori:** `Elektronik`, `Kemasan & Label`, `Perlengkapan Gudang`

Data supplier dan barang belum di-seed; tambahkan melalui API atau UI.

Menjalankan server:

```bash
npm run start:dev     # development (watch mode)
# atau
npm run build && npm run start:prod
```

Base URL API: `http://localhost:3000/api`

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Aplikasi tersedia di `http://localhost:5173`.

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:3000/api` | Base URL API backend (prefix `api`). |

> Pastikan backend sudah dimigrasi dan di-seed terlebih dahulu agar akun login tersedia.
> Jika `CORS_ORIGIN` di-set pada backend, tambahkan `http://localhost:5173` ke daftar tersebut.

---

## Langkah Mencoba Alur Utama

### Via UI (Frontend)

1. **Login** di `/login` sebagai Admin (`admin@gmail.com` / `Admin123!`).
2. **Tambah master data**:
   - Buka **Supplier** → *Tambah* → isi nama (opsional telepon/alamat) → simpan.
   - Buka **Kategori** → *Tambah* → isi nama kategori → simpan.
   - Buka **Barang** → *Tambah* → isi nama & pilih kategori → simpan. Stok awal `0`.
3. **Input barang masuk**: buka **Transaksi** → *Tambah* → pilih tipe **Masuk (IN)**,
   pilih supplier, tambahkan barang + qty (mis. `10`) → simpan. Stok barang naik.
4. **Input barang keluar**: buat transaksi baru tipe **Keluar (OUT)** (tanpa supplier),
   tambahkan barang + qty (mis. `4`) → simpan. Stok berkurang.
5. **Tes validasi stok kurang**: buat transaksi **Keluar (OUT)** dengan qty melebihi
   stok (mis. `999`) → muncul notifikasi error `400` dan stok tidak berubah.
6. **Pembatalan (Admin)**: pada daftar transaksi, klik aksi *Batalkan* → konfirmasi.
   Transaksi ditandai batal dan stok kembali seperti sebelum transaksi.
7. **Uji hak akses**: login sebagai Staff (`staff@gmail.com` / `Staff123!`) → tombol
   tambah/ubah/hapus master data dan pembatalan transaksi tidak tampil, dan menu
   **Pengguna** tidak dapat diakses.

### Via API (Backend)

Semua request memakai header `Authorization: Bearer <accessToken>` dan `Content-Type: application/json`.

1. **Login sebagai Admin** via `POST /api/auth/login` (`admin@gmail.com` / `Admin123!`) dan simpan `accessToken`.
2. **Tambah Data Master**:
   - Supplier: `POST /api/suppliers` body `{ "name": "PT Sumber Makmur", "phone": "08123456789", "address": "Bandung" }` → simpan `id` supplier.
   - Kategori: `POST /api/categories` body `{ "name": "Alat Tulis" }` → simpan `id` kategori.
   - Barang: `POST /api/products` body `{ "name": "Pulpen Hitam", "categoryId": "<id-kategori>" }` → simpan `id` barang. Stok awal `0`.
   - Verifikasi: `GET /api/products?search=pulpen&page=1&limit=10`.
3. **Input Barang Masuk (`IN`)** via `POST /api/transactions`:
   ```json
   { "type": "IN", "supplierId": "<id-supplier>", "notes": "Restock awal", "items": [{ "productId": "<id-barang>", "qty": 10 }] }
   ```
   Hasil: `StockMovement` `NORMAL` `IN` dibuat dan stok menjadi `10`.
4. **Input Barang Keluar (`OUT`)** via `POST /api/transactions`:
   ```json
   { "type": "OUT", "notes": "Pengiriman", "items": [{ "productId": "<id-barang>", "qty": 4 }] }
   ```
   Hasil: stok berkurang menjadi `6`. `supplierId` **dilarang** untuk `type: "OUT"`.
5. **Tes Validasi Stok Kurang** via `POST /api/transactions` dengan `qty` melebihi stok:
   ```json
   { "type": "OUT", "items": [{ "productId": "<id-barang>", "qty": 999 }] }
   ```
   Hasil: ditolak `400 Bad Request` dan stok tetap `6` (transaksi *atomic*, tanpa perubahan parsial).
6. **Uji Hak Akses Staff**:
   - Login sebagai Staff (`staff@gmail.com` / `Staff123!`).
   - `POST /api/products`, `POST /api/categories`, atau `DELETE /api/products/:id` → ditolak `403 Forbidden`.
   - Staff tetap boleh melihat master data dan membuat transaksi `IN`/`OUT`.
7. **Pembatalan Transaksi (Admin)**:
   - `POST /api/transactions/:id/cancel` pada transaksi `OUT` `qty: 4` → `isCanceled: true`, `StockMovement` mencatat `REVERSAL`, stok kembali menjadi `10`.
   - Riwayat pergerakan stok: `GET /api/products/:id/movements`.

---

## Ringkasan Endpoint & Hak Akses

| Fitur | Endpoint | Akses |
| --- | --- | --- |
| Health Check | `GET /api` | Public |
| Login & Profil | `POST /api/auth/login`, `GET /api/auth/me` | Public (`login`), Authenticated (`me`) |
| Kelola User | `GET /api/auth/users`, `POST /api/auth/users` | `ADMIN` |
| Master Supplier | `GET /api/suppliers`, `POST/PATCH/DELETE` | Read: `ADMIN`/`STAFF`, Write: `ADMIN` |
| Master Kategori | `GET /api/categories`, `GET /api/categories/:id`, `POST/PATCH/DELETE` | Read: `ADMIN`/`STAFF`, Write: `ADMIN` |
| Master Barang | `GET /api/products`, `GET /api/products/:id/movements`, `POST/PATCH/DELETE` | Read: `ADMIN`/`STAFF`, Write: `ADMIN` |
| Transaksi Stok | `GET/POST /api/transactions`, `PATCH /api/transactions/:id`, `POST /api/transactions/:id/cancel` | Read & Create: `ADMIN`/`STAFF`, Update & Cancel: `ADMIN` |

### Peran

| Peran | Kemampuan |
| --- | --- |
| `ADMIN` | Semua operasi (master data, transaksi, pembatalan, pengguna) |
| `STAFF` | Melihat master data, melihat & membuat transaksi |

### Aturan Transaksi Penting

- `transactionNumber` dan `transactionDate` **dibuat backend**, tidak dikirim dari frontend.
- `supplierId` **wajib** untuk `type: "IN"` dan **dilarang** untuk `type: "OUT"`.
- Tidak ada endpoint `DELETE` transaksi. Pembatalan memakai `POST /:id/cancel` dan mengembalikan stok; baris transaksi tetap tersimpan dengan `isCanceled: true`.
- Status transaksi dibaca dari field boolean `isCanceled`, bukan string `status`.
- Detail barang pada respons transaksi ada di field `details`.

### Format Respons

Semua respons dibungkus `{ success: true, data }`. Untuk endpoint berpaginasi, `data`
berisi array item dan `meta` berisi `{ page, limit, total, totalPages }`. Interceptor
axios di frontend menormalkan keduanya menjadi `{ data, meta, status }`.

### Catatan Validasi

Backend memakai `ValidationPipe` dengan `whitelist` dan `forbidNonWhitelisted`. Mengirim
field yang tidak dikenal pada DTO akan menghasilkan `400`. Pastikan payload hanya berisi
field yang sesuai.

---

## Autentikasi (Frontend)

- Login: `POST /api/auth/login` dengan body `{ email, password }`.
- Respons: `{ accessToken, tokenType, expiresIn, user }`.
- Token disimpan di `localStorage` (`inventory_token`) dan dikirim sebagai `Authorization: Bearer <token>`.
- Profil aktif: `GET /api/auth/me`.
- Respons `401` otomatis menghapus sesi dan mengarahkan ke `/login`.

---

## Pengujian & Pemeriksaan

Backend:

```bash
cd backend
npm run build
npm run lint
npm test
npm run test:e2e
```

Frontend:

```bash
cd frontend
npm run lint
npm run build
```

---
