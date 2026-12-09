const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from backend/.env or root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

module.exports = {
  PORT: process.env.PORT || 4000,
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS || '*',
  ROOM_INACTIVITY_TIMEOUT_MS: parseInt(process.env.ROOM_INACTIVITY_TIMEOUT_MS, 10) || 3600000,
  MAX_ROOM_CAPACITY: 50
};
