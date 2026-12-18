// Creates the database (if missing) and runs database/schema.sql
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';

dotenv.config({ path: '.env.local' });
dotenv.config();

const name = process.env.DB_NAME || 'nexus_erp';
const conn = await mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  multipleStatements: true,
});

await conn.query(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
await conn.query(`USE \`${name}\``);
await conn.query(fs.readFileSync(path.resolve('database', 'schema.sql'), 'utf8'));
await conn.end();
console.log(`✔ Database "${name}" is ready (all tables created).`);
