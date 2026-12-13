import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { UserRole } from '../generated/prisma/enums.js';
import type { AuthUser } from './auth.types.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { UsersRepository } from './users.repository.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async login(dto: LoginDto): Promise<{
    accessToken: string;
    tokenType: 'Bearer';
    expiresIn: number;
    user: AuthUser;
  }> {
    const found = await this.users.findCredentialsByEmail(dto.email);
    const valid = await this.passwordHasher.verify(
      dto.password,
      found?.passwordHash,
    );

    if (!valid || !found) {
      throw new UnauthorizedException('Email atau password salah');
    }

    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      const upgradedHash = await this.passwordHasher.hash(dto.password);
      await this.users.updatePasswordHash(found.user.id, upgradedHash);
    }

    const { accessToken, expiresIn } = await this.tokenService.issue(
      found.user.id,
      { method: 'password' },
    );

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
      user: found.user,
    };
  }

  async createUser(dto: CreateUserDto): Promise<AuthUser> {
    const existing = await this.users.findCredentialsByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email sudah terdaftar');
    }

    const passwordHash = await this.passwordHasher.hash(dto.password);
    return this.users.createUser({
      name: dto.name.trim(),
      email: dto.email,
      password: passwordHash,
      role: dto.role ?? UserRole.STAFF,
    });
  }

  async listUsers(): Promise<AuthUser[]> {
    return this.users.listUsers();
  }
}
