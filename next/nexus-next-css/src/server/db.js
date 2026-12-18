// MySQL connection pool (mysql2/promise), shared by all API routes.
// Cached on globalThis so `next dev` hot-reload does not open new pools.
import mysql from 'mysql2/promise';

function createPool() {
  return mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'nexus_erp',
    waitForConnections: true,
    connectionLimit: 10,
    dateStrings: true,     // DATE / DATETIME as strings (no timezone shifts)
    decimalNumbers: true,  // DECIMAL as numbers
    charset: 'utf8mb4',
  });
}

export const pool = globalThis.__nexusPool || (globalThis.__nexusPool = createPool());

/** Parameterised query → rows (or OkPacket for writes). */
export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

/** Transaction helper: await tx(async (q) => { await q(...) }) */
export async function tx(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const q = async (sql, params = []) => (await conn.query(sql, params))[0];
    const result = await work(q);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
