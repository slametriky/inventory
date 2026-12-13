import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MovementType, TransactionType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TransactionsService } from './transactions.service.js';

const PROD_1 = '01ARZ3NDEKTSV4RRFFQ69G5FA1';
const PROD_2 = '01ARZ3NDEKTSV4RRFFQ69G5FA2';
const SUP_1 = '01ARZ3NDEKTSV4RRFFQ69G5FB1';
const USER_1 = '01ARZ3NDEKTSV4RRFFQ69G5FC1';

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

describe('TransactionsService', () => {
  let service: TransactionsService;
  let products: Map<string, { id: string; name: string }>;
  let movements: Array<{
    id: string;
    productId: string;
    transactionId: string;
    transactionDetailId: string;
    type: TransactionType;
    movementType: MovementType;
    qty: number;
    reversalOfId: string | null;
    createdAt: Date;
  }>;
  let details: Array<{
    id: string;
    transactionId: string;
    productId: string;
    qty: number;
    createdAt: Date;
  }>;
  let transactions: Map<string, any>;
  let idSeq: number;

  const nextId = (prefix: string) =>
    `${prefix}${String(idSeq++).padStart(25, '0')}`;

  const computeStock = (productId: string): number =>
    movements
      .filter((m) => m.productId === productId)
      .reduce(
        (sum, m) => sum + (m.type === TransactionType.IN ? m.qty : -m.qty),
        0,
      );

  const mockTx = {
    $queryRaw: vi.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const sql = strings.join('?');
      if (sql.includes('FROM products')) {
        const ids = extractSqlStrings(values);
        return ids
          .filter((id) => products.has(id))
          .sort()
          .map((id) => ({ ...products.get(id)! }));
      }
      return [];
    }),
    supplier: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        where.id === SUP_1 ? { id: SUP_1 } : null,
      ),
    },
    stockMovement: {
      groupBy: vi.fn(async ({ where }: any) => {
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
      }),
      create: vi.fn(async ({ data }: any) => {
        const row = {
          id: nextId('M'),
          productId: data.productId,
          transactionId: data.transactionId,
          transactionDetailId: data.transactionDetailId,
          type: data.type,
          movementType: data.movementType,
          qty: data.qty,
          reversalOfId: data.reversalOfId ?? null,
          createdAt: new Date(),
        };
        movements.push(row);
        return row;
      }),
    },
    transactionDetail: {
      create: vi.fn(async ({ data }: any) => {
        const row = {
          id: nextId('D'),
          transactionId: data.transactionId,
          productId: data.productId,
          qty: data.qty,
          createdAt: new Date(),
        };
        details.push(row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const row = details.find((d) => d.id === where.id)!;
        row.qty = data.qty;
        return row;
      }),
    },
    transaction: {
      create: vi.fn(async ({ data }: any) => {
        const id = nextId('T');
        const trx = {
          id,
          ...data,
          isCanceled: false,
          cancelledAt: null,
          cancelledBy: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        transactions.set(id, trx);
        return trx;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        const trx = transactions.get(where.id);
        if (!trx) return null;
        const trxDetails = details.filter((d) => d.transactionId === trx.id);
        const trxMovements = movements.filter(
          (m) => m.transactionId === trx.id,
        );
        const activeMovements = trxMovements.filter(
          (m) =>
            m.movementType === MovementType.NORMAL &&
            !movements.some((rev) => rev.reversalOfId === m.id),
        );
        return {
          ...trx,
          details: trxDetails,
          stockMovements: activeMovements,
        };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const trx = transactions.get(where.id)!;
        Object.assign(trx, data, { updatedAt: new Date() });
        return {
          ...trx,
          details: details.filter((d) => d.transactionId === trx.id),
          stockMovements: movements.filter((m) => m.transactionId === trx.id),
        };
      }),
    },
  };

  const mockPrisma = {
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx),
    ),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    idSeq = 1;
    products = new Map([
      [PROD_1, { id: PROD_1, name: 'Scanner 2D' }],
      [PROD_2, { id: PROD_2, name: 'Label Thermal' }],
    ]);
    details = [];
    movements = [
      {
        id: nextId('M'),
        productId: PROD_1,
        transactionId: '01ARZ3NDEKTSV4RRFFQ69G5FT0',
        transactionDetailId: '01ARZ3NDEKTSV4RRFFQ69G5FD0',
        type: TransactionType.IN,
        movementType: MovementType.NORMAL,
        qty: 10,
        reversalOfId: null,
        createdAt: new Date(),
      },
      {
        id: nextId('M'),
        productId: PROD_2,
        transactionId: '01ARZ3NDEKTSV4RRFFQ69G5FT0',
        transactionDetailId: '01ARZ3NDEKTSV4RRFFQ69G5FD1',
        type: TransactionType.IN,
        movementType: MovementType.NORMAL,
        qty: 5,
        reversalOfId: null,
        createdAt: new Date(),
      },
    ];
    transactions = new Map();

    const moduleRef = await Test.createTestingModule({
      providers: [
        TransactionsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = moduleRef.get(TransactionsService);
  });

  it('records NORMAL IN movements and increases computed stock atomically', async () => {
    await service.create(
      {
        type: TransactionType.IN,
        supplierId: SUP_1,
        items: [
          { productId: PROD_1, qty: 5 },
          { productId: PROD_2, qty: 10 },
        ],
      },
      USER_1,
    );

    expect(computeStock(PROD_1)).toBe(15);
    expect(computeStock(PROD_2)).toBe(15);
  });

  it('records NORMAL OUT movement when stock is sufficient', async () => {
    await service.create(
      {
        type: TransactionType.OUT,
        items: [{ productId: PROD_1, qty: 4 }],
      },
      USER_1,
    );

    expect(computeStock(PROD_1)).toBe(6);
  });

  it('rejects OUT transaction when requested qty exceeds available stock', async () => {
    await expect(
      service.create(
        {
          type: TransactionType.OUT,
          items: [{ productId: PROD_2, qty: 6 }],
        },
        USER_1,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(computeStock(PROD_2)).toBe(5);
  });

  it('rejects duplicate productId in a single transaction', async () => {
    await expect(
      service.create(
        {
          type: TransactionType.IN,
          items: [
            { productId: PROD_1, qty: 2 },
            { productId: PROD_1, qty: 3 },
          ],
        },
        USER_1,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('writes REVERSAL + new NORMAL movement on update and rejects negative stock', async () => {
    const trx = await service.create(
      {
        type: TransactionType.OUT,
        items: [{ productId: PROD_1, qty: 4 }],
      },
      USER_1,
    );
    expect(computeStock(PROD_1)).toBe(6);

    await service.update(trx.id, {
      items: [{ productId: PROD_1, qty: 7 }],
    });
    expect(computeStock(PROD_1)).toBe(3);

    await expect(
      service.update(trx.id, {
        items: [{ productId: PROD_1, qty: 12 }],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(computeStock(PROD_1)).toBe(3);
  });

  it('writes REVERSAL on cancel, restores OUT stock, and blocks canceling IN if stock already consumed', async () => {
    const trxIn = await service.create(
      {
        type: TransactionType.IN,
        items: [{ productId: PROD_2, qty: 10 }],
      },
      USER_1,
    );
    expect(computeStock(PROD_2)).toBe(15);

    const trxOut = await service.create(
      {
        type: TransactionType.OUT,
        items: [{ productId: PROD_2, qty: 8 }],
      },
      USER_1,
    );
    expect(computeStock(PROD_2)).toBe(7);

    await expect(service.cancel(trxIn.id, USER_1)).rejects.toThrow(
      ConflictException,
    );
    expect(computeStock(PROD_2)).toBe(7);

    const canceledOut = await service.cancel(trxOut.id, USER_1);
    expect(canceledOut.isCanceled).toBe(true);
    expect(computeStock(PROD_2)).toBe(15);

    const canceledIn = await service.cancel(trxIn.id, USER_1);
    expect(canceledIn.isCanceled).toBe(true);
    expect(computeStock(PROD_2)).toBe(5);
  });
});
