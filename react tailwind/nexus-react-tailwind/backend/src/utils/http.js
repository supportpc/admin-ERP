/** Create an Error that the global error handler turns into an HTTP response. */
export const httpError = (status, message) => Object.assign(new Error(message), { status });

/** Wrap an async route so thrown errors go to next() automatically. */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Parse a list of numeric ids from the request body. */
export function parseIds(ids) {
  if (!Array.isArray(ids) || !ids.length) throw httpError(400, 'Please select at least one record');
  const clean = ids.map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (!clean.length) throw httpError(400, 'Invalid ids');
  return clean.slice(0, 1000);
}

export const slugify = (s = '') =>
  String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
