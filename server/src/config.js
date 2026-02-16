import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  mfaTempTokenExpiry: '5m',
  nodeEnv: process.env.NODE_ENV || 'development',
  dbPath: process.env.DB_PATH || './data/inventory.db',
  uploadDir: process.env.UPLOAD_DIR || './uploads',
  encryptionKey: process.env.ENCRYPTION_KEY || 'dev-encryption-key-change-in-production-32b',
  mfaIssuer: process.env.MFA_ISSUER || 'Inventory System',
};
