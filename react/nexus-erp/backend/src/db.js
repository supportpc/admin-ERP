// MySQL connection pool (mysql2/promise). One pool is shared by the whole app.
import 'dotenv/config';
import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'nexus_erp',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,      // return DATE/DATETIME as strings (no timezone shifts)
  decimalNumbers: true,   // return DECIMAL as JS numbers
  charset: 'utf8mb4',
});

/** Run a parameterised query and return rows (or the OkPacket for writes). */
export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

/** Run several statements in one transaction: await tx(async (q) => { await q(...) }) */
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
