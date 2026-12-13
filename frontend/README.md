# Inventory — Frontend

Aplikasi antarmuka untuk sistem manajemen stok **Inventory**. Dibangun dengan
React 19 + Vite, Tailwind CSS, dan komponen bergaya [shadcn/ui](https://ui.shadcn.com)
(Radix UI + CVA).

## Prasyarat

- Node.js 20+
- Backend Inventory berjalan di `http://localhost:3000` (lihat `../backend`)

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Aplikasi tersedia di `http://localhost:5173`.

## Environment

| Variabel       | Default                     | Keterangan                     |
| -------------- | --------------------------- | ------------------------------ |
| `VITE_API_URL` | `http://localhost:3000/api` | Base URL API backend (prefix `api`) |

Backend mengaktifkan CORS. Jika `CORS_ORIGIN` di-set pada backend, tambahkan
`http://localhost:5173` ke daftar tersebut.

## Scripts

| Script            | Fungsi                          |
| ----------------- | ------------------------------- |
| `npm run dev`     | Jalankan dev server (port 5173) |
| `npm run build`   | Build produksi ke `dist/`       |
| `npm run preview` | Preview hasil build             |
| `npm run lint`    | Jalankan oxlint                 |

## Struktur

```
src/
  api/          # Klien axios + modul endpoint per resource
  components/   # Layout, Pagination, EmptyState, ConfirmDialog, dll.
    ui/         # Primitif shadcn/ui (button, dialog, table, select, ...)
  context/      # AuthContext (token + user di localStorage)
  lib/          # cn() dan helper format tanggal/angka
  pages/        # Halaman per fitur
```

## Autentikasi

- Login: `POST /api/auth/login` dengan body `{ email, password }`.
- Respons: `{ accessToken, tokenType, expiresIn, user }`.
- Token disimpan di `localStorage` (`inventory_token`) dan dikirim sebagai
  `Authorization: Bearer <token>`.
- Profil aktif: `GET /api/auth/me`.
- Respons `401` otomatis menghapus sesi dan mengarahkan ke `/login`.

## Peran & Hak Akses

| Peran   | Kemampuan                                                              |
| ------- | ---------------------------------------------------------------------- |
| `ADMIN` | Semua operasi (master data, transaksi, pembatalan, pengguna)           |
| `STAFF` | Melihat master data, melihat & membuat transaksi                       |

Tombol aksi master data dan pembatalan transaksi hanya tampil untuk `ADMIN`.

## Pemetaan API

Semua respons dibungkus `{ success: true, data }`. Untuk endpoint berpaginasi,
`data` berisi array item dan `meta` berisi `{ page, limit, total, totalPages }`.
Interceptor axios menormalkan keduanya menjadi `{ data, meta, status }`.

### Kategori

| Aksi    | Endpoint                  | Body / Query        |
| ------- | ------------------------- | ------------------- |
| List    | `GET /api/categories`     | `page, limit, search` |
| Detail  | `GET /api/categories/:id` | —                   |
| Buat    | `POST /api/categories`    | `{ name }`          |
| Ubah    | `PATCH /api/categories/:id` | `{ name }`        |
| Hapus   | `DELETE /api/categories/:id` | —                |

### Barang

| Aksi     | Endpoint                        | Body / Query                     |
| -------- | ------------------------------- | -------------------------------- |
| List     | `GET /api/products`             | `page, limit, search, categoryId` |
| Detail   | `GET /api/products/:id`         | —                                |
| Riwayat  | `GET /api/products/:id/movements` | `page, limit`                  |
| Buat     | `POST /api/products`            | `{ name, categoryId }`           |
| Ubah     | `PATCH /api/products/:id`       | `{ name?, categoryId? }`         |
| Hapus    | `DELETE /api/products/:id`      | —                                |

> Stok **tidak** diinput manual. Nilai `stock` dihitung backend dari
> `stock_movements`. Barang yang sudah punya riwayat transaksi tidak dapat
> dihapus (409).

### Supplier

| Aksi   | Endpoint                    | Body / Query                     |
| ------ | --------------------------- | -------------------------------- |
| List   | `GET /api/suppliers`        | `page, limit, search`            |
| Detail | `GET /api/suppliers/:id`    | —                                |
| Buat   | `POST /api/suppliers`       | `{ name, phone?, address? }`     |
| Ubah   | `PATCH /api/suppliers/:id`  | `{ name?, phone?, address? }`    |
| Hapus  | `DELETE /api/suppliers/:id` | —                                |

### Transaksi

| Aksi     | Endpoint                        | Body / Query |
| -------- | ------------------------------- | ------------ |
| List     | `GET /api/transactions`         | `page, limit, search, type, isCanceled, supplierId, productId, startDate, endDate` |
| Detail   | `GET /api/transactions/:id`     | —            |
| Buat     | `POST /api/transactions`        | `{ type, supplierId?, notes?, items: [{ productId, qty }] }` |
| Ubah     | `PATCH /api/transactions/:id`   | `{ type?, supplierId?, notes?, items? }` |
| Batalkan | `POST /api/transactions/:id/cancel` | —        |

Aturan penting:

- `transactionNumber` dan `transactionDate` **dibuat backend**, tidak dikirim
  dari frontend.
- `supplierId` **wajib** untuk `type: "IN"` dan **dilarang** untuk `type: "OUT"`.
- Tidak ada endpoint `DELETE`. Pembatalan memakai `POST /:id/cancel` dan
  mengembalikan stok; baris transaksi tetap tersimpan dengan `isCanceled: true`.
- Status transaksi dibaca dari field boolean `isCanceled`, bukan string `status`.
- Detail barang pada respons transaksi ada di field `details`.

### Pengguna

Pengguna dikelola melalui modul auth:

| Aksi | Endpoint              | Body / Query |
| ---- | --------------------- | ------------ |
| List | `GET /api/auth/users` | —            |
| Buat | `POST /api/auth/users` | `{ name, email, password, role? }` |

Tidak tersedia endpoint detail, update, maupun delete. Endpoint ini hanya bisa
diakses `ADMIN`. Respons berupa array biasa (tanpa paginasi), sehingga
pencarian pada halaman Pengguna dilakukan di sisi klien.

## Catatan Validasi

Backend memakai `ValidationPipe` dengan `whitelist` dan `forbidNonWhitelisted`.
Mengirim field yang tidak dikenal pada DTO akan menghasilkan `400`. Pastikan
payload hanya berisi field yang tercantum di tabel di atas.

## Lisensi

Internal.
