const SIDEBAR_GROUPS = [
  {
    key: 'store',
    title: 'STORE',
    tone: 'info',
    getItems: (data) => data?.store?.subcategories?.map((subcategory) => ({
      id: subcategory.id,
      label: subcategory.label,
      data: { ...subcategory, subcategory: subcategory.label, resourceType: 'STORE' }
    }))
  },
  {
    key: 'collections',
    title: 'COLLECTIONS',
    tone: 'warning',
    getItems: (data) => data?.collections?.nodes?.map((collection) => ({
      id: collection.resourceId,
      label: collection.title,
      data: { ...collection, resourceType: 'COLLECTION' }
    }))
  },
  {
    key: 'products',
    title: 'PRODUCTS',
    tone: 'success',
    getItems: (data) => data?.products?.nodes?.map((product) => ({
      id: product.resourceId,
      label: product.title,
      data: { ...product, resourceType: 'PRODUCT' }
    }))
  },
  {
    key: 'marketing',
    title: 'MARKETING CONTENT',
    tone: 'info',
    getItems: (data) => {
      const items = [];
      const formatSubcategory = (id, label, nodes, contextLabel, resourceType) => {
        if (nodes?.length > 0) {
          items.push({
            id,
            label,
            data: {
              id,
              subcategory: label,
              resourceType,
              nodes: nodes.flatMap((node) =>
                (node.nodes || []).map((childNode) => ({ ...childNode, context: node.title || contextLabel }))
              )
            }
          });
        }
      };
      formatSubcategory('pages', 'Pages', data?.pages?.nodes, 'Page', 'PAGE');
      formatSubcategory('blogs', 'Blog titles', data?.blogs?.nodes, 'Blog', 'BLOG');
      formatSubcategory('articles', 'Blog posts', data?.articles?.nodes, 'Article', 'ARTICLE');
      return items;
    }
  }
];

export { SIDEBAR_GROUPS };
