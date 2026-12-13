import { type INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { type App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/common/app.setup.js';
import {
  MovementType,
  TransactionType,
  UserRole,
} from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const CAT_ID = '01ARZ3NDEKTSV4RRFFQ69G5FC1';
const SUP_ID = '01ARZ3NDEKTSV4RRFFQ69G5FS1';
const ADMIN_ID = '01ARZ3NDEKTSV4RRFFQ69G5FA1';
const STAFF_ID = '01ARZ3NDEKTSV4RRFFQ69G5FA2';

function makeUlid(prefix: string, seq: number): string {
  return `${prefix}${String(seq).padStart(25, '0')}`.toUpperCase();
}

function extractSqlStrings(values: unknown[]): string[] {
  const result: string[] = [];
  for (const val of values) {
    if (typeof val === 'string') {
      result.push(val);
    } else if (Array.isArray(val)) {
      result.push(...extractSqlStrings(val));
    } else if (val && typeof val === 'object' && 'values' in val) {
      const inner = (val as { values: unknown[] }).values;
      if (Array.isArray(inner)) {
        result.push(...extractSqlStrings(inner));
      }
    }
  }
  return result;
}

function createInMemoryPrisma(hasher: PasswordHasher) {
  const users: any[] = [];
  const categories: any[] = [];
  const suppliers: any[] = [];
  const products: any[] = [];
  const transactions: any[] = [];
  const details: any[] = [];
  const movements: any[] = [];
  let seq = 1;

  const hydrateProduct = (product: any) => ({
    ...product,
    category: categories.find((c) => c.id === product.categoryId)!,
  });

  const hydrateTransaction = (trx: any, onlyActiveMovements = false) => {
    const user = users.find((u) => u.id === trx.userId)!;
    const canceler = trx.cancelledBy
      ? (users.find((u) => u.id === trx.cancelledBy) ?? null)
      : null;
    const supplier = trx.supplierId
      ? (suppliers.find((s) => s.id === trx.supplierId) ?? null)
      : null;

    const trxDetails = details
      .filter((d) => d.transactionId === trx.id && d.qty > 0)
      .map((d) => {
        const prod = products.find((p) => p.id === d.productId)!;
        const cat = categories.find((c) => c.id === prod.categoryId)!;
        return {
          ...d,
          product: {
            id: prod.id,
            name: prod.name,
            category: { id: cat.id, name: cat.name },
          },
        };
      });

    const trxMovements = movements.filter((m) => m.transactionId === trx.id);
    const filteredMovements = onlyActiveMovements
      ? trxMovements.filter(
          (m) =>
            m.movementType === MovementType.NORMAL &&
            !movements.some((rev) => rev.reversalOfId === m.id),
        )
      : trxMovements;

    return {
      ...trx,
      supplier: supplier
        ? { id: supplier.id, name: supplier.name, phone: supplier.phone }
        : null,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      canceler: canceler
        ? {
            id: canceler.id,
            name: canceler.name,
            email: canceler.email,
            role: canceler.role,
          }
        : null,
      details: trxDetails,
      stockMovements: filteredMovements,
    };
  };

  const client: any = {
    async seed() {
      const now = new Date();
      users.push(
        {
          id: ADMIN_ID,
          name: 'Admin Gudang',
          email: 'admin@gmail.com',
          password: await hasher.hash('Admin123!'),
          role: UserRole.ADMIN,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: STAFF_ID,
          name: 'Staff Gudang',
          email: 'staff@gmail.com',
          password: await hasher.hash('Staff123!'),
          role: UserRole.STAFF,
          createdAt: now,
          updatedAt: now,
        },
      );
      categories.push({
        id: CAT_ID,
        name: 'Elektronik',
        createdAt: now,
        updatedAt: now,
      });
      suppliers.push({
        id: SUP_ID,
        name: 'PT Sumber Makmur',
        phone: '021-5550101',
        address: 'Jakarta',
        createdAt: now,
        updatedAt: now,
      });
    },
    async $transaction(cb: (tx: any) => Promise<unknown>) {
      return cb(client);
    },
    async $queryRaw(strings: TemplateStringsArray, ...values: unknown[]) {
      const sql = strings.join('?');
      if (sql.includes('FROM products')) {
        const ids = extractSqlStrings(values);
        return products
          .filter((p) => ids.includes(p.id))
          .sort((a, b) => a.id.localeCompare(b.id))
          .map((p) => ({ id: p.id, name: p.name }));
      }
      return [];
    },
    user: {
      async findUnique({ where }: any) {
        if (where.id) return users.find((u) => u.id === where.id) ?? null;
        if (where.email) {
          return users.find((u) => u.email === where.email) ?? null;
        }
        return null;
      },
    },
    category: {
      async findUnique({ where }: any) {
        return categories.find((c) => c.id === where.id) ?? null;
      },
    },
    supplier: {
      async findUnique({ where }: any) {
        return suppliers.find((s) => s.id === where.id) ?? null;
      },
    },
    product: {
      async findMany({ where, skip = 0, take = 10 }: any) {
        let filtered = [...products];
        if (where?.OR) {
          const term = String(where.OR[0].name.contains).toLowerCase();
          filtered = filtered.filter((p) =>
            p.name.toLowerCase().includes(term),
          );
        }
        return filtered.slice(skip, skip + take).map(hydrateProduct);
      },
      async count({ where }: any) {
        if (where?.OR) {
          const term = String(where.OR[0].name.contains).toLowerCase();
          return products.filter((p) =>
            p.name.toLowerCase().includes(term),
          ).length;
        }
        return products.length;
      },
      async findUnique({ where }: any) {
        const found = products.find((p) => p.id === where.id);
        return found ? hydrateProduct(found) : null;
      },
      async create({ data }: any) {
        const now = new Date();
        const created = {
          id: makeUlid('0', seq++),
          name: data.name,
          categoryId: data.categoryId,
          createdAt: now,
          updatedAt: now,
        };
        products.push(created);
        return hydrateProduct(created);
      },
      async update({ where, data }: any) {
        const found = products.find((p) => p.id === where.id)!;
        Object.assign(found, data, { updatedAt: new Date() });
        return hydrateProduct(found);
      },
      async delete({ where }: any) {
        const idx = products.findIndex((p) => p.id === where.id);
        products.splice(idx, 1);
        return { id: where.id };
      },
    },
    transaction: {
      async findMany({ skip = 0, take = 10 }: any) {
        return [...transactions]
          .reverse()
          .slice(skip, skip + take)
          .map((t) => hydrateTransaction(t));
      },
      async count() {
        return transactions.length;
      },
      async findUnique({ where, include }: any) {
        const found = transactions.find((t) => t.id === where.id);
        if (!found) return null;
        const onlyActive = Boolean(include?.stockMovements?.where);
        return hydrateTransaction(found, onlyActive);
      },
      async create({ data }: any) {
        const now = new Date();
        const created = {
          id: makeUlid('T', seq++),
          ...data,
          isCanceled: false,
          cancelledAt: null,
          cancelledBy: null,
          createdAt: now,
          updatedAt: now,
        };
        transactions.push(created);
        return created;
      },
      async update({ where, data }: any) {
        const found = transactions.find((t) => t.id === where.id)!;
        Object.assign(found, data, { updatedAt: new Date() });
        return hydrateTransaction(found);
      },
    },
    transactionDetail: {
      async create({ data }: any) {
        const now = new Date();
        const created = {
          id: makeUlid('D', seq++),
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        details.push(created);
        return created;
      },
      async update({ where, data }: any) {
        const found = details.find((d) => d.id === where.id)!;
        Object.assign(found, data, { updatedAt: new Date() });
        return found;
      },
      async count({ where }: any) {
        return details.filter((d) => d.productId === where.productId).length;
      },
    },
    stockMovement: {
      async groupBy({ where }: any) {
        const ids: string[] = where.productId.in;
        const acc = new Map<string, number>();
        for (const m of movements) {
          if (!ids.includes(m.productId)) continue;
          const key = `${m.productId}:${m.type}`;
          acc.set(key, (acc.get(key) ?? 0) + m.qty);
        }
        return Array.from(acc.entries()).map(([key, sum]) => {
          const [productId, type] = key.split(':');
          return { productId, type, _sum: { qty: sum } };
        });
      },
      async create({ data }: any) {
        const created = {
          id: makeUlid('M', seq++),
          ...data,
          reversalOfId: data.reversalOfId ?? null,
          createdAt: new Date(),
        };
        movements.push(created);
        return created;
      },
      async count({ where }: any) {
        return movements.filter((m) => m.productId === where.productId).length;
      },
    },
  };

  return client;
}

describe('Inventory Backend API (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let staffToken: string;
  let createdProductId: string;
  let inTrxId: string;
  let outTrxId: string;

  beforeAll(async () => {
    process.env['JWT_SECRET'] = 'test-secret-key-with-at-least-32-bytes!';
    process.env['DATABASE_URL'] = 'mysql://root:password@localhost:3306/test_db';

    const fastHasher = new PasswordHasher({ logN: 10 });
    const fakePrisma = createInMemoryPrisma(fastHasher);
    await fakePrisma.seed();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .overrideProvider(PasswordHasher)
      .useValue(fastHasher)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api returns public health check', async () => {
    const res = await request(app.getHttpServer()).get('/api').expect(200);
    expect(res.body).toEqual({
      success: true,
      data: { status: 'ok', service: 'inventory-backend' },
    });
  });

  it('rejects unauthenticated access to protected routes with 401', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/products')
      .expect(401);
    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(401);
  });

  it('authenticates Admin and Staff via JWT and rejects bad credentials', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@gmail.com', password: 'WrongPassword' })
      .expect(401);

    const adminRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@gmail.com', password: 'Admin123!' })
      .expect(200);

    expect(adminRes.body.success).toBe(true);
    expect(adminRes.body.data.user.role).toBe(UserRole.ADMIN);
    adminToken = adminRes.body.data.accessToken;

    const staffRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'staff@gmail.com', password: 'Staff123!' })
      .expect(200);

    expect(staffRes.body.data.user.role).toBe(UserRole.STAFF);
    staffToken = staffRes.body.data.accessToken;
  });

  it('validates DTOs and blocks Staff from mutating Master Products (403)', async () => {
    await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Unauthorized Product',
        categoryId: CAT_ID,
      })
      .expect(403);

    const badDtoRes = await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: null,
        categoryId: 'invalid-ulid',
      })
      .expect(400);

    expect(badDtoRes.body.success).toBe(false);
    expect(badDtoRes.body.statusCode).toBe(400);
  });

  it('allows Admin to create, search/paginate, and update Master Products', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Printer Thermal USB',
        categoryId: CAT_ID,
      })
      .expect(201);

    expect(createRes.body.data.name).toBe('Printer Thermal USB');
    expect(createRes.body.data.stock).toBe(0);
    createdProductId = createRes.body.data.id;

    const listRes = await request(app.getHttpServer())
      .get('/api/products?search=Thermal&page=1&limit=5')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);

    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.meta.total).toBe(1);

    const updateRes = await request(app.getHttpServer())
      .patch(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Printer Thermal USB v2' })
      .expect(200);

    expect(updateRes.body.data.name).toBe('Printer Thermal USB v2');
  });

  it('allows Staff to record IN/OUT transactions, enforces non-negative stock, and cancels via REVERSAL for Admin', async () => {
    const inRes = await request(app.getHttpServer())
      .post('/api/transactions')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        type: TransactionType.IN,
        supplierId: SUP_ID,
        notes: 'Barang masuk awal',
        items: [{ productId: createdProductId, qty: 15 }],
      })
      .expect(201);

    inTrxId = inRes.body.data.id;

    const afterIn = await request(app.getHttpServer())
      .get(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);
    expect(afterIn.body.data.stock).toBe(15);

    // Request OUT 20 (> 15) -> rejected 400
    await request(app.getHttpServer())
      .post('/api/transactions')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        type: TransactionType.OUT,
        notes: 'Over stock test',
        items: [{ productId: createdProductId, qty: 20 }],
      })
      .expect(400);

    // Valid OUT 12 -> stock becomes 3
    const outRes = await request(app.getHttpServer())
      .post('/api/transactions')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        type: TransactionType.OUT,
        notes: 'Pengiriman ke cabang',
        items: [{ productId: createdProductId, qty: 12 }],
      })
      .expect(201);
    outTrxId = outRes.body.data.id;

    const afterOut = await request(app.getHttpServer())
      .get(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);
    expect(afterOut.body.data.stock).toBe(3);

    // Staff cannot cancel transactions (403)
    await request(app.getHttpServer())
      .post(`/api/transactions/${outTrxId}/cancel`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);

    // Admin cannot cancel IN (15) while stock is 3 (< 15) -> 409
    await request(app.getHttpServer())
      .post(`/api/transactions/${inTrxId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    // Admin cancels OUT (12) -> REVERSAL created, stock restored to 15
    const cancelRes = await request(app.getHttpServer())
      .post(`/api/transactions/${outTrxId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(cancelRes.body.data.isCanceled).toBe(true);
    expect(
      cancelRes.body.data.stockMovements.some(
        (m: any) => m.movementType === MovementType.REVERSAL,
      ),
    ).toBe(true);

    const afterRestore = await request(app.getHttpServer())
      .get(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(afterRestore.body.data.stock).toBe(15);
  });
});
