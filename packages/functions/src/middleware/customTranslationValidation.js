import {z} from 'zod';
import {validate} from './validate';

export const createCustomTranslationSchema = z.object({
  originalText: z.string().min(1, 'Original text is required'),
  translations: z.record(z.string(), z.string()).optional().default({}),
  status: z.string().optional().default('active')
});

export const updateCustomTranslationSchema = z.object({
  originalText: z.string().min(1, 'Original text is required').optional(),
  translations: z.record(z.string(), z.string()).optional(),
  status: z.string().optional()
});

export const validateCreateCustomTranslation = validate(createCustomTranslationSchema);
export const validateUpdateCustomTranslation = validate(updateCustomTranslationSchema);
