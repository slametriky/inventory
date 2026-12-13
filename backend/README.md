# Inventory Management Backend (NestJS + Prisma + MySQL)

Backend API untuk sistem manajemen stok gudang perusahaan distribusi barang. Mendukung manajemen data master (`Kategori/Categories`, `Barang/Products`, `Supplier/Suppliers`), pencatatan transaksi keluar-masuk barang secara *atomic* dengan *stock movement ledger* (`NORMAL` & `REVERSAL`), serta kontrol hak akses berbasis JWT (`ADMIN` & `STAFF`).

## Struktur Folder Backend

```text
backend/
├── docs/
│   └── database-architecture.md   # Rancangan skema ULID, relasi, index & ledger reversal
├── prisma/
│   ├── migrations/
│   │   ├── migration_lock.toml
│   │   └── 20261212000000_init/
│   │       └── migration.sql      # DDL MySQL lengkap + CHECK constraint
│   └── schema.prisma              # Model Category, Product, Supplier, User, Transaction, StockMovement
├── prisma7.config.ts              # Konfigurasi Prisma 7 CLI & seed
├── src/
│   ├── auth/                      # Login JWT, manajemen user (Admin), & InventoryPolicy
│   ├── categories/                # CRUD Master Kategori
│   ├── common/                    # ParseUlidPipe, ValidationPipe, Response Interceptor, Exception Filter
│   ├── prisma/                    # PrismaService (@prisma/adapter-mariadb) & seed.ts
│   ├── products/                  # CRUD Master Barang + hitung stok dari stock_movements + ledger movements
│   ├── suppliers/                 # CRUD Master Supplier
│   ├── transactions/              # CRUD & Pembatalan Transaksi IN/OUT (atomic $transaction + FOR UPDATE + REVERSAL)
│   ├── app.module.ts
│   └── main.ts
└── test/
    └── app.e2e-spec.ts            # Pengujian end-to-end API
```

## Setup & Menjalankan di Lokal

### 1. Prasyarat
- Node.js >= 22
- MySQL Server (disarankan MySQL 8.0+) atau MariaDB yang sudah aktif

### 2. Instalasi & Konfigurasi Environment
```bash
cd backend
npm install
cp .env.example .env
```
Sesuaikan isi `.env`:
```env
PORT=3000
CORS_ORIGIN="http://localhost:5173"
DATABASE_URL="mysql://root:password@localhost:3306/inventory_db"
JWT_SECRET="ganti-dengan-secret-minimal-32-karakter-acak"
JWT_EXPIRES_IN="1d"
```
> Catatan: `JWT_SECRET` untuk HS256 wajib minimal **32 byte**, dan buat database kosong `inventory` di MySQL sebelum migrasi.

### 3. Migrasi Database & Seeder
```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```
Akun default hasil seeder:
- **Admin:** `admin@gmail.com` / `Admin123!`
- **Staff:** `staff@gmail.com` / `Staff123!`

Data kategori tersedia melalui endpoint CRUD dan dapat dilihat atau dikelola oleh role sesuai ringkasan endpoint di bawah.

### 4. Menjalankan Server
```bash
# Development (watch mode)
npm run start:dev

# Production
npm run build
npm run start:prod
```
Base URL API: `http://localhost:3000/api`

## Ringkasan Endpoint & Hak Akses

| Fitur | Endpoint | Akses |
| --- | --- | --- |
| Health Check | `GET /api` | Public |
| Login & Profil | `POST /api/auth/login`, `GET /api/auth/me` | Public (`login`), Authenticated (`me`) |
| Kelola User | `GET /api/auth/users`, `POST /api/auth/users` | `ADMIN` |
| Master Supplier | `GET /api/suppliers`, `POST/PATCH/DELETE` | Read: `ADMIN`/`STAFF`, Write: `ADMIN` |
| Master Kategori | `GET /api/categories`, `GET /api/categories/:id`, `POST /api/categories`, `PATCH /api/categories/:id`, `DELETE /api/categories/:id` | Read: `ADMIN`/`STAFF`, Write: `ADMIN` |
| Master Barang | `GET /api/products`, `GET /api/products/:id/movements`, `POST/PATCH/DELETE` | Read: `ADMIN`/`STAFF`, Write: `ADMIN` |
| Transaksi Stok | `GET/POST /api/transactions`, `PATCH /api/transactions/:id`, `POST /api/transactions/:id/cancel`, `DELETE /api/transactions/:id` | Read & Create: `ADMIN`/`STAFF`, Update & Cancel: `ADMIN` |

## Langkah Mencoba Alur Utama Aplikasi

1. **Login sebagai Admin** via `POST /api/auth/login` (`admin@gmail.com` / `Admin123!`) dan simpan `accessToken`.
2. **Kelola Data Master** (header `Authorization: Bearer <token>`):
   - Cek atau tambah Supplier via `GET /api/suppliers` & `POST /api/suppliers`.
   - Cek atau tambah Kategori via `GET /api/categories` & `POST /api/categories`.
   - Tambah barang baru via `POST /api/products` menggunakan `categoryId` dari kategori yang tersedia, lalu uji pencarian & pagination via `GET /api/products?search=...&page=1&limit=10`.
3. **Uji Hak Akses Staff**:
   - Login sebagai Staff (`staff@gmail.com` / `Staff123!`).
   - Coba `POST /api/products` atau `DELETE /api/products/:id` -> ditolak `403 Forbidden`.
   - Coba `POST /api/categories` atau `DELETE /api/categories/:id` -> ditolak `403 Forbidden`.
4. **Input Transaksi Barang Masuk (`IN`)** sebagai Staff via `POST /api/transactions` (`type: "IN"`, `items: [{ productId, qty: 10 }]`) -> movement `NORMAL` `IN` tercatat dan stok barang bertambah menjadi `10`.
5. **Tes Validasi Stok Kurang (`OUT`)** via `POST /api/transactions` (`type: "OUT"`, `items: [{ productId, qty: 999 }]`) -> ditolak `400 Bad Request` dan stok tetap `10`.
6. **Input Barang Keluar Valid & Pembatalan / Perubahan**:
   - Buat transaksi `OUT` `qty: 4` -> stok menjadi `6`.
   - Login sebagai Admin lalu `PATCH /api/transactions/:id` atau `POST /api/transactions/:id/cancel` -> transaksi ditandai `isCanceled: true` dan `StockMovement` mencatat baris `REVERSAL` sehingga stok kembali menjadi `10`.

## Pengujian & Pemeriksaan
```bash
npm run build
npm run lint
npm test
npm run test:e2e
```
