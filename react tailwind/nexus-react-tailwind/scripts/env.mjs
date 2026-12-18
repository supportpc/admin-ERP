// Creates backend/.env and frontend/.env from the examples (only if missing)
// and puts a random JWT_SECRET in backend/.env.
import fs from 'node:fs';
import crypto from 'node:crypto';

function make(target, example, edit = (s) => s) {
  if (fs.existsSync(target)) { console.log(`• ${target} already exists – kept as it is`); return; }
  fs.writeFileSync(target, edit(fs.readFileSync(example, 'utf8')));
  console.log(`✔ created ${target}`);
}

make('backend/.env', 'backend/.env.example', (s) =>
  s.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${crypto.randomBytes(32).toString('hex')}`));
make('frontend/.env', 'frontend/.env.example');

console.log('\nNext: open backend/.env and set DB_USER, DB_PASSWORD (and DB_NAME), then run:\n  npm run db:setup\n  npm run dev');
