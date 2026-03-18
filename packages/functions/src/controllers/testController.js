import {initShopify} from '@functions/services/shopifyService';
import {getCurrentShopData} from '@functions/helpers/auth';

/**
 * Test mutation for ONLINE_STORE_THEME_LOCALE_CONTENT.
 * - Tests with the locale passed as query param: ?locale=zh-CN  (default: auto-detect first non-primary)
 * - Returns full details including what Shopify returned in the mutation response
 * - Helps diagnose if the issue is locale-specific bug or a digest issue
 */
export async function testSaveTranslation(ctx) {
  try {
    const shopData = getCurrentShopData(ctx);
    const shopify = initShopify(shopData);
    
    // 1. Get all locales
    const localesResult = await shopify.graphql(`query { shopLocales { locale primary published } }`, {});
    const allLocales = localesResult?.shopLocales || [];
    const primaryLocale = allLocales.find(l => l.primary)?.locale || 'en';
    
    // Support ?locale=xx-XX query param to test specific locales
    const requestedLocale = ctx.query?.locale;
    const nonPrimaryLocales = allLocales.filter(l => !l.primary);
    const targetLocale = requestedLocale || nonPrimaryLocales[0]?.locale || 'vi';

    console.log(`[TestMutation] primaryLocale=${primaryLocale} targetLocale=${targetLocale}`);

    // 2. Get first ONLINE_STORE_THEME_LOCALE_CONTENT resource + fetch fresh digest
    const pResult = await shopify.graphql(`
      query($locale: String!) {
        translatableResources(resourceType: ONLINE_STORE_THEME_LOCALE_CONTENT, first: 1) {
          edges {
            node {
              resourceId
              translatableContent { key value digest }
              translations(locale: $locale) { key value locale outdated }
            }
          }
        }
      }
    `, {locale: targetLocale});
    
    const resource = pResult?.translatableResources?.edges[0]?.node;
    if (!resource) return ctx.body = { error: 'No OnlineStoreThemeLocaleContent found' };

    // Pick a concrete, simple key to test
    const titleContent = resource.translatableContent.find(c => c.key === 'general.cart.view') 
      || resource.translatableContent[0];
    
    const existingTranslation = resource.translations?.find(t => t.key === titleContent.key);
    const testValue = `TEST_${Date.now()}`;

    console.log(`[TestMutation] resourceId=${resource.resourceId} key=${titleContent.key}`);
    console.log(`[TestMutation] originalValue="${titleContent.value}" digest="${titleContent.digest}"`);
    console.log(`[TestMutation] existingTranslation=`, JSON.stringify(existingTranslation));
    console.log(`[TestMutation] attemptedValue="${testValue}"`);

    // 3. Register translation (fresh digest from step 2)
    const mRegister = `
      mutation translationsRegister($resourceId: ID!, $translations: [TranslationInput!]!) {
        translationsRegister(resourceId: $resourceId, translations: $translations) {
          translations {
            key
            value
            locale
            outdated
          }
          userErrors { field message code }
        }
      }
    `;
    const mRes = await shopify.graphql(mRegister, {
      resourceId: resource.resourceId,
      translations: [{
        key: titleContent.key,
        value: testValue,
        translatableContentDigest: titleContent.digest,
        locale: targetLocale
      }]
    });

    const mutationSavedTranslations = mRes?.translationsRegister?.translations || [];
    const userErrors = mRes?.translationsRegister?.userErrors || [];
    
    console.log(`[TestMutation] userErrors:`, JSON.stringify(userErrors));
    console.log(`[TestMutation] mutationReturnedTranslations:`, JSON.stringify(mutationSavedTranslations));

    // 4. Verify by immediate re-query
    const verifyQuery = `query($id: ID!, $locale: String!) { translatableResource(resourceId: $id) { resourceId translations(locale: $locale) { key value outdated } } }`;
    const verifyObj = await shopify.graphql(verifyQuery, { id: resource.resourceId, locale: targetLocale });
    const verifyValue = verifyObj?.translatableResource?.translations?.find(t => t.key === titleContent.key)?.value;

    console.log(`[TestMutation] verifyValue="${verifyValue}" expected="${testValue}" match=${verifyValue === testValue}`);

    ctx.body = {
      success: true,
      data: {
        primaryLocale,
        testedLocale: targetLocale,
        availableLocales: allLocales.map(l => l.locale),
        resourceId: resource.resourceId,
        key: titleContent.key,
        step1_originalValue: titleContent.value,
        step1_digest: titleContent.digest,
        step1_existingTranslation: existingTranslation || null,
        step2_attemptedValue: testValue,
        step3_userErrors: userErrors,
        step3_mutationReturnedTranslations: mutationSavedTranslations,
        step4_verifyValue: verifyValue,
        CONCLUSION: {
          mutationReturnsCorrectValue: mutationSavedTranslations.some(t => t.key === titleContent.key && t.value === testValue),
          verifyMatchesAttempted: verifyValue === testValue,
          diagnosis: userErrors.length > 0
            ? '❌ Shopify returned userErrors'
            : mutationSavedTranslations.some(t => t.key === titleContent.key && t.value === testValue)
              ? (verifyValue === testValue ? '✅ SAVE WORKS CORRECTLY' : '⚠️ Mutation returns correct value but verify fetch shows old value (CDN lag?)')
              : '❌ Mutation accepted but did NOT return the saved value → Shopify rejected silently (possible locale bug or digest issue)'
        }
      }
    };
  } catch (e) {
    ctx.body = { 
      success: false, 
      error: e.message, 
      stack: e.stack,
      body: e.response ? e.response.body : null 
    };
  }
}
