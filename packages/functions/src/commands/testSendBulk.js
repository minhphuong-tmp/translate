const admin = require('firebase-admin');
const serviceAccount = require('../../serviceAccount.development.json');
if (!admin.apps.length) {
  admin.initializeApp({credential: admin.credential.cert(serviceAccount)});
}

const { logger } = require('firebase-functions/v2');
const db = admin.firestore();

// Nhúng trực tiếp thư viện Shopify để test độc lập phần Giao tiếp API
const Shopify = require('shopify-api-node');
const { formatDateFields } = require('@avada/firestore-utils');
const { prepareShopData } = require('@avada/core');

(async () => {
  try {
    const shopId = 'DGmlZG6trNcllnVSkOQ6';
    const doc = await db.collection('shops').doc(shopId).get();
    
    if (!doc.exists) {
      console.log('Shop không tồn tại trong DB!');
      process.exit(1);
    }
    
    const shopData = prepareShopData(doc.id, formatDateFields(doc.data()), 'avada-apps-access-token');

    console.log(`\n⏳ Đang kết nối Shopify API cho shop: ${shopData.shopifyDomain}...`);
    
    const shopify = new Shopify({
      accessToken: shopData.accessToken,
      shopName: shopData.shopifyDomain,
      apiVersion: '2026-01',
      autoLimit: true
    });

    console.log(`🚀 Đang bắn lệnh bulkOperationRunQuery (Lấy Product) lên máy chủ Shopify...`);
    
    // Câu lệnh y chang file bulkTranslations.graphql của bạn
    const rawQuery = `
      mutation {
        bulkOperationRunQuery(
          query: """
            {
              translatableResources(first: 2, resourceType: PRODUCT) {
                edges {
                  node {
                    resourceId
                    translatableContent { key digest locale string }
                  }
                }
              }
            }
          """
        ) {
          bulkOperation {
            id
            status
            errorCode
            createdAt
          }
          userErrors { field message }
        }
      }
    `;

    const result = await shopify.graphql(rawQuery);
    
    console.log(`\n✅ KẾT QUẢ TỪ SHOPIFY TRẢ VỀ RẤT NHANH CÙNG MỘT TICKET ID:`);
    console.log(JSON.stringify(result, null, 2));

    if (result.bulkOperationRunQuery && result.bulkOperationRunQuery.bulkOperation) {
      const op = result.bulkOperationRunQuery.bulkOperation;
      if (op.status === 'CREATED') {
        console.log(`\n🎯 KẾT LUẬN: Đã đưa thành công query vào hàng đợi của Shopify. ID là: ${op.id}`);
        console.log(`Shopify đang chạy ẩn cái này. Chừng nào xong, nó sẽ gọi Webhook của bạn ở URL /webhooks/shopify!`);
      }
    }

  } catch (e) {
    console.error("\n❌ LỖI RỒI ĐẠI CA:", e.response ? e.response.body : e.message);
  }
  process.exit(0);
})();
