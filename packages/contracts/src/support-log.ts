import { z } from 'zod';

import { platformSchema } from './store.js';

export const supportLogStatusSchema = z.enum([
  'RESOLVED',
  'ESCALATED',
  'SKIPPED',
  'FAILED',
]);
export type SupportLogStatus = z.infer<typeof supportLogStatusSchema>;

export const supportLogSummarySchema = z.object({
  id: z.string().min(1),
  storeId: z.string().min(1),
  status: supportLogStatusSchema,
  summary: z.string(),
  createdAt: z.iso.datetime(),
});
export type SupportLogSummary = z.infer<typeof supportLogSummarySchema>;

export const supportLogDetailSchema = supportLogSummarySchema.extend({
  platform: platformSchema,
  customerMessage: z.string().nullable(),
  aiReply: z.string().nullable(),
  reason: z.string().nullable(),
});
export type SupportLogDetail = z.infer<typeof supportLogDetailSchema>;

// The server must still check that the caller may access this storeId.
export const supportLogListQuerySchema = z.strictObject({
  storeId: z.string().min(1, 'storeId is required'),
  status: supportLogStatusSchema.optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type SupportLogListQuery = z.infer<typeof supportLogListQuerySchema>;

export const supportLogListResponseSchema = z.object({
  items: z.array(supportLogSummarySchema),
  nextCursor: z.string().nullable(),
});
export type SupportLogListResponse = z.infer<
  typeof supportLogListResponseSchema
>;
