import { describe, expect, it } from 'vitest';
import type { AuthUser } from '../auth.types.js';
import { UserRole } from '../../generated/prisma/enums.js';
import { InventoryPolicy } from './inventory.policy.js';

describe('InventoryPolicy', () => {
  const policy = new InventoryPolicy();

  const admin: AuthUser = {
    id: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
    name: 'Admin',
    email: 'admin@gmail.com',
    role: UserRole.ADMIN,
  };

  const staff: AuthUser = {
    id: '01ARZ3NDEKTSV4RRFFQ69G5FAW',
    name: 'Staff',
    email: 'staff@gmail.com',
    role: UserRole.STAFF,
  };

  it('allows ADMIN everything via before()', () => {
    expect(policy.before(admin)).toBe(true);
    expect(policy.before(staff)).toBeUndefined();
    expect(policy.before(null)).toBeUndefined();
  });

  it('allows STAFF to read master, read transactions, create and cancel transactions', () => {
    expect(policy.readMaster(staff)).toBe(true);
    expect(policy.readTransaction(staff)).toBe(true);
    expect(policy.createTransaction(staff)).toBe(true);
    expect(policy.cancelTransaction(staff)).toBe(true);
  });

  it('denies STAFF from modifying master data, modifying transactions, or managing users', () => {
    expect(policy.manageMaster(staff)).toBe(false);
    expect(policy.manageTransaction(staff)).toBe(false);
    expect(policy.manageUsers(staff)).toBe(false);
  });

  it('denies unauthenticated users on all abilities', () => {
    expect(policy.readMaster(null)).toBe(false);
    expect(policy.manageMaster(null)).toBe(false);
    expect(policy.readTransaction(null)).toBe(false);
    expect(policy.createTransaction(null)).toBe(false);
    expect(policy.cancelTransaction(null)).toBe(false);
    expect(policy.manageTransaction(null)).toBe(false);
    expect(policy.manageUsers(null)).toBe(false);
  });
});
