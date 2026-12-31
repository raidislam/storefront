import { z } from 'zod';

export const platformSchema = z.enum(['SHOPIFY', 'WOOCOMMERCE']);
export type Platform = z.infer<typeof platformSchema>;

export const storeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  platform: platformSchema,
  isActive: z.boolean(),
  aiEnabled: z.boolean(),
});
export type Store = z.infer<typeof storeSchema>;

export const storeListSchema = z.array(storeSchema);

export const updateKillSwitchRequestSchema = z
  .strictObject({
    isActive: z.boolean().optional(),
    aiEnabled: z.boolean().optional(),
  })
  .refine(
    (value) => value.isActive !== undefined || value.aiEnabled !== undefined,
    'Provide isActive or aiEnabled',
  );
export type UpdateKillSwitchRequest = z.infer<
  typeof updateKillSwitchRequestSchema
>;
