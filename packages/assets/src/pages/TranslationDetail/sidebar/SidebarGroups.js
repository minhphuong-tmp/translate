const SIDEBAR_GROUPS = [
  {
    key: 'store',
    title: 'STORE',
    tone: 'info',
    getItems: (data) => data?.store?.subcategories?.map((subcategory) => ({
      id: subcategory.id,
      label: subcategory.label,
      data: { ...subcategory, subcategory: subcategory.label }
    }))
  },
  {
    key: 'collections',
    title: 'COLLECTIONS',
    tone: 'warning',
    getItems: (data) => data?.collections?.nodes?.map((collection) => ({
      id: collection.resourceId,
      label: collection.title,
      data: collection
    }))
  },
  {
    key: 'products',
    title: 'PRODUCTS',
    tone: 'success',
    getItems: (data) => data?.products?.nodes?.map((product) => ({
      id: product.resourceId,
      label: product.title,
      data: product
    }))
  },
  {
    key: 'marketing',
    title: 'MARKETING CONTENT',
    tone: 'info',
    getItems: (data) => {
      const items = [];
      const formatSubcategory = (id, label, nodes, contextLabel) => {
        if (nodes?.length > 0) {
          items.push({
            id,
            label,
            data: {
              id,
              subcategory: label,
              nodes: nodes.flatMap((node) =>
                (node.nodes || []).map((childNode) => ({ ...childNode, context: node.title || contextLabel }))
              )
            }
          });
        }
      };
      formatSubcategory('pages', 'Pages', data?.pages?.nodes, 'Page');
      formatSubcategory('blogs', 'Blog titles', data?.blogs?.nodes, 'Blog');
      formatSubcategory('articles', 'Blog posts', data?.articles?.nodes, 'Article');
      return items;
    }
  }
];

export { SIDEBAR_GROUPS };
