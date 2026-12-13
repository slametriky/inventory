import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  buildPaginationMeta,
  type PaginatedResult,
  type PaginationQueryDto,
} from '../common/dto/pagination-query.dto.js';
import { Prisma, TransactionType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { QueryProductsDto } from './dto/query-products.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

export interface ProductResponse {
  id: string;
  categoryId: string;
  name: string;
  stock: number;
  category: { id: string; name: string };
  createdAt: Date;
  updatedAt: Date;
}

const PRODUCT_INCLUDE = {
  category: { select: { id: true, name: true } },
} as const;

type ProductWithCategory = Prisma.ProductGetPayload<{
  include: typeof PRODUCT_INCLUDE;
}>;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    query: QueryProductsDto,
  ): Promise<PaginatedResult<ProductResponse>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const search = query.search?.trim();

    const where: Prisma.ProductWhereInput = {
      ...(query.categoryId !== undefined ? { categoryId: query.categoryId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { category: { name: { contains: search } } },
            ],
          }
        : {}),
    };

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: PRODUCT_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    const stockMap = await this.getStockMap(products.map((p) => p.id));

    return {
      items: products.map((product) =>
        this.toResponse(product, stockMap.get(product.id) ?? 0),
      ),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async findOne(id: string): Promise<ProductResponse> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: PRODUCT_INCLUDE,
    });
    if (!product) {
      throw new NotFoundException(`Barang dengan ID ${id} tidak ditemukan`);
    }

    const stockMap = await this.getStockMap([product.id]);
    return this.toResponse(product, stockMap.get(product.id) ?? 0);
  }

  async create(dto: CreateProductDto): Promise<ProductResponse> {
    await this.ensureCategoryExists(dto.categoryId);

    const created = await this.prisma.product.create({
      data: {
        name: dto.name.trim(),
        categoryId: dto.categoryId,
      },
      include: PRODUCT_INCLUDE,
    });

    return this.toResponse(created, 0);
  }

  async update(id: string, dto: UpdateProductDto): Promise<ProductResponse> {
    await this.findOne(id);
    if (dto.categoryId !== undefined) {
      await this.ensureCategoryExists(dto.categoryId);
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
      },
      include: PRODUCT_INCLUDE,
    });

    const stockMap = await this.getStockMap([updated.id]);
    return this.toResponse(updated, stockMap.get(updated.id) ?? 0);
  }

  async remove(id: string): Promise<{ id: string; deleted: true }> {
    await this.findOne(id);
    const [detailCount, movementCount] = await Promise.all([
      this.prisma.transactionDetail.count({ where: { productId: id } }),
      this.prisma.stockMovement.count({ where: { productId: id } }),
    ]);

    if (detailCount > 0 || movementCount > 0) {
      throw new ConflictException(
        'Barang tidak dapat dihapus karena sudah memiliki riwayat transaksi atau pergerakan stok',
      );
    }

    await this.prisma.product.delete({ where: { id } });
    return { id, deleted: true };
  }

  async listMovements(id: string, query: PaginationQueryDto) {
    await this.findOne(id);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: Prisma.StockMovementWhereInput = { productId: id };
    const [items, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        include: {
          transaction: {
            select: {
              id: true,
              transactionNumber: true,
              type: true,
              transactionDate: true,
              isCanceled: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  private async ensureCategoryExists(categoryId: string): Promise<void> {
    const category = await this.prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    if (!category) {
      throw new BadRequestException(
        `Kategori dengan ID ${categoryId} tidak ditemukan`,
      );
    }
  }

  private async getStockMap(
    productIds: string[],
  ): Promise<Map<string, number>> {
    const stockMap = new Map<string, number>();
    if (productIds.length === 0) return stockMap;

    const grouped = await this.prisma.stockMovement.groupBy({
      by: ['productId', 'type'],
      where: { productId: { in: productIds } },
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

    return stockMap;
  }

  private toResponse(
    product: ProductWithCategory,
    stock: number,
  ): ProductResponse {
    return {
      id: product.id,
      categoryId: product.categoryId,
      name: product.name,
      stock,
      category: product.category,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }
}
