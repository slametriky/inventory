import { Injectable } from '@nestjs/common';
import type { UserRole } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from './auth.types.js';

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<AuthUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: USER_SELECT,
    });
  }

  async findCredentialsByEmail(
    email: string,
  ): Promise<{ user: AuthUser; passwordHash: string } | null> {
    const record = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: {
        ...USER_SELECT,
        password: true,
      },
    });
    if (!record) return null;

    const { password, ...user } = record;
    return { user, passwordHash: password };
  }

  async updatePasswordHash(id: string, password: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { password },
    });
  }

  async createUser(input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }): Promise<AuthUser> {
    return this.prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        password: input.password,
        role: input.role,
      },
      select: USER_SELECT,
    });
  }

  async listUsers(): Promise<AuthUser[]> {
    return this.prisma.user.findMany({
      select: USER_SELECT,
      orderBy: { createdAt: 'asc' },
    });
  }
}
