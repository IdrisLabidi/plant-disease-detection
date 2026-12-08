import { z } from 'zod';

export const adviceEntrySchema = z.object({
  status: z.enum(['reviewed', 'general', 'uncertain']),
  summary: z.string(),
  actions: z.array(z.string()),
  prevention: z.string(),
  caution: z.string().nullable(),
  sources: z.array(
    z.object({
      title: z.string().min(1),
      url: z.string().url(),
    }),
  ),
});

export const adviceSchema = z.record(z.string(), adviceEntrySchema);

export type AdviceEntry = z.infer<typeof adviceEntrySchema>;
