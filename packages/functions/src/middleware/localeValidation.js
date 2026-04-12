import {z} from 'zod';
import {validate} from './validate';

export const addLocaleSchema = z.object({
  locale: z.string().min(2, 'Language code is required')
});

export const updateLocaleSchema = z.object({
  published: z.boolean()
});

export const validateAddLocale = validate(addLocaleSchema);
export const validateUpdateLocale = validate(updateLocaleSchema);
