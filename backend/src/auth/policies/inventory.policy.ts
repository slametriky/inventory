import { Policy, type PolicyBefore } from '@nestjs/authorization';
import { UserRole } from '../../generated/prisma/enums.js';
import type { AuthUser } from '../auth.types.js';

@Policy()
export class InventoryPolicy implements PolicyBefore<AuthUser> {
  before(user: AuthUser | null): boolean | undefined {
    if (user?.role === UserRole.ADMIN) {
      return true;
    }
    return undefined;
  }

  readMaster(user: AuthUser | null): boolean {
    return user !== null;
  }

  manageMaster(user: AuthUser | null): boolean {
    return user?.role === UserRole.ADMIN;
  }

  readTransaction(user: AuthUser | null): boolean {
    return user !== null;
  }

  createTransaction(user: AuthUser | null): boolean {
    return user !== null;
  }

  cancelTransaction(user: AuthUser | null): boolean {
    return user !== null;
  }

  manageTransaction(user: AuthUser | null): boolean {
    return user?.role === UserRole.ADMIN;
  }

  manageUsers(user: AuthUser | null): boolean {
    return user?.role === UserRole.ADMIN;
  }
}
