import { isStaffAccount } from './staff';

describe('isStaffAccount', () => {
  it('is true for every back-office role', () => {
    for (const role of ['ADMIN', 'FINANCE', 'SUPPORT'] as const) expect(isStaffAccount({ roles: [role] })).toBe(true);
  });
  it('is false for shoppers and sellers', () => {
    expect(isStaffAccount({ roles: ['SHOPPER'] })).toBe(false);
    expect(isStaffAccount({ roles: ['SELLER_OWNER', 'SELLER_STAFF'] })).toBe(false);
    expect(isStaffAccount(undefined)).toBe(false);
  });
});
