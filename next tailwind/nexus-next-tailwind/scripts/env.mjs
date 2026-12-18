// Creates .env.local from .env.example (only if missing) with a random JWT_SECRET.
import fs from 'node:fs';
import crypto from 'node:crypto';

if (fs.existsSync('.env.local')) {
  console.log('• .env.local already exists – kept as it is');
} else {
  const s = fs.readFileSync('.env.example', 'utf8')
    .replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${crypto.randomBytes(32).toString('hex')}`);
  fs.writeFileSync('.env.local', s);
  console.log('✔ created .env.local');
}
console.log('\nNext: open .env.local and set DB_USER, DB_PASSWORD (and DB_NAME), then run:\n  npm run db:setup\n  npm run dev');
