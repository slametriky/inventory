import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  buildPaginationMeta,
  type PaginatedResult,
  type PaginationQueryDto,
} from '../common/dto/pagination-query.dto.js';
import type { Category } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<Category>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const search = query.search?.trim();

    const where = search ? { name: { contains: search } } : {};

    const [items, total] = await Promise.all([
      this.prisma.category.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.category.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async findOne(id: string): Promise<Category> {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundException(`Kategori dengan ID ${id} tidak ditemukan`);
    }
    return category;
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    const name = dto.name.trim();
    await this.ensureNameAvailable(name);

    return this.prisma.category.create({ data: { name } });
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<Category> {
    await this.findOne(id);

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      await this.ensureNameAvailable(name, id);
      return this.prisma.category.update({
        where: { id },
        data: { name },
      });
    }

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ id: string; deleted: true }> {
    await this.findOne(id);
    const usedCount = await this.prisma.product.count({
      where: { categoryId: id },
    });
    if (usedCount > 0) {
      throw new ConflictException(
        'Kategori tidak dapat dihapus karena masih digunakan pada data barang',
      );
    }

    await this.prisma.category.delete({ where: { id } });
    return { id, deleted: true };
  }

  private async ensureNameAvailable(name: string, excludeId?: string) {
    const category = await this.prisma.category.findUnique({
      where: { name },
      select: { id: true },
    });
    if (category && category.id !== excludeId) {
      throw new ConflictException('Nama kategori sudah terdaftar');
    }
  }
}
