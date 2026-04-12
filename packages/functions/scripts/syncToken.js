const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');
const os = require('os');

const serviceAccountVal = require('../../../serviceAccount.development.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccountVal)
});

async function run() {
  const db = admin.firestore();
  console.log('Fishing for the newest Access Token in Firestore...');
  
  const shopName = 'avada-4945.myshopify.com';
  const doc = await db.collection('shops').doc(shopName).get();
  
  if (!doc.exists) {
    console.error('OH NO! The shop', shopName, 'DOES NOT EXIST in Firestore! Reinstallation failed completely!');
    process.exit(1);
  }
  
  const accessToken = doc.data().accessToken;
  console.log('✅ Found Shop Profile! New Token starts with:', accessToken.substring(0, 10), '...');

  const envPath = path.resolve(__dirname, '../../.env');
  const envVars = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  
  const tokenIndex = envVars.findIndex(line => line.startsWith('DEV_ACCESS_TOKEN='));
  if (tokenIndex !== -1) {
    envVars[tokenIndex] = `DEV_ACCESS_TOKEN=${accessToken}`;
  } else {
    envVars.push(`DEV_ACCESS_TOKEN=${accessToken}`);
  }
  
  fs.writeFileSync(envPath, envVars.join(os.EOL));
  console.log('✅ SUCCESS! Wrote the newest Token to packages/functions/.env!');
  console.log('The Backend Server will now auto-restart and the /clientApi/locales will work flawlessly!');
}

run().catch(console.error);
