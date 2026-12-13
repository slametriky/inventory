import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { type App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../src/common/app.setup.js';
import { TransactionType } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// `ConfigModule.forRoot()` loads `.env`, which points at the dev database.
// Force the target database BEFORE AppModule is imported so the app and the
// test helpers talk to the same database.
const TEST_DATABASE_URL =
  process.env['TEST_DATABASE_URL'] ??
  'mysql://root:BackTrack12@localhost:3306/inventory';
process.env['DATABASE_URL'] = TEST_DATABASE_URL;

const { AppModule } = await import('../src/app.module.js');

/**
 * Concurrency tests for transactions.
 *
 * These MUST run against a real MySQL/MariaDB database because the service
 * relies on `SELECT ... FOR UPDATE` row locks. An in-memory mock cannot
 * reproduce lock contention, so it would always pass.
 *
 * Run with:
 *   npm run test:e2e
 *
 * The suite logs in with the seeded admin account and creates its own
 * category/product/supplier rows, deleting only those rows afterwards.
 * Pre-existing data is never touched.
 */

const RUN_ID = Date.now().toString(36).toUpperCase().slice(-6);

function makeUlid(prefix: string, seq: number): string {
  return `${prefix}${String(seq).padStart(25, '0')}`.toUpperCase();
}

describe('Transactions concurrency (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;

  const categoryId = makeUlid('C', 1);
  const supplierId = makeUlid('S', 1);
  const productId = makeUlid('P', 1);
  // Seeded by `src/prisma/seed.ts`.
  const email = 'admin@gmail.com';
  const password = 'Admin123!';
  let userId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);

    // Seed a dedicated user through the API so the password hash is real.
    await prisma.category.create({
      data: { id: categoryId, name: `Concurrency ${RUN_ID}` },
    });
    await prisma.supplier.create({
      data: { id: supplierId, name: `Supplier ${RUN_ID}` },
    });
    await prisma.product.create({
      data: { id: productId, name: `Product ${RUN_ID}`, categoryId },
    });

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password });

    if (login.status !== 200) {
      throw new Error(
        `Login failed (${login.status}): ${JSON.stringify(login.body)}`,
      );
    }
    token = login.body.data.accessToken;
    userId = login.body.data.user.id as string;
  });

  afterAll(async () => {
    // Delete in FK-safe order. `reversal_of_id` is a self-reference, so the
    // REVERSAL rows must go before the NORMAL rows they point at.
    await prisma.stockMovement.deleteMany({
      where: { productId, movementType: 'REVERSAL' },
    });
    await prisma.stockMovement.deleteMany({
      where: { productId },
    });
    await prisma.transactionDetail.deleteMany({ where: { productId } });
    await prisma.transaction.deleteMany({
      where: {
        OR: [{ details: { some: { productId } } }, { supplierId }],
      },
    });
    await prisma.product.deleteMany({ where: { id: productId } });
    await prisma.supplier.deleteMany({ where: { id: supplierId } });
    await prisma.category.deleteMany({ where: { id: categoryId } });
    await app.close();
  });

  const auth = () => ({ Authorization: `Bearer ${token}` });

  const stockOf = async (): Promise<number> => {
    const grouped = await prisma.stockMovement.groupBy({
      by: ['type'],
      where: { productId },
      _sum: { qty: true },
    });
    return grouped.reduce(
      (sum, row) =>
        sum +
        (row.type === TransactionType.IN
          ? Number(row._sum.qty ?? 0)
          : -Number(row._sum.qty ?? 0)),
      0,
    );
  };

  const createIn = (qty: number) =>
    request(app.getHttpServer())
      .post('/api/transactions')
      .set(auth())
      .send({
        type: TransactionType.IN,
        supplierId,
        items: [{ productId, qty }],
      });

  const createOut = (qty: number) =>
    request(app.getHttpServer())
      .post('/api/transactions')
      .set(auth())
      .send({
        type: TransactionType.OUT,
        items: [{ productId, qty }],
      });

  it('never oversells when many OUT requests race for the same stock', async () => {
    await createIn(10).expect(201);
    expect(await stockOf()).toBe(10);

    // 20 concurrent OUT requests of 1 unit each, only 10 can succeed.
    const results = await Promise.all(
      Array.from({ length: 20 }, () => createOut(1)),
    );

    const created = results.filter((r) => r.status === 201);
    const rejected = results.filter((r) => r.status === 400);

    expect(created).toHaveLength(10);
    expect(rejected).toHaveLength(10);
    expect(await stockOf()).toBe(0);
  });

  it('keeps stock consistent when IN and OUT requests interleave', async () => {
    const before = await stockOf();

    const requests = [
      { run: () => createIn(5), qty: 5, isIn: true },
      { run: () => createOut(3), qty: 3, isIn: false },
      { run: () => createIn(2), qty: 2, isIn: true },
      { run: () => createOut(4), qty: 4, isIn: false },
      { run: () => createOut(1), qty: 1, isIn: false },
    ];

    const results = await Promise.all(requests.map((r) => r.run()));

    // Every request must either succeed or fail with a stock error, never 500.
    for (const res of results) {
      expect([201, 400]).toContain(res.status);
    }

    const expectedDelta = results.reduce((delta, res, index) => {
      if (res.status !== 201) return delta;
      const { qty, isIn } = requests[index];
      return delta + (isIn ? qty : -qty);
    }, 0);

    expect(await stockOf()).toBe(before + expectedDelta);
  });

  it('allows only one of two concurrent cancels to take effect', async () => {
    const created = await createIn(7).expect(201);
    const trxId = created.body.data.id as string;
    const before = await stockOf();

    const [first, second] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/transactions/${trxId}/cancel`)
        .set(auth()),
      request(app.getHttpServer())
        .post(`/api/transactions/${trxId}/cancel`)
        .set(auth()),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 409]);

    // Stock must be reversed exactly once.
    expect(await stockOf()).toBe(before - 7);
  });
});
