import 'dotenv/config';

export default {
  isProduction: process.env.APP_ENV === 'production',
  isLocal: process.env.APP_ENV === 'local' || process.env.NODE_ENV === 'development',
  baseUrl: process.env.APP_BASE_URL || ''
};
