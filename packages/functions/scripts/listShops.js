import { Firestore } from '@google-cloud/firestore';
const firestore = new Firestore();
async function run() {
  const snapshot = await firestore.collection('shops').limit(5).get();
  snapshot.forEach(doc => {
    console.log('DOC ID:', doc.id);
    console.log('FIELDS:', Object.keys(doc.data()));
    console.log('DATA:', doc.data());
  });
}
run().catch(console.error);
