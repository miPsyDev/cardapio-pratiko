import { VALIDATION_LIMITS } from '../config/constants';

export function slugify(value: string, maxLength = VALIDATION_LIMITS.CATEGORY_SLUG_MAX): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}
