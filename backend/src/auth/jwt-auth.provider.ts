import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { ULID_REGEX } from '../common/pipes/parse-ulid.pipe.js';
import type { AuthUser } from './auth.types.js';
import { UsersRepository } from './users.repository.js';

@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 1 });
  }

  async validate({ sub }: JwtClaims): Promise<AuthUser | null> {
    if (!sub || !ULID_REGEX.test(sub)) return null;
    return this.users.findById(sub);
  }
}
