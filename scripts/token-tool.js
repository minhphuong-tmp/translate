const CryptoJS = require('crypto-js');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

// Load environment variables from packages/functions/.env
const envPath = path.resolve(__dirname, '../packages/functions/.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const accessTokenKey = process.env.SHOPIFY_ACCESS_TOKEN_KEY || 'avada-apps-access-token';

function encrypt(text) {
  if (!text) return '';
  return CryptoJS.AES.encrypt(text, accessTokenKey).toString();
}

function decrypt(ciphertext) {
  if (!ciphertext) return '';
  try {
    const bytes = CryptoJS.AES.decrypt(ciphertext, accessTokenKey);
    return bytes.toString(CryptoJS.enc.Utf8);
  } catch (e) {
    return 'FAILED_TO_DECRYPT (Wrong Key or Invalid Ciphertext)';
  }
}

const args = process.argv.slice(2);
const mode = args[0]; // --encrypt or --decrypt
const value = args[1];

if (!mode || !value) {
  console.log('\nAVADA Token Tool');
  console.log('Usage:');
  console.log('  node scripts/token-tool.js --encrypt <raw_token>');
  console.log('  node scripts/token-tool.js --decrypt <encrypted_token>\n');
  console.log(`Current Key: ${accessTokenKey}`);
  process.exit(0);
}

if (mode === '--encrypt') {
  const result = encrypt(value);
  console.log('\n--- ENCRYPTION RESULT ---');
  console.log(`Raw Token: ${value}`);
  console.log(`Encrypted (Save this to accessTokenHash in Firestore):`);
  console.log(`\x1b[32m${result}\x1b[0m\n`);
} else if (mode === '--decrypt') {
  const result = decrypt(value);
  console.log('\n--- DECRYPTION RESULT ---');
  console.log(`Ciphertext: ${value}`);
  console.log(`Decrypted Token:`);
  console.log(`\x1b[32m${result}\x1b[0m\n`);
} else {
  console.log('Invalid mode. Use --encrypt or --decrypt');
}
