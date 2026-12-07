import { z } from 'zod';

export const chatSourceSchema = z.object({
  source_fichier: z.string().nullable(),
  plante: z.string().nullable(),
  content: z.string(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  score: z.number().nullable().optional(),
});

export const chatResponseSchema = z.object({
  response: z.string(),
  sources: z.array(chatSourceSchema),
});

export const chatTokenEventSchema = z.object({
  delta: z.string(),
});

export const chatSourcesEventSchema = z.object({
  sources: z.array(chatSourceSchema),
});

export type ChatSource = z.infer<typeof chatSourceSchema>;
export type ChatResponse = z.infer<typeof chatResponseSchema>;

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
  streaming?: boolean;
  error?: string;
  createdAt: string;
};

export type PlantFilterOption = {
  label: string;
  value: string | null;
};

export const MAX_CHAT_MESSAGE_LENGTH = 10000;

export const PLANT_FILTER_OPTIONS: PlantFilterOption[] = [
  { label: 'All plants', value: null },
  { label: 'Apple', value: 'Apple' },
  { label: 'Tomato', value: 'Tomato' },
  { label: 'Corn', value: 'Corn' },
];

export const STARTER_PROMPTS = [
  'How do I recognize and manage apple black rot?',
  'What cultural practices help prevent fungal leaf spots?',
  'When should infected leaves be pruned or removed?',
];
