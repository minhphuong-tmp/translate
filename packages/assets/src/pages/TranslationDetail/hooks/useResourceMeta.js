import { useCallback, useMemo } from 'react';
import { SIDEBAR_GROUPS } from '../sidebar/sidebarGroups';

export default function useResourceMeta(activeItem, localeData) {

  const getResourceType = useCallback(() => {
    if (activeItem?.resourceType) {
      return activeItem.resourceType;
    }

    const resourceId = activeItem?.resourceId || '';
    if (resourceId.includes('Product')) return 'PRODUCT';
    if (resourceId.includes('Collection')) return 'COLLECTION';
    if (resourceId.includes('Page')) return 'PAGE';
    if (resourceId.includes('Blog')) return 'BLOG';
    if (resourceId.includes('Article')) return 'ARTICLE';

    if (activeItem?.id && ['website', 'cart', 'theme_content', 'custom', 'customer'].includes(activeItem.id)) {
      return 'STORE';
    }

    if (['pages', 'blogs', 'articles'].includes(activeItem?.id)) {
      return activeItem.id.toUpperCase().slice(0, -1);
    }

    return 'UNKNOWN';
  }, [activeItem]);

  const parentGroupTitle = useMemo(() => {
    const activeId = activeItem?.id || activeItem?.resourceId;
    if (!activeId) return 'Store';

    for (const group of SIDEBAR_GROUPS) {
      const items = group.getItems(localeData);
      if (items?.some(i => i.id === activeId)) {
        if (group.key === 'store') return 'Store';
        if (group.key === 'products') return 'Products';
        if (group.key === 'collections') return 'Collections';
        if (group.key === 'marketing') return 'Marketing Content';
        return group.title;
      }
    }
    return 'Store';
  }, [activeItem, localeData]);

  const itemLabel = activeItem?.label || activeItem?.subcategory || activeItem?.title || 'Current Item';

  return {
    getResourceType,
    parentGroupTitle,
    itemLabel
  };
}
