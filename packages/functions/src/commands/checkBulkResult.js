const admin = require('firebase-admin');
const serviceAccount = require('../../serviceAccount.development.json');
if (!admin.apps.length) admin.initializeApp({credential: admin.credential.cert(serviceAccount)});

const Shopify = require('shopify-api-node');
const { formatDateFields } = require('@avada/firestore-utils');
const { prepareShopData } = require('@avada/core');
const fs = require('fs');
const fetch = require('node-fetch');

(async () => {
  try {
    const shopId = 'DGmlZG6trNcllnVSkOQ6';
    const db = admin.firestore();
    const doc = await db.collection('shops').doc(shopId).get();
    const shopData = prepareShopData(doc.id, formatDateFields(doc.data()), 'avada-apps-access-token');

    const shopify = new Shopify({
      accessToken: shopData.accessToken,
      shopName: shopData.shopifyDomain,
      apiVersion: '2026-01'
    });

    const query = `
      query {
        currentBulkOperation {
          id
          status
          errorCode
          url
        }
      }
    `;

    console.log("🔍 Đang kiểm tra trạng thái Bulk Operation...");
    const result = await shopify.graphql(query);
    const op = result.currentBulkOperation;

    console.log(JSON.stringify(op, null, 2));

    if (op && op.status === 'COMPLETED' && op.url) {
      console.log("✅ Đã có URL! Đang tải file JSONL về...");
      const response = await fetch(op.url);
      const text = await response.text();
      fs.writeFileSync('result.jsonl', text);
      console.log("💾 Đã lưu file vào: result.jsonl");
      console.log("\n--- Preview 5 dòng đầu ---");
      console.log(text.split('\\n').slice(0, 5).join('\\n'));
    } else {
      console.log("⏳ Vẫn đang chờ hoặc không có bulk nào đang chạy.");
    }

  } catch (e) {
    console.error("❌ Lỗi:", e.message);
  }
  process.exit(0);
})();
