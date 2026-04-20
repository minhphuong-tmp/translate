
import fs from 'fs';
import readline from 'readline';
import { Readable } from 'stream';

// Mock mapResourceNode since it's a presenter logic
function mockMapResourceNode(node, imageUrl, locale) {
  const transMap = {};
  (node.translations || []).forEach(t => {
    transMap[t.key] = t.value;
  });

  const nodes = (node.translatableContent || []).map(c => ({
    key: c.key,
    original: c.value,
    translation: transMap[c.key] || ''
  }));

  return {
    resourceId: node.id,
    title: node.title || 'Untitled',
    nodes: nodes
  };
}

// Mock saveLocales to verify the output
async function mockSaveLocales(shopId, resourceType, mappedBatch, locale) {
  console.log(`[TEST] saveLocales called for ${resourceType} (${locale}) with ${mappedBatch.length} items.`);
  mappedBatch.forEach(item => {
    const total = item.nodes.length;
    const translated = item.nodes.filter(n => !!n.translation).length;
    console.log(` - Item: ${item.title} | ID: ${item.resourceId}`);
    console.log(`   Nodes: ${total} | Translated: ${translated}`);
    if (total === 0) {
      console.error(` ERROR: Item ${item.title} has 0 nodes! This causes 0/0 sync.`);
    }
  });
}

/**
 * Simplified version of saveBulkResultToFirestore for testing the logic
 */
async function testParser(jsonlContent) {
  console.log("--- STARTING PARSER TEST ---");
  const parentMap = new Map();
  const readable = Readable.from([jsonlContent]);
  
  const lineReader = readline.createInterface({
    input: readable,
    crlfDelay: Infinity
  });

  for await (const line of lineReader) {
    if (!line.trim()) continue;
    const node = JSON.parse(line);

    if (node.__parentId) {
      const parent = parentMap.get(node.__parentId);
      if (parent) {
        if (node.digest !== undefined) {
          parent.translatableContent.push(node);
        } else {
          parent.translations.push(node);
        }
      }
    } else {
      node.translatableContent = node.translatableContent || [];
      node.translations = node.translations || [];
      parentMap.set(node.id, node);
    }
  }

  // Map and "Save"
  const parentArr = Array.from(parentMap.values());
  const mappedBatch = parentArr.map(node => mockMapResourceNode(node, null, 'vi'));
  await mockSaveLocales('test-shop', 'PRODUCT', mappedBatch, 'vi');
  console.log("--- PARSER TEST COMPLETE ---");
}

// SAMPLE DATA: Simulated Shopify JSONL output
// Line 1: Parent Product
// Line 2: Child TranslatableContent (Title)
// Line 3: Child TranslatableContent (Description)
// Line 4: Child Translation (Title)
const mockJsonl = `
{"id":"gid://shopify/Product/1","title":"Áo Thun Men"}
{"__parentId":"gid://shopify/Product/1","key":"title","value":"Áo Thun Men","digest":"d1"}
{"__parentId":"gid://shopify/Product/1","key":"body_html","value":"<p>Áo thun cao cấp</p>","digest":"d2"}
{"__parentId":"gid://shopify/Product/1","key":"title","value":"Men T-Shirt","locale":"vi"}
`.trim();

testParser(mockJsonl).catch(console.error);
