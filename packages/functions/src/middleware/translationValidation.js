import {z} from 'zod';
import {validate} from './validate';

export const autoTranslateSchema = z.object({
  locale: z.string().min(2, 'Language code is required'),
  sourceLocale: z.string().default('en'),
  items: z.array(z.any()).min(1, 'Items array must not be empty'),
  resourceType: z.string().optional()
});

export const saveTranslationsSchema = z.object({
  locale: z.string().min(2, 'Language code is required'),
  translations: z.array(z.any()).min(1, 'Translations must not be empty')
});

export const validateAutoTranslate = validate(autoTranslateSchema);
export const validateSaveTranslations = validate(saveTranslationsSchema);
