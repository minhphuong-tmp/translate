/**
 * @fileoverview Domain constants for the translation feature.
 *
 * Centralises all label strings, subcategory IDs, and the resource-type
 * metadata map so they can be imported by both helpers and services without
 * creating circular dependencies.
 */

export const LABELS = {
  HOME: 'Home page',
  PRODUCT: 'Product page',
  COLLECTION: 'Collection page',
  CART: 'Cart & Checkout',
  BLOGS: 'Blogs & Pages',
  GENERAL: 'General / Other',
  HEADER: 'Header & Navigation',
  FOOTER: 'Footer',
  CUSTOMER: 'Customer accounts',
  SHOP: 'Shop & Policies',
  PRODUCTS_GROUP: 'Products',
  COLLECTIONS_GROUP: 'Collections',
  PAGES_GROUP: 'Pages',
  BLOG_TITLES: 'Blog titles',
  BLOG_POSTS: 'Blog posts',
  THEME_SETTINGS: 'Theme settings',
  GLOBAL_THEME: 'Global theme',
  CUSTOM_DATA: 'Custom data'
};

export const SUBCATEGORY = {
  WEBSITE: 'website',
  CART: 'cart',
  THEME_CONTENT: 'theme_content',
  CUSTOM: 'custom',
  CUSTOMER: 'customer'
};

/**
 * Maps every Shopify translatable resource type to its display metadata.
 *
 * - `section`      – broad grouping: 'product' | 'collection' | 'marketing' | 'store'
 * - `subcategory`  – bucket key inside storeBuckets (only for section === 'store')
 * - `label`        – human-readable name shown in the UI
 * - `skipSystemKeys`  – when true, keys prefixed with `shopify.` are ignored
 */
export const RESOURCE_TYPE_MAP = {
  PRODUCT: {section: 'product', label: LABELS.PRODUCTS_GROUP},
  COLLECTION: {
    section: 'collection',
    label: LABELS.COLLECTIONS_GROUP
  },

  PAGE: {section: 'marketing', subcategory: SUBCATEGORY.WEBSITE, label: LABELS.PAGES_GROUP},
  BLOG: {section: 'marketing', subcategory: SUBCATEGORY.WEBSITE, label: LABELS.BLOG_TITLES},
  ARTICLE: {section: 'marketing', subcategory: SUBCATEGORY.WEBSITE, label: LABELS.BLOG_POSTS},
  MENU: {section: 'store', subcategory: SUBCATEGORY.WEBSITE, label: LABELS.HEADER},
  LINK: {section: 'store', subcategory: SUBCATEGORY.WEBSITE, label: LABELS.HEADER},
  SHOP: {section: 'store', subcategory: SUBCATEGORY.WEBSITE, label: LABELS.SHOP},
  SHOP_POLICY: {section: 'store', subcategory: SUBCATEGORY.WEBSITE, label: LABELS.SHOP},
  SELLING_PLAN: {section: 'store', subcategory: SUBCATEGORY.WEBSITE, label: LABELS.PRODUCT},
  SELLING_PLAN_GROUP: {section: 'store', subcategory: SUBCATEGORY.WEBSITE, label: LABELS.PRODUCT},

  DELIVERY_METHOD_DEFINITION: {section: 'store', subcategory: SUBCATEGORY.CART, label: LABELS.CART},
  PAYMENT_GATEWAY: {section: 'store', subcategory: SUBCATEGORY.CART, label: LABELS.CART},
  PACKING_SLIP_TEMPLATE: {section: 'store', subcategory: SUBCATEGORY.CART, label: LABELS.CART},

  ONLINE_STORE_THEME_LOCALE_CONTENT: {
    section: 'store',
    subcategory: SUBCATEGORY.THEME_CONTENT,
    skipSystemKeys: true
  },
  ONLINE_STORE_THEME_JSON_TEMPLATE: {
    section: 'store',
    subcategory: SUBCATEGORY.THEME_CONTENT,
    label: LABELS.GENERAL,
    skipSystemKeys: true
  },
  ONLINE_STORE_THEME_SECTION_GROUP: {
    section: 'store',
    subcategory: SUBCATEGORY.THEME_CONTENT,
    label: LABELS.GENERAL,
    skipSystemKeys: true
  },
  ONLINE_STORE_THEME_SETTINGS_DATA_SECTIONS: {
    section: 'store',
    subcategory: SUBCATEGORY.THEME_CONTENT,
    label: LABELS.GENERAL,
    skipSystemKeys: true
  },
  FILTER: {section: 'store', subcategory: SUBCATEGORY.THEME_CONTENT, label: LABELS.COLLECTION},

  METAFIELD: {section: 'store', subcategory: SUBCATEGORY.CUSTOM, label: LABELS.GENERAL},
  METAOBJECT: {section: 'store', subcategory: SUBCATEGORY.CUSTOM, label: LABELS.GENERAL},

  EMAIL_TEMPLATE: {section: 'store', subcategory: SUBCATEGORY.CUSTOMER, label: LABELS.CUSTOMER}
};
