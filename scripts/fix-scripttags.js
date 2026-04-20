/**
 * scripts/fix-scripttags.js
 * CLI tool to clean up old tunnel ScriptTags and sync with the current tunnel.
 */
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const admin = require('firebase-admin');
const Shopify = require('shopify-api-node');

// 1. Load Environment
const functionsEnvPath = path.resolve(__dirname, '../packages/functions/.env');
if (fs.existsSync(functionsEnvPath)) {
  dotenv.config({ path: functionsEnvPath });
} else {
  console.error('❌ Could not find packages/functions/.env');
  process.exit(1);
}

const currentUrl = process.env.APP_BASE_URL;
const shopDomain = 'avada-4945.myshopify.com'; // Defaulting to the domain seen in logs

if (!currentUrl) {
  console.error('❌ APP_BASE_URL is not defined in packages/functions/.env');
  process.exit(1);
}

const fullCurrentUrl = `https://${currentUrl}/scripttag/avada-storefront.min.js`;

// 2. Initialize Firebase Admin
const serviceAccountPath = path.resolve(__dirname, '../serviceAccount.development.json');
if (!fs.existsSync(serviceAccountPath)) {
  console.error('❌ Could not find serviceAccount.development.json');
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(require(serviceAccountPath))
});

const db = admin.firestore();

async function run() {
  console.log(`\n🚀 Starting ScriptTag fix for: ${shopDomain}`);
  console.log(`📍 Current Tunnel URL: ${currentUrl}`);

  try {
    // 3. Get Shop Access Token by Querying
    console.log(`🔍 Searching Firestore for shopifyDomain: ${shopDomain}...`);
    const shopQuery = await db.collection('shops')
      .where('shopifyDomain', '==', shopDomain)
      .limit(1)
      .get();

    if (shopQuery.empty) {
      console.error(`❌ Shop ${shopDomain} not found in Firestore.`);
      process.exit(1);
    }

    const shopDoc = shopQuery.docs[0];
    const shopData = { id: shopDoc.id, ...shopDoc.data() };
    
    // Use the project's own logic to prepare shop data (handles decryption)
    console.log('🔐 Preparing shop data and decrypting token...');
    const { prepareShopData } = require('@avada/core');
    const shopifyConfig = require('../packages/functions/src/config/shopify').default;
    
    const shopParsedData = prepareShopData(shopData.id, shopData, shopifyConfig.accessTokenKey);
    const { accessToken } = shopParsedData;

    if (!accessToken) {
      console.error('❌ Failed to get access token using prepareShopData.');
      console.log('Shop Data Keys:', Object.keys(shopData));
      process.exit(1);
    }

    // 4. Initialize Shopify
    const shopify = new Shopify({
      shopName: shopDomain,
      accessToken: accessToken,
      apiVersion: '2024-04'
    });

    // 5. List and Clean ScriptTags
    console.log('🔍 Fetching existing ScriptTags...');
    const scriptTags = await shopify.scriptTag.list();
    
    let exists = false;

    for (const tag of scriptTags) {
      if (tag.src.includes('trycloudflare.com')) {
        if (tag.src === fullCurrentUrl) {
          console.log(`✅ ScriptTag already matches current URL: ${tag.src}`);
          exists = true;
        } else {
          console.log(`🗑️ Deleting old tunnel ScriptTag: ${tag.src}`);
          await shopify.scriptTag.delete(tag.id);
        }
      }
    }

    // 6. Create new if not exists
    if (!exists) {
      console.log(`➕ Creating new ScriptTag: ${fullCurrentUrl}`);
      await shopify.scriptTag.create({
        event: 'onload',
        src: fullCurrentUrl
      });
      console.log('🎉 Successfully created ScriptTag!');
    } else {
      console.log('✨ No changes needed.');
    }

    console.log('\n✅ ALL DONE! Please hard refresh your browser (Cmd+Shift+R).');
  } catch (err) {
    console.error('❌ Error fixing ScriptTags:', err.message);
    if (err.response && err.response.body) {
      console.error('Details:', JSON.stringify(err.response.body, null, 2));
    }
  } finally {
    process.exit(0);
  }
}

run();
