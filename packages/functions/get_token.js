const admin = require('firebase-admin');
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8180';
admin.initializeApp({ projectId: 'ai-translate-b6af4' });
const db = admin.firestore();

async function run() {
  try {
    const shop = await db.collection('shops').doc('avada-4945.myshopify.com').get();
    if (shop.exists) {
      console.log('Shop Token:', shop.data().accessToken);
    } else {
      console.log('Shop not found in emulator DB');
    }
  } catch (e) {
    console.error(e);
  }
}
run();
