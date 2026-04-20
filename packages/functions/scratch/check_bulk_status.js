import admin from 'firebase-admin';

async function checkBulkStatus() {
  if (!admin.apps.length) {
    admin.initializeApp({
      projectId: 'ai-translate-b6af4'
    });
  }

  const db = admin.firestore();
  
  // Check bulkSyncContexts
  console.log('--- Bulk Sync Contexts ---');
  const syncSnap = await db.collection('bulkSyncContexts').get();
  if (syncSnap.empty) {
    console.log('No active bulk sync contexts found.');
  } else {
    syncSnap.forEach(doc => {
      console.log(`ID: ${doc.id}, Data:`, doc.data());
    });
  }

  // Check localeSyncStatuses
  console.log('\n--- Locale Sync Statuses ---');
  const statusSnap = await db.collection('localeSyncStatuses').get();
  if (statusSnap.empty) {
    console.log('No locale sync statuses found.');
  } else {
    statusSnap.forEach(doc => {
      console.log(`ID: ${doc.id}, Data:`, doc.data());
    });
  }

  // Check recent localeJobs
  console.log('\n--- Locale Jobs ---');
  const jobSnap = await db.collection('localeJobs').get();
  if (jobSnap.empty) {
    console.log('No active locale jobs found.');
  } else {
    jobSnap.forEach(doc => {
      console.log(`ID: ${doc.id}, Data:`, doc.data());
    });
  }
}

checkBulkStatus().catch(console.error);
