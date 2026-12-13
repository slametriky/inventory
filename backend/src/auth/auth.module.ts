import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthProvider } from './jwt-auth.provider.js';
import { InventoryPolicy } from './policies/inventory.policy.js';
import { UsersRepository } from './users.repository.js';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [UsersRepository, JwtAuthProvider, InventoryPolicy, AuthService],
  exports: [UsersRepository, InventoryPolicy],
})
export class AuthModule {}
