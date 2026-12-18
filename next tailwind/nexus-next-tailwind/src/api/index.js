/**
 * NEXT_PUBLIC_USE_MOCK=true  → demo data stored in the browser (no database needed)
 * NEXT_PUBLIC_USE_MOCK=false → real API routes in this app (src/app/api) + MySQL
 */
import http from './http.js';
import mock from './mock.js';

export const IS_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === 'true';
export const api = IS_MOCK ? mock : http;

/* Dropdown option cache shared by all forms/filters */
const optionCache = new Map();
export function loadOptions(module) {
  if (!optionCache.has(module)) {
    optionCache.set(module, api.options(module).catch((e) => { optionCache.delete(module); throw e; }));
  }
  return optionCache.get(module);
}
export const invalidateOptions = (module) => optionCache.delete(module);
