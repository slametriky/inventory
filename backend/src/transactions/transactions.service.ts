import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  buildPaginationMeta,
  type PaginatedResult,
} from '../common/dto/pagination-query.dto.js';
import {
  MovementType,
  Prisma,
  TransactionType,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CreateTransactionDto,
  TransactionItemDto,
} from './dto/create-transaction.dto.js';
import { QueryTransactionsDto } from './dto/query-transactions.dto.js';

const TRANSACTION_INCLUDE = {
  supplier: { select: { id: true, name: true, phone: true } },
  user: { select: { id: true, name: true, email: true, role: true } },
  canceler: { select: { id: true, name: true, email: true, role: true } },
  details: {
    where: { qty: { gt: 0 } },
    orderBy: { createdAt: 'asc' },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          category: { select: { id: true, name: true } },
        },
      },
    },
  },
  stockMovements: {
    orderBy: { createdAt: 'asc' },
  },
} as const;

export type TransactionWithRelations = Prisma.TransactionGetPayload<{
  include: typeof TRANSACTION_INCLUDE;
}>;

interface LockedProductRow {
  id: string;
  name: string;
}

function signedQty(type: TransactionType, qty: number): number {
  return type === TransactionType.IN ? qty : -qty;
}

function oppositeType(type: TransactionType): TransactionType {
  return type === TransactionType.IN ? TransactionType.OUT : TransactionType.IN;
}

function generateTransactionNumber(type: TransactionType): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = randomUUID().slice(0, 8).toUpperCase();
  return `TRX-${type}-${datePart}-${randomPart}`;
}

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    query: QueryTransactionsDto,
  ): Promise<PaginatedResult<TransactionWithRelations>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const search = query.search?.trim();

    const dateFilter: Prisma.DateTimeFilter | undefined =
      query.startDate || query.endDate
        ? {
            ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
            ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
          }
        : undefined;

    const where: Prisma.TransactionWhereInput = {
      ...(query.type !== undefined ? { type: query.type } : {}),
      ...(query.isCanceled !== undefined
        ? { isCanceled: query.isCanceled }
        : {}),
      ...(query.supplierId !== undefined ? { supplierId: query.supplierId } : {}),
      ...(query.productId !== undefined
        ? {
            details: {
              some: { productId: query.productId, qty: { gt: 0 } },
            },
          }
        : {}),
      ...(dateFilter ? { transactionDate: dateFilter } : {}),
      ...(search
        ? {
            OR: [
              { transactionNumber: { contains: search } },
              { notes: { contains: search } },
              {
                details: {
                  some: {
                    qty: { gt: 0 },
                    product: { name: { contains: search } },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: TRANSACTION_INCLUDE,
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async findOne(id: string): Promise<TransactionWithRelations> {
    const trx = await this.prisma.transaction.findUnique({
      where: { id },
      include: TRANSACTION_INCLUDE,
    });
    if (!trx) {
      throw new NotFoundException(`Transaksi dengan ID ${id} tidak ditemukan`);
    }
    return trx;
  }

  async create(
    dto: CreateTransactionDto,
    userId: string,
  ): Promise<TransactionWithRelations> {
    this.ensureNoDuplicateProducts(dto.items);

    return this.prisma.$transaction(async (tx) => {
      await this.ensureSupplierForType(tx, dto.type, dto.supplierId);

      const productIds = dto.items.map((item) => item.productId);
      const { productMap, stockMap } = await this.lockAndComputeStocks(
        tx,
        productIds,
      );

      for (const line of dto.items) {
        const currentStock = stockMap.get(line.productId) ?? 0;
        if (dto.type === TransactionType.OUT && currentStock < line.qty) {
          const product = productMap.get(line.productId)!;
          throw new BadRequestException(
            `Stok barang "${product.name}" tidak mencukupi. Stok tersedia: ${currentStock}, diminta keluar: ${line.qty}`,
          );
        }
      }

      const transaction = await tx.transaction.create({
        data: {
          transactionNumber: generateTransactionNumber(dto.type),
          type: dto.type,
          supplierId: dto.supplierId ?? null,
          userId,
          transactionDate: new Date(),
          notes: dto.notes?.trim() ?? null,
        },
      });

      for (const line of dto.items) {
        const detail = await tx.transactionDetail.create({
          data: {
            transactionId: transaction.id,
            productId: line.productId,
            qty: line.qty,
          },
        });

        await tx.stockMovement.create({
          data: {
            productId: line.productId,
            transactionId: transaction.id,
            transactionDetailId: detail.id,
            type: dto.type,
            movementType: MovementType.NORMAL,
            qty: line.qty,
          },
        });
      }

      const hydrated = await tx.transaction.findUnique({
        where: { id: transaction.id },
        include: TRANSACTION_INCLUDE,
      });
      return hydrated!;
    });
  }

  async cancel(id: string, userId: string): Promise<TransactionWithRelations> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM transactions WHERE id = ${id} FOR UPDATE
      `;

      const existing = await tx.transaction.findUnique({
        where: { id },
        include: {
          stockMovements: {
            where: {
              movementType: MovementType.NORMAL,
              reversedBy: { is: null },
            },
          },
        },
      });
      if (!existing) {
        throw new NotFoundException(`Transaksi dengan ID ${id} tidak ditemukan`);
      }

      if (existing.isCanceled) {
        throw new ConflictException('Transaksi sudah dibatalkan sebelumnya');
      }

      const reversalDeltaMap = new Map<string, number>();
      for (const movement of existing.stockMovements) {
        const prev = reversalDeltaMap.get(movement.productId) ?? 0;
        reversalDeltaMap.set(
          movement.productId,
          prev - signedQty(movement.type, movement.qty),
        );
      }

      const productIds = Array.from(reversalDeltaMap.keys());
      const { productMap, stockMap } = await this.lockAndComputeStocks(
        tx,
        productIds,
      );

      for (const productId of productIds) {
        const currentStock = stockMap.get(productId) ?? 0;
        const reversalDelta = reversalDeltaMap.get(productId) ?? 0;
        if (currentStock + reversalDelta < 0) {
          const product = productMap.get(productId)!;
          throw new ConflictException(
            `Transaksi masuk untuk "${product.name}" tidak dapat dibatalkan karena sisa stok saat ini (${currentStock}) lebih kecil dari jumlah penyesuaian (${Math.abs(reversalDelta)})`,
          );
        }
      }

      for (const movement of existing.stockMovements) {
        await tx.stockMovement.create({
          data: {
            productId: movement.productId,
            transactionId: id,
            transactionDetailId: movement.transactionDetailId,
            type: oppositeType(movement.type),
            movementType: MovementType.REVERSAL,
            qty: movement.qty,
            reversalOfId: movement.id,
          },
        });
      }

      return tx.transaction.update({
        where: { id },
        data: {
          isCanceled: true,
          cancelledAt: new Date(),
          cancelledBy: userId,
        },
        include: TRANSACTION_INCLUDE,
      });
    });
  }

  private ensureNoDuplicateProducts(items: TransactionItemDto[]): void {
    const seen = new Set<string>();
    for (const line of items) {
      if (seen.has(line.productId)) {
        throw new BadRequestException(
          `Barang dengan ID ${line.productId} tercantum lebih dari sekali dalam transaksi`,
        );
      }
      seen.add(line.productId);
    }
  }

  private async ensureSupplierExists(
    tx: Prisma.TransactionClient,
    supplierId?: string | null,
  ): Promise<void> {
    if (supplierId === undefined || supplierId === null) {
      return;
    }

    const supplier = await tx.supplier.findUnique({
      where: { id: supplierId },
      select: { id: true },
    });
    if (!supplier) {
      throw new BadRequestException(
        `Supplier dengan ID ${supplierId} tidak ditemukan`,
      );
    }
  }

  private async ensureSupplierForType(
    tx: Prisma.TransactionClient,
    type: TransactionType,
    supplierId?: string | null,
  ): Promise<void> {
    if (type === TransactionType.IN) {
      if (!supplierId) {
        throw new BadRequestException(
          'Supplier wajib diisi untuk transaksi barang masuk (IN)',
        );
      }
      await this.ensureSupplierExists(tx, supplierId);
      return;
    }

    if (supplierId !== undefined && supplierId !== null) {
      throw new BadRequestException(
        'Supplier tidak boleh diisi untuk transaksi barang keluar (OUT)',
      );
    }
  }

  private async lockAndComputeStocks(
    tx: Prisma.TransactionClient,
    productIds: string[],
  ): Promise<{
    productMap: Map<string, LockedProductRow>;
    stockMap: Map<string, number>;
  }> {
    const sortedIds = Array.from(new Set(productIds)).sort();
    const productMap = new Map<string, LockedProductRow>();
    const stockMap = new Map<string, number>();

    if (sortedIds.length === 0) {
      return { productMap, stockMap };
    }

    // Lock parent product rows in deterministic sorted ULID order to prevent race conditions & deadlocks
    const lockedProducts = await tx.$queryRaw<LockedProductRow[]>`
      SELECT id, name
      FROM products
      WHERE id IN (${Prisma.join(sortedIds)})
      ORDER BY id ASC
      FOR UPDATE
    `;

    for (const row of lockedProducts) {
      productMap.set(row.id, row);
    }

    for (const productId of sortedIds) {
      if (!productMap.has(productId)) {
        throw new BadRequestException(
          `Barang dengan ID ${productId} tidak ditemukan`,
        );
      }
    }

    const grouped = await tx.stockMovement.groupBy({
      by: ['productId', 'type'],
      where: { productId: { in: sortedIds } },
      _sum: { qty: true },
    });

    for (const row of grouped) {
      const qty = Number(row._sum.qty ?? 0);
      const prev = stockMap.get(row.productId) ?? 0;
      stockMap.set(
        row.productId,
        row.type === TransactionType.IN ? prev + qty : prev - qty,
      );
    }

    return { productMap, stockMap };
  }
}
