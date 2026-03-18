import { initShopify } from '@functions/services/shopifyService';
import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';
import { getCurrentShopData } from '@functions/helpers/auth';
import { getTranslationsForLocale, upsertTranslation } from '@functions/repositories/translationRepository';

/**
 * Fetch store overview stats from Shopify GraphQL.
 * Route: GET /api/home-overview
 *
 * @param {object} ctx - Koa context
 * @returns {Promise<void>}
 */
export async function getHomeOverview(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = await initShopify(shopData);
    const query = loadGraphQL('/homeOverview.graphql');

    console.log('[HomeOverview] Shop:', shopData?.id, '| Query loaded:', !!query);
    const result = await shopify.graphql(query, {});
    console.log('[HomeOverview] Success');

    ctx.body = { success: true, data: result };
  } catch (e) {
    // Log the full error object for debugging
    console.error('[HomeOverview] Error name:', e.name);
    console.error('[HomeOverview] Error message:', e.message);
    console.error('[HomeOverview] Error stack:', e.stack);

    // e.response from `got` RequestError is a live Response object with circular refs.
    // Safely extract only primitive-safe fields. e.response.body may be a Buffer/Stream, convert to string.
    let safeResponse = null;
    if (e.response) {
      let safeBody = null;
      try {
        const rawBody = e.response.body;
        if (typeof rawBody === 'string') {
          safeBody = rawBody;
        } else if (rawBody && typeof rawBody === 'object' && !Buffer.isBuffer(rawBody)) {
          // Already a parsed object — re-stringify to strip circular parts
          safeBody = JSON.parse(JSON.stringify(rawBody));
        } else if (Buffer.isBuffer(rawBody)) {
          safeBody = rawBody.toString('utf8');
        }
      } catch (_) {
        safeBody = '[unserializable body]';
      }
      safeResponse = {
        statusCode: e.response.statusCode,
        statusMessage: e.response.statusMessage,
        body: safeBody
      };
    } else {
      safeResponse = e.errors || null;
    }

    try {
      console.error('[HomeOverview] Error response:', JSON.stringify(safeResponse));
    } catch (_) {
      console.error('[HomeOverview] Error response: [circular — could not serialize]');
    }

    ctx.body = {
      success: false,
      error: e.message || 'Unknown error',
      errorName: e.name,
      errorDetails: safeResponse,
      data: null
    };
  }
}

/**
 * Debug: Fetch raw translation data from Shopify to inspect data structure.
 * Route: GET /api/translation-debug
 *
 * @param {object} ctx - Koa context
 */
export async function getTranslationDebug(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);

    const localesQuery = loadGraphQL('/shopLocales.graphql');
    const resourcesQuery = loadGraphQL('/translatableResources.graphql');

    // Step 1: get locales
    const localesResult = await shopify.graphql(localesQuery, {});
    const shopLocales = localesResult?.shopLocales || [];
    const nonPrimaryLocale = shopLocales.find(l => !l.primary)?.locale || 'zh-CN';

    // Step 2: fetch PRODUCT + COLLECTION in parallel for first non-primary locale
    const [products, collections] = await Promise.all([
      shopify.graphql(resourcesQuery, { resourceType: 'PRODUCT', locale: nonPrimaryLocale }),
      shopify.graphql(resourcesQuery, { resourceType: 'COLLECTION', locale: nonPrimaryLocale })
    ]);

    // MUTATION TEST ON PRODUCT 
    let productMutationResult = null;
    let productVerifyResult = null;
    if (products?.translatableResources?.edges?.length > 0) {
      const firstProduct = products.translatableResources.edges[0].node;
      const titleContent = firstProduct.translatableContent.find(c => c.key === 'title');
      if (titleContent) {
        const mRegister = `
          mutation translationsRegister($resourceId: ID!, $translations: [TranslationInput!]!) {
            translationsRegister(resourceId: $resourceId, translations: $translations) {
              userErrors { field message }
            }
          }
        `;
        productMutationResult = await shopify.graphql(mRegister, {
          resourceId: firstProduct.resourceId,
          translations: [{
            key: 'title',
            value: titleContent.value + ' (Test API)',
            translatableContentDigest: titleContent.digest,
            locale: nonPrimaryLocale
          }]
        });

        // Verify
        const verifyQuery = `query($id: ID!, $locale: String!) { translatableResource(resourceId: $id) { resourceId translations(locale: $locale) { key value outdated } } }`;
        const verifyObj = await shopify.graphql(verifyQuery, { id: firstProduct.resourceId, locale: nonPrimaryLocale });
        productVerifyResult = verifyObj?.translatableResource?.translations?.find(t => t.key === 'title');

        console.log('[DEBUG MUTATION] PRODUCT:', {
          mutation: productMutationResult,
          verification: productVerifyResult
        });
      }
    }

    ctx.body = {
      success: true,
      data: {
        shopLocales,
        targetLocale: nonPrimaryLocale,
        products,
        collections,
        productMutationResult,
        productVerifyResult
      }
    };
  } catch (e) {
    let safeBody = null;
    try {
      const rawBody = e.response?.body;
      safeBody = typeof rawBody === 'string' ? rawBody : JSON.parse(JSON.stringify(rawBody ?? null));
    } catch (_) {
      safeBody = '[unserializable]';
    }
    ctx.body = {
      success: false,
      error: e.message || 'Unknown error',
      errorDetails: e.response ? { statusCode: e.response.statusCode, body: safeBody } : null
    };
  }
}

// ─── helpers ─────────────────────────────────────────────────────────────────

/**
 * Fetch ALL pages of a translatableResources query via cursor pagination.
 * Returns flat array of node objects.
 */
async function fetchAllTranslatableResources(shopify, query, variables) {
  let allEdges = [];
  let after = null;

  do {
    // Không truyền `after` nếu null — tránh GraphQL strict validation lỗi
    const vars = after ? { ...variables, after } : { ...variables };
    const result = await shopify.graphql(query, vars);
    const conn = result?.translatableResources;
    if (!conn) break;
    allEdges = allEdges.concat(conn.edges || []);
    if (conn.pageInfo?.hasNextPage) {
      after = conn.pageInfo.endCursor;
    } else {
      break;
    }
  } while (true);

  return allEdges.map(e => e.node);
}

/**
 * Các key prefix là Shopify system strings (không phải merchant theme locale).
 * Loại này được bỏ qua khi tính Store subcategories.
 */
function isSystemKey(key) {
  const k = (key || '').toLowerCase();
  return k.startsWith('shopify.') || k.startsWith('customer_accounts.');
}

/**
 * Tính stats cho một list resource nodes.
 * Đối với theme: loại bỏ system keys.
 */
function calcStats(nodes, skipSystemKeys = false) {
  let total = 0;
  let translated = 0;
  let outdated = 0;

  for (const node of nodes) {
    const contents = node.translatableContent || [];
    for (const c of contents) {
      if (skipSystemKeys && isSystemKey(c.key)) continue;
      total++;
    }
    const translations = node.translations || [];
    for (const t of translations) {
      if (skipSystemKeys && isSystemKey(t.key)) continue;
      if (t.value) translated++;
      if (t.outdated) outdated++;
    }
  }

  return { total, translated, outdated };
}

/**
 * Phân loại theme translation key vào 5 subcategory của Store section.
 * Theme locale file keys (ONLINE_STORE_THEME_LOCALE_CONTENT) dùng classic format:
 *   cart.*, checkout.* → Cart & checkout
 *   customer.*, account.*, addresses.*, login.*, ... → Customer center
 *   sections.*, section.*, snippets.*, layout.*, templates.* → Theme Content
 *   metafield.* → Custom data
 *   general.*, accessibility.*, blogs.*, gift_cards.*, ... → Website
 */
function categorizeThemeKey(key) {
  const k = (key || '').toLowerCase();

  // Cart & checkout (including gift cards and recipient which are checkout-related)
  if (
    k.startsWith('cart') ||
    k.startsWith('checkout') ||
    k.startsWith('gift_card') ||
    k.startsWith('recipient')
  ) return { cat: 'cart', label: getPageContext(key) || 'Checkout & Cart' };

  // Customer center
  if (
    k.startsWith('customer') ||
    k.startsWith('account') ||
    k.startsWith('addresses') ||
    k.startsWith('login') ||
    k.startsWith('register') ||
    k.startsWith('password') ||
    k.startsWith('recover') ||
    k.startsWith('orders') ||
    k.startsWith('templates.customers')
  ) return { cat: 'customer', label: getPageContext(key) || 'Customer accounts' };

  // Custom data (metafields)
  if (k.startsWith('metafield') || k.startsWith('custom_') || k.startsWith('custom data')) return { cat: 'custom', label: 'Custom data' };

  // Theme Content (liquid sections/snippets/templates)
  if (
    k.startsWith('sections.') ||
    k.startsWith('section.') ||
    k.startsWith('snippets.') ||
    k.startsWith('layout.') ||
    k.startsWith('assets.') ||
    k.startsWith('templates.')
  ) return { cat: 'theme_content', label: getPageContext(key) || 'Global theme' };

  // Skip products.* — products already have their own top-level section
  if (k.startsWith('products.') || k.startsWith('product.')) return null;

  // Website — general, accessibility, blogs, localization, newsletter, onboarding, etc.
  return { cat: 'website', label: getPageContext(key) || 'Theme settings' };
}

/**
 * Parses a key string and attempts to deduce which Shopify Page it belongs to.
 * This is used to present a friendly "Context" group to the user (e.g., "Home page", "Products default").
 */
function getPageContext(key) {
  const k = (key || '').toLowerCase();

  // Explicit page match based on standard Shopify theme structure & locale keys
  if (k.includes('index') || k.includes('home')) return 'Home page';
  if (k.includes('product')) return 'Product page';
  if (k.includes('collection')) return 'Collection page';
  if (k.includes('cart') || k.includes('checkout') || k.includes('delivery') || k.includes('payment') || k.includes('shipping')) return 'Cart & Checkout';
  if (k.includes('blog') || k.includes('article') || k.includes('page')) return 'Blogs & Pages';
  if (k.includes('password') || k.includes('search') || k.includes('404') || k.includes('gift_card')) return 'General / Other';

  // Specific sections that appear on all pages -> Global theme
  if (k.includes('header') || k.includes('announcement') || k.includes('menu') || k.includes('nav')) return 'Header & Navigation';
  if (k.includes('footer')) return 'Footer';

  // Fallback broad categorization from Theme Locale prefixes
  if (k.startsWith('customer') || k.includes('customer') || k.includes('account') || k.includes('login') || k.includes('register') || k.includes('address') || k.includes('order')) return 'Customer accounts';

  // Anything else like general.*, accessibility.*, layout.*
  // Returns null to let the caller use its fallback label
  return null;
}

/**
 * Tính stats subcategories của ONLINE_STORE_THEME nodes.
 * Returns array: [{id, label, total, translated}, ...]
 */
function calcThemeSubcategories(nodes) {
  const buckets = {
    website: { id: 'website', label: 'Website', total: 0, translated: 0 },
    cart: { id: 'cart', label: 'Cart & checkout', total: 0, translated: 0 },
    theme_content: { id: 'theme_content', label: 'Theme Content', total: 0, translated: 0 },
    custom: { id: 'custom', label: 'Custom data', total: 0, translated: 0 },
    customer: { id: 'customer', label: 'Customer center', total: 0, translated: 0 },
  };

  for (const node of nodes) {
    const contents = node.translatableContent || [];
    const translations = node.translations || [];
    const translationMap = {};
    for (const t of translations) {
      if (t.value) translationMap[t.key] = true;
    }
    for (const c of contents) {
      // Skip Shopify system strings — không phải merchant theme locale content
      if (isSystemKey(c.key)) continue;
      const cat = categorizeThemeKey(c.key);
      buckets[cat].total++;
      if (translationMap[c.key]) buckets[cat].translated++;
    }
  }

  return Object.values(buckets);
}


// ─── controller ──────────────────────────────────────────────────────────────

/**
 * Fetch full translation overview: locales, asset counts per category per locale.
 * Route: GET /api/translation-overview
 *
 * Store section subcategories are determined by resource TYPE (not key prefix):
 *   Website       → PAGE, BLOG, ARTICLE, MENU, LINK, SHOP, SHOP_POLICY
 *   Cart&checkout → DELIVERY_METHOD_DEFINITION, PAYMENT_GATEWAY, PACKING_SLIP_TEMPLATE
 *   Theme Content → ONLINE_STORE_THEME_LOCALE_CONTENT, ONLINE_STORE_THEME_JSON_TEMPLATE,
 *                   ONLINE_STORE_THEME_SECTION_GROUP, FILTER
 *   Custom data   → METAFIELD, METAOBJECT, SELLING_PLAN, SELLING_PLAN_GROUP
 *   Customer ctr  → EMAIL_TEMPLATE
 *
 * @param {object} ctx - Koa context
 */
export async function getTranslationOverview(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    console.log(`[TranslationOverview] shopData.id="${shopData?.id}"`);

    const localesQuery = loadGraphQL('/shopLocales.graphql');
    const countQuery = loadGraphQL('/translatableResourcesCount.graphql');
    const imagesQuery = loadGraphQL('/productImages.graphql');

    // Step 1: get all locales
    const localesResult = await shopify.graphql(localesQuery, {});
    const shopLocales = localesResult?.shopLocales || [];
    const primaryLocale = shopLocales.find(l => l.primary)?.locale || 'en';
    const targetLocales = shopLocales.filter(l => !l.primary);

    console.log('[TranslationOverview] targetLocales:', targetLocales.length);

    if (targetLocales.length === 0) {
      ctx.body = {
        success: true,
        data: { shopLocales, categories: [], languages: [], _debug: 'No target locales found' }
      };
      return;
    }

    // ── Resource type → Store subcategory mapping ──────────────────────────
    // Each resource type is assigned to exactly one Store subcategory.
    // PRODUCT and COLLECTION are top-level sections (not inside Store).
    const RESOURCE_TYPE_MAP = {
      // Top-level sections
      PRODUCT: { section: 'product', label: 'Products', color: '#008060', bgColor: '#E3F7F2' },
      COLLECTION: { section: 'collection', label: 'Collections', color: '#916A00', bgColor: '#FFF6D5' },

      PAGE: { section: 'store', subcategory: 'website', label: 'Blogs & Pages' },
      BLOG: { section: 'store', subcategory: 'website', label: 'Blogs & Pages' },
      ARTICLE: { section: 'store', subcategory: 'website', label: 'Blogs & Pages' },
      MENU: { section: 'store', subcategory: 'website', label: 'Header & Navigation' },
      LINK: { section: 'store', subcategory: 'website', label: 'Header & Navigation' },
      SHOP: { section: 'store', subcategory: 'website', label: 'Shop & Policies' },
      SHOP_POLICY: { section: 'store', subcategory: 'website', label: 'Shop & Policies' },
      // Selling plans are customer-facing subscription options shown on product pages → Website
      SELLING_PLAN: { section: 'store', subcategory: 'website', label: 'Product page' },
      SELLING_PLAN_GROUP: { section: 'store', subcategory: 'website', label: 'Product page' },

      // Store → Cart & checkout
      DELIVERY_METHOD_DEFINITION: { section: 'store', subcategory: 'cart', label: 'Cart & Checkout' },
      PAYMENT_GATEWAY: { section: 'store', subcategory: 'cart', label: 'Cart & Checkout' },
      PACKING_SLIP_TEMPLATE: { section: 'store', subcategory: 'cart', label: 'Cart & Checkout' },

      // Store → Theme Content (skip shopify.* system strings to get only merchant content)
      ONLINE_STORE_THEME_LOCALE_CONTENT: { section: 'store', subcategory: 'theme_content', skipSystemKeys: true },
      ONLINE_STORE_THEME_JSON_TEMPLATE: { section: 'store', subcategory: 'theme_content', label: 'General / Other', skipSystemKeys: true },
      ONLINE_STORE_THEME_SECTION_GROUP: { section: 'store', subcategory: 'theme_content', label: 'General / Other', skipSystemKeys: true },
      ONLINE_STORE_THEME_SETTINGS_DATA_SECTIONS: { section: 'store', subcategory: 'theme_content', label: 'General / Other', skipSystemKeys: true },
      FILTER: { section: 'store', subcategory: 'theme_content', label: 'Collection page' },

      // Store → Custom data (merchant-defined metadata)
      METAFIELD: { section: 'store', subcategory: 'custom', label: 'General / Other' },
      METAOBJECT: { section: 'store', subcategory: 'custom', label: 'General / Other' },

      // Store → Customer center
      EMAIL_TEMPLATE: { section: 'store', subcategory: 'customer', label: 'Customer accounts' },
    };

    const ALL_TYPES = Object.keys(RESOURCE_TYPE_MAP);

    // Cache product images
    let productImageMap = {};

    // ── Fetch all locales × all types in PARALLEL ─────────────────────────
    const overviewByLocale = {};
    await Promise.all(targetLocales.map(async (locale) => {
      // ── Load Firestore map BEFORE fetching Shopify data ───────────────────
      // Map of user-saved translations for this locale. Empty = no saves yet.
      const firestoreMap = await getTranslationsForLocale(shopData?.id, locale.locale);

      /**
       * Resolve translation value for a single key.
       * Priority: Firestore (persistent) → Shopify API value (fallback + queue sync)
       */
      function getNodeTranslation(resourceId, key, shopifyValue, shopifyUpdatedAt, originalValue = '', digest = '') {
        const safeRes = String(resourceId).replace(/\//g, '_');
        // Encode dots — must match buildKey() in translationRepository.js
        const safeKey = String(key).replace(/\//g, '_').replace(/\./g, '_DOT_');
        const docId = `${shopData?.id}__${locale.locale}__${safeRes}__${safeKey}`;
        const entry = firestoreMap.get(docId);
        if (entry !== undefined) {
          return {translation: entry.value, translatedAt: entry.updatedAt};
        }
        // Not in Firestore yet — use Shopify API value as fallback
        return {translation: shopifyValue || '', translatedAt: shopifyUpdatedAt || ''};
      }

      // Accumulators
      const productNodes = [];
      const collectionNodes = [];
      const storeBuckets = {
        website: { id: 'website', label: 'Website', total: 0, translated: 0, nodes: [] },
        cart: { id: 'cart', label: 'Cart & checkout', total: 0, translated: 0, nodes: [] },
        theme_content: { id: 'theme_content', label: 'Theme Content', total: 0, translated: 0, nodes: [] },
        custom: { id: 'custom', label: 'Custom data', total: 0, translated: 0, nodes: [] },
        customer: { id: 'customer', label: 'Customer center', total: 0, translated: 0, nodes: [] },
      };

      await Promise.all(ALL_TYPES.map(async (rtKey) => {
        const rtMeta = RESOURCE_TYPE_MAP[rtKey];
        try {
          const nodes = await fetchAllTranslatableResources(shopify, countQuery, {
            resourceType: rtKey,
            locale: locale.locale
          });

          const { total, translated } = calcStats(nodes, rtMeta.skipSystemKeys || false);
          if (locale.locale === targetLocales[0]?.locale) {
            console.log(`[TypeCount] ${rtKey}: nodes=${nodes.length} keys=${total} translated=${translated} subcategory=${rtMeta.subcategory || rtMeta.section}`);
          }

          if (rtMeta.section === 'product') {
            if (rtKey === 'PRODUCT') {
              if (nodes.length > 0 && Object.keys(productImageMap).length === 0) {
                try {
                  const gids = nodes.map(n => n.resourceId);
                  const imgResult = await shopify.graphql(imagesQuery, { ids: gids });
                  for (const node of (imgResult?.nodes || [])) {
                    if (node?.id && node?.featuredImage?.url) {
                      productImageMap[node.id] = node.featuredImage.url;
                    }
                  }
                } catch (_) { }
              }
              productNodes.push(...nodes.map(n => {
                const titleContent = n.translatableContent?.find(c => c.key === 'title');
                const titleTranslation = n.translations?.find(t => t.key === 'title');

                const pNodes = (n.translatableContent || []).map(c => {
                  const t = n.translations?.find(trans => trans.key === c.key);
                  const {translation, translatedAt} = getNodeTranslation(n.resourceId, c.key, t?.value, t?.updatedAt, c.value, c.digest);
                  return {
                    id: `${n.resourceId}#${c.key}`,
                    resourceId: n.resourceId,
                    key: c.key,
                    context: 'Product content',
                    original: c.value,
                    digest: c.digest,
                    translation,
                    translatedAt,
                    fetchedAt: ''
                  };
                });

                return {
                  resourceId: n.resourceId,
                  title: titleContent?.value || '',
                  titleKey: titleContent?.key || 'title',
                  titleDigest: titleContent?.digest || '',
                  translatedTitle: titleTranslation?.value || '',
                  imageUrl: productImageMap[n.resourceId] || null,
                  nodes: pNodes
                };
              }));
            }
            if (rtKey === 'COLLECTION') {
              collectionNodes.push(...nodes.map(n => {
                const titleContent = n.translatableContent?.find(c => c.key === 'title');
                const titleTranslation = n.translations?.find(t => t.key === 'title');

                const cNodes = (n.translatableContent || []).map(c => {
                  const t = n.translations?.find(trans => trans.key === c.key);
                  const {translation, translatedAt} = getNodeTranslation(n.resourceId, c.key, t?.value, t?.updatedAt, c.value, c.digest);
                  return {
                    id: `${n.resourceId}#${c.key}`,
                    resourceId: n.resourceId,
                    key: c.key,
                    context: 'Collection content',
                    original: c.value,
                    digest: c.digest,
                    translation,
                    translatedAt,
                    fetchedAt: ''
                  };
                });

                return {
                  resourceId: n.resourceId,
                  title: titleContent?.value || '',
                  titleKey: titleContent?.key || 'title',
                  titleDigest: titleContent?.digest || '',
                  translatedTitle: titleTranslation?.value || '',
                  imageUrl: null,
                  nodes: cNodes
                };
              }));
            }
          } else if (rtMeta.section === 'store') {
            if (rtKey === 'ONLINE_STORE_THEME_LOCALE_CONTENT') {
              for (const node of nodes) {
                const shopifyTransMap = {};
                for (const t of (node.translations || [])) {
                  if (t.value) shopifyTransMap[t.key] = {value: t.value, updatedAt: t.updatedAt || ''};
                }
                for (const c of (node.translatableContent || [])) {
                  if (isSystemKey(c.key)) continue;
                  const catTheme = categorizeThemeKey(c.key);
                  if (!catTheme) continue;
                  const {cat, label: labelContext} = catTheme;
                  const shopifyT = shopifyTransMap[c.key];
                  const {translation, translatedAt} = getNodeTranslation(node.resourceId, c.key, shopifyT?.value, shopifyT?.updatedAt, c.value, c.digest);

                  storeBuckets[cat].total++;
                  if (translation) storeBuckets[cat].translated++;
                  storeBuckets[cat].nodes.push({
                    id: `${node.resourceId}#${c.key}`,
                    resourceId: node.resourceId,
                    key: c.key,
                    context: labelContext,
                    original: c.value,
                    digest: c.digest,
                    translation,
                    translatedAt,
                    fetchedAt: ''
                  });
                }
              }
            } else {
              storeBuckets[rtMeta.subcategory].total += total;
              storeBuckets[rtMeta.subcategory].translated += translated;
              for (const node of nodes) {
                const shopifyTransMap = {};
                for (const t of (node.translations || [])) {
                  if (t.value) shopifyTransMap[t.key] = {value: t.value, updatedAt: t.updatedAt || ''};
                }
                for (const c of (node.translatableContent || [])) {
                  if (rtMeta.skipSystemKeys && isSystemKey(c.key)) continue;
                  const shopifyT = shopifyTransMap[c.key];
                  const {translation, translatedAt} = getNodeTranslation(node.resourceId, c.key, shopifyT?.value, shopifyT?.updatedAt, c.value, c.digest);
                  let contextLabel = rtMeta.label || rtKey;
                  contextLabel = getPageContext(c.key) || contextLabel;
                  storeBuckets[rtMeta.subcategory].nodes.push({
                    id: `${node.resourceId}#${c.key}`,
                    resourceId: node.resourceId,
                    key: c.key,
                    context: contextLabel,
                    original: c.value,
                    digest: c.digest,
                    translation,
                    translatedAt,
                    fetchedAt: ''
                  });
                }
              }
            }
          }
        } catch (e) {
          console.warn(`[TranslationOverview] Skip ${rtKey}:`, e.message?.split('\n')[0]);
        }
      }));

      // Build stats
      const storeSubcategories = Object.values(storeBuckets);
      const storeTotal = storeSubcategories.reduce((s, b) => s + b.total, 0);
      const storeTranslated = storeSubcategories.reduce((s, b) => s + b.translated, 0);
      const productTotal = productNodes.reduce((s, _) => s + 1, 0);

      overviewByLocale[locale.locale] = {
        store: { type: 'STORE', label: 'Store', total: storeTotal, translated: storeTranslated, subcategories: storeSubcategories },
        products: { type: 'PRODUCT', label: 'Products', color: '#008060', bgColor: '#E3F7F2', nodes: productNodes },
        collections: { type: 'COLLECTION', label: 'Collections', color: '#916A00', bgColor: '#FFF6D5', nodes: collectionNodes }
      };

    }));



    // Step 3: build response
    const languages = targetLocales.map(locale => {
      const data = overviewByLocale[locale.locale] || {};
      
      const storeTotal = data.store?.total || 0;
      const storeTranslated = data.store?.translated || 0;
      
      let productsTotal = 0;
      let productsTranslated = 0;
      if (data.products?.nodes) {
         for (const p of data.products.nodes) {
             productsTotal += p.nodes?.length || 0;
             productsTranslated += (p.nodes || []).filter(n => !!n.translation).length;
         }
      }

      let collectionsTotal = 0;
      let collectionsTranslated = 0;
      if (data.collections?.nodes) {
         for (const c of data.collections.nodes) {
             collectionsTotal += c.nodes?.length || 0;
             collectionsTranslated += (c.nodes || []).filter(n => !!n.translation).length;
         }
      }

      const overallTotal = storeTotal + productsTotal + collectionsTotal;
      const overallTranslated = storeTranslated + productsTranslated + collectionsTranslated;
      const pct = overallTotal > 0 ? Math.round((overallTranslated / overallTotal) * 100) : 0;

      return {
        locale: locale.locale,
        name: locale.name,
        published: locale.published,
        totalAssets: overallTotal,
        totalTranslated: overallTranslated,
        percent: pct,
        store: data.store,
        products: data.products,
        collections: data.collections,
        stats: [
          { type: 'PRODUCT', total: productsTotal, translated: productsTranslated, resourceCount: data.products?.nodes?.length || 0 },
          { type: 'COLLECTION', total: collectionsTotal, translated: collectionsTranslated, resourceCount: data.collections?.nodes?.length || 0 }
        ]
      };
    });

    ctx.body = {
      success: true,
      data: {
        shopLocales,
        primaryLocale,
        targetLocale: targetLocales[0]?.locale || null,
        languages
      }
    };
  } catch (e) {
    let safeBody = null;
    try {
      const rawBody = e.response?.body;
      safeBody = typeof rawBody === 'string' ? rawBody : JSON.parse(JSON.stringify(rawBody ?? null));
    } catch (_) {
      safeBody = '[unserializable]';
    }
    console.error('[TranslationOverview] Error:', e.message);
    ctx.body = {
      success: false,
      error: e.message || 'Unknown error',
      errorDetails: e.response ? { statusCode: e.response.statusCode, body: safeBody } : null
    };
  }
}

/**
 * DEBUG: Sample ONLINE_STORE_THEME keys to see actual format.
 * Route: GET /api/theme-keys-debug
 */
export async function getThemeKeysSample(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    const countQuery = loadGraphQL('/translatableResourcesCount.graphql');
    const localesQuery = loadGraphQL('/shopLocales.graphql');
    const localesResult = await shopify.graphql(localesQuery, {});
    const shopLocales = localesResult?.shopLocales || [];
    const targetLocale = shopLocales.find(l => !l.primary)?.locale || 'zh-CN';

    // Fetch first page only (first 250 nodes)
    const result = await shopify.graphql(countQuery, {
      resourceType: 'ONLINE_STORE_THEME',
      locale: targetLocale
    });
    const nodes = (result?.translatableResources?.edges || []).map(e => e.node);
    const allKeys = [];
    for (const node of nodes) {
      for (const c of (node.translatableContent || [])) {
        allKeys.push(c.key);
      }
    }
    const prefixCounts = {};
    for (const key of allKeys) {
      const prefix = key.split('.')[0].toLowerCase();
      prefixCounts[prefix] = (prefixCounts[prefix] || 0) + 1;
    }
    ctx.body = {
      success: true,
      data: {
        locale: targetLocale,
        totalNodes: nodes.length,
        totalKeys: allKeys.length,
        sampleKeys: allKeys.slice(0, 100),
        prefixCounts: Object.entries(prefixCounts)
          .sort((a, b) => b[1] - a[1])
          .reduce((acc, [k, v]) => ({ ...acc, [k]: v }), {})
      }
    };
  } catch (e) {
    ctx.status = 500;
    ctx.body = { success: false, error: e.message };
  }
}

/**
 * Handle POST /translations to save edited strings back to Shopify
 * Expected payload: { locale: 'vi', translations: [{ resourceId, key, value, translatableContentDigest }] }
 */
export async function saveTranslations(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = await initShopify(shopData);
    const { locale, translations } = ctx.request.body;
    console.log(`[SaveTranslations] shopData.id="${shopData?.id}" locale="${locale}" count=${translations?.length}`);

    if (!locale || !translations || !Array.isArray(translations)) {
      ctx.body = { success: false, error: 'Invalid payload' };
      return;
    }

    // Group translations by resourceId since the mutation takes one resourceId per call
    const grouped = {};
    for (const t of translations) {
      if (!grouped[t.resourceId]) grouped[t.resourceId] = [];
      grouped[t.resourceId].push({
        key: t.key,
        value: t.value || '',
        translatableContentDigest: t.translatableContentDigest,
        locale: locale
      });
    }

    const mRegister = loadGraphQL('/translationsRegister.graphql');
    const results = [];
    const errors = [];

    // Make sequential requests
    for (const [resourceId, transArray] of Object.entries(grouped)) {
      console.log(`[SaveTranslations] Sending to Shopify for ${resourceId}:`, JSON.stringify(transArray, null, 2));
      try {
        const result = await shopify.graphql(mRegister, {
          resourceId,
          translations: transArray
        });
        console.log(`[SaveTranslations] Response from Shopify:`, JSON.stringify(result, null, 2));

        const userErrors = result?.translationsRegister?.userErrors || [];
        const mutationTranslations = result?.translationsRegister?.translations || [];
        console.log(`[SaveTranslations] Mutation returned translations:`, JSON.stringify(mutationTranslations, null, 2));
        
        if (userErrors.length > 0) {
          console.error(`[SaveTranslations] UserErrors for ${resourceId}:`, userErrors);
          errors.push({ resourceId, userErrors });
        } else {
          // Immediately verify if Shopify saved it
          try {
            const verifyQuery = `query($id: ID!, $locale: String!) { translatableResource(resourceId: $id) { resourceId translations(locale: $locale) { key value outdated } } }`;
            const verifyResult = await shopify.graphql(verifyQuery, { id: resourceId, locale: transArray[0].locale });

            const savedTranslations = verifyResult?.translatableResource?.translations || [];
            const mutatedKeys = transArray.map(t => t.key);
            const verifiedUpdates = savedTranslations.filter(t => mutatedKeys.includes(t.key));

            console.log(`[SaveTranslations] VERIFY FETCH (ONLY MUTATED KEYS) for ${resourceId}:`, JSON.stringify(verifiedUpdates, null, 2));
          } catch (verErr) {
            console.log('[SaveTranslations] Verify fetch failed', verErr.message);
          }

          // Write to Firestore immediately — survives F5, server restarts, and different instances.
          await Promise.all(transArray.map(t => {
            const original = translations.find(tr => tr.resourceId === resourceId && tr.key === t.key);
            return upsertTranslation(
              shopData?.id,
              t.locale,
              resourceId,
              t.key,
              t.value,
              original?.originalValue || '',
              original?.translatableContentDigest || ''
            );
          }));
          results.push({ resourceId, success: true });
        }
      } catch (err) {
        console.error(`[SaveTranslations] Exception for ${resourceId}:`, err);
        errors.push({ resourceId, error: err.message });
      }
    }

    ctx.body = {
      success: errors.length === 0,
      results,
      errors
    };
  } catch (e) {
    console.error('[SaveTranslations] Error:', e);
    ctx.body = {
      success: false,
      error: e.message
    };
  }
}
