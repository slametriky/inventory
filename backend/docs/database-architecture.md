# Arsitektur Database MySQL (Manajemen Stok Gudang)

Dokumen ini menjelaskan rancangan skema relasional MySQL pada [schema.prisma](../prisma/schema.prisma) dan skrip migrasi [migration.sql](../prisma/migrations/20261212000000_init/migration.sql) dengan pendekatan **immutable stock ledger** (`stock_movements`).

## 1. Daftar Tabel & Struktur

### Tabel Master
1. **`categories`** — Data kategori barang (dikelola via tabel & seeder).
   - `id` (`CHAR(26) PK`, ULID)
   - `name` (`VARCHAR(100) UNIQUE`)
   - `created_at`, `updated_at` (`DATETIME(0)`)

2. **`products`** — Master barang.
   - `id` (`CHAR(26) PK`, ULID)
   - `category_id` (`CHAR(26) NOT NULL`, FK -> `categories.id`)
   - `name` (`VARCHAR(150)`)
   - `created_at`, `updated_at` (`DATETIME(0)`)
   - Saldo stok aktual dihitung secara konsisten dari buku besar `stock_movements` (`SUM(IN) - SUM(OUT)`).

3. **`suppliers`** — Master data Supplier (*supplier*).
   - `id` (`CHAR(26) PK`, ULID)
   - `name` (`VARCHAR(150)`)
   - `phone` (`VARCHAR(30) NULL`)
   - `address` (`TEXT NULL`)
   - `created_at`, `updated_at` (`DATETIME(0)`)

4. **`users`** — Pengguna sistem beserta role (`ADMIN` / `STAFF`).
   - `id` (`CHAR(26) PK`, ULID)
   - `name` (`VARCHAR(100)`)
   - `email` (`VARCHAR(150) UNIQUE`)
   - `password` (`VARCHAR(255)`) — hash `scrypt`
   - `role` (`ENUM('ADMIN', 'STAFF') DEFAULT 'STAFF'`)
   - `created_at`, `updated_at` (`DATETIME(0)`)

### Tabel Transaksi & Pergerakan Stok
5. **`transactions`** — Header transaksi keluar/masuk barang.
   - `id` (`CHAR(26) PK`, ULID)
   - `transaction_number` (`VARCHAR(50) UNIQUE`)
   - `type` (`ENUM('IN', 'OUT')`)
   - `supplier_id` (`CHAR(26) NULL`, FK -> `suppliers.id`)
   - `user_id` (`CHAR(26) NOT NULL`, FK -> `users.id`)
   - `transaction_date` (`DATETIME(0)`)
   - `notes` (`TEXT NULL`)
   - `is_canceled` (`BOOLEAN DEFAULT false`)
   - `cancelled_at` (`DATETIME(0) NULL`)
   - `cancelled_by` (`CHAR(26) NULL`, FK -> `users.id`)
   - `created_at`, `updated_at` (`DATETIME(0)`)

6. **`transaction_details`** — Detail barang per transaksi.
   - `id` (`CHAR(26) PK`, ULID)
   - `transaction_id` (`CHAR(26) NOT NULL`, FK -> `transactions.id`)
   - `product_id` (`CHAR(26) NOT NULL`, FK -> `products.id`)
   - `qty` (`INT UNSIGNED NOT NULL`)
   - `created_at`, `updated_at` (`DATETIME(0)`)

7. **`stock_movements`** — Buku besar pergerakan stok (*append-only* dengan mekanisme reversal).
   - `id` (`CHAR(26) PK`, ULID)
   - `product_id` (`CHAR(26) NOT NULL`, FK -> `products.id`)
   - `transaction_id` (`CHAR(26) NOT NULL`, FK -> `transactions.id`)
   - `transaction_detail_id` (`CHAR(26) NOT NULL`, FK -> `transaction_details.id`)
   - `type` (`ENUM('IN', 'OUT')`)
   - `movement_type` (`ENUM('NORMAL', 'REVERSAL') DEFAULT 'NORMAL'`)
   - `qty` (`INT UNSIGNED NOT NULL`) — constraint `CHECK (qty > 0)`
   - `reversal_of_id` (`CHAR(26) NULL UNIQUE`, self-FK -> `stock_movements.id`)
   - `created_at` (`DATETIME(0)`)

---

## 2. Relasi Antar Tabel (*Foreign Key*)

Seluruh relasi memakai **`ON DELETE RESTRICT`** dan **`ON UPDATE CASCADE`** agar jejak audit transaksi dan mutasi stok tidak pernah terputus:
- `products.category_id -> categories.id`
- `transactions.supplier_id -> suppliers.id`
- `transactions.user_id -> users.id`
- `transactions.cancelled_by -> users.id`
- `transaction_details.transaction_id -> transactions.id`
- `transaction_details.product_id -> products.id`
- `stock_movements.product_id -> products.id`
- `stock_movements.transaction_id -> transactions.id`
- `stock_movements.transaction_detail_id -> transaction_details.id`
- `stock_movements.reversal_of_id -> stock_movements.id`

---

## 3. Pemilihan Tipe Data & Index

- **Tipe Data:**
  - `CHAR(26)` (ULID) untuk seluruh primary key & foreign key agar terurut secara kronologis (ramah indeks B-Tree InnoDB) sekaligus unik secara global.
  - `INT UNSIGNED` untuk `qty` agar nilai selalu non-negatif di level kolom.
  - `ENUM('ADMIN', 'STAFF')`, `ENUM('IN', 'OUT')`, `ENUM('NORMAL', 'REVERSAL')` menjaga integritas domain status.
  - `DATETIME(0)` untuk efisiensi penyimpanan timestamp presisi detik.
- **Index yang Dipakai:**
  - `UNIQUE`: `categories(name)`, `users(email)`, `transactions(transaction_number)`, `stock_movements(reversal_of_id)` (mencegah satu movement dibalik lebih dari sekali).
  - Pencarian & relasi: `idx_products_category_id`, `idx_products_name`, `idx_suppliers_name`, `idx_transactions_supplier_id`, `idx_transactions_user_id`, `idx_transactions_cancelled_by`, `idx_transactions_transaction_date`.
  - Composite index `idx_transactions_type_cancel_date` (`type, is_canceled, transaction_date`) untuk filter riwayat transaksi.
  - Composite index `idx_stock_movements_product_type` (`product_id, type`) untuk agregasi saldo stok (`SUM(IN) - SUM(OUT)`) secara cepat.

---

## 4. Menjaga Saldo Stok Sinkron & Anti-Minus Saat Transaksi Bersamaan

1. **Database Transaction (`ACID`)**: Proses simpan dan pembatalan transaksi berjalan dalam satu `prisma.$transaction(...)`.
2. **Row-Level Locking pada Parent Product (`SELECT ... FOR UPDATE`)**: Sebelum menghitung saldo stok dan menulis ke `stock_movements`, backend mengunci baris `products` terkait dengan `SELECT id, name FROM products WHERE id IN (...) ORDER BY id ASC FOR UPDATE`. Transaksi konkuren untuk barang yang sama akan mengantre hingga transaksi aktif selesai.
3. **Urutan Kunci Deterministik (`ORDER BY id ASC`)**: Mencegah *deadlock* ketika dua transaksi multi-barang mengunci kombinasi barang yang sama dengan urutan berbeda.
4. **Immutable Reversal Ledger**:
   - Pembatalan (`cancel`) tidak menghapus baris `transactions` maupun `stock_movements`, melainkan menandai `is_canceled = true` dan mencatat baris `REVERSAL` dengan `type` kebalikan serta `reversal_of_id` unik.
   - Transaksi yang sudah tersimpan **tidak dapat diubah** (tidak ada endpoint `PATCH`/update). Koreksi dilakukan dengan membatalkan transaksi lama lalu membuat transaksi baru, sehingga setiap perubahan stok selalu punya jejak audit.
   - Pembatalan transaksi `IN` ditolak (`409 Conflict`) apabila stok tersisa lebih kecil dari jumlah yang akan dikurangi balik.
