import { $Enums } from '@prisma/client';
import {
  addonKeySchema,
  addonTierSchema,
  platformSchema,
  supportLogStatusSchema,
  userRoleSchema,
} from 'contracts';

describe('Prisma enums match shared contracts', () => {
  it.each([
    ['UserRole', $Enums.UserRole, userRoleSchema],
    ['Platform', $Enums.Platform, platformSchema],
    ['SupportLogStatus', $Enums.SupportLogStatus, supportLogStatusSchema],
    ['AddonKey', $Enums.AddonKey, addonKeySchema],
    ['AddonTier', $Enums.AddonTier, addonTierSchema],
  ])('%s', (_name, prismaEnum, schema) => {
    expect(Object.values(prismaEnum).sort()).toEqual([...schema.options].sort());
  });
});
