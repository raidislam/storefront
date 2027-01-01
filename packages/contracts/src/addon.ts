import { z } from 'zod';

export const addonKeySchema = z.enum(['DROPSHIPPING']);
export type AddonKey = z.infer<typeof addonKeySchema>;

export const addonTierSchema = z.enum(['LITE', 'PRO']);
export type AddonTier = z.infer<typeof addonTierSchema>;

// Describes what the server reports. Never accept this from a client as proof
// of entitlement.
export const storeAddonSchema = z.object({
  storeId: z.string().min(1),
  addon: addonKeySchema,
  tier: addonTierSchema,
  isActive: z.boolean(),
});
export type StoreAddon = z.infer<typeof storeAddonSchema>;
