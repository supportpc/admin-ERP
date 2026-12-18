// Loads settings from backend/.env.local (if present) and backend/.env
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config();
