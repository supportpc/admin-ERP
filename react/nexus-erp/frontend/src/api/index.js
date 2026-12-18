/**
 * VITE_USE_MOCK=true  (default) → demo data stored in the browser (no backend needed)
 * VITE_USE_MOCK=false           → real Node.js API at VITE_API_URL
 */
import http from './http.js';
import mock from './mock.js';

export const IS_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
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
