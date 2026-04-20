import React from 'react';
import { CollectionIcon } from '@shopify/polaris-icons';
import SubcategoryBlock from '../components/SubcategoryBlock';

export default function MarketingSection({ activeLocaleData, reloadingItemId, onSelectItem, isLoading = false }) {
  const pageStats = activeLocaleData?.stats?.find(stat => stat.type === 'PAGE');
  const blogStats = activeLocaleData?.stats?.find(stat => stat.type === 'BLOG');
  const articleStats = activeLocaleData?.stats?.find(stat => stat.type === 'ARTICLE');

  const pages = activeLocaleData?.pages?.nodes || [];
  const blogs = activeLocaleData?.blogs?.nodes || [];
  const articles = activeLocaleData?.articles?.nodes || [];

  const pageAwaiting = pageStats ? pageStats.total - pageStats.translated : 0;
  const blogAwaiting = blogStats ? blogStats.total - blogStats.translated : 0;
  const articleAwaiting = articleStats ? articleStats.total - articleStats.translated : 0;

  const marketingRows = activeLocaleData ? [
    {
      id: 'pages',
      subcategory: 'Pages',
      assets: pageStats?.total || 0,
      awaiting: pageAwaiting,
      nodes: pages.flatMap(page =>
        (page.nodes || []).map(node => ({ ...node, context: page.title || 'Page' }))
      )
    },
    {
      id: 'blogs',
      subcategory: 'Blog titles',
      assets: blogStats?.total || 0,
      awaiting: blogAwaiting,
      nodes: blogs.flatMap(blog =>
        (blog.nodes || []).map(node => ({ ...node, context: blog.title || 'Blog' }))
      )
    },
    {
      id: 'articles',
      subcategory: 'Blog posts',
      assets: articleStats?.total || 0,
      awaiting: articleAwaiting,
      nodes: articles.flatMap(article =>
        (article.nodes || []).map(node => ({ ...node, context: article.title || 'Article' }))
      )
    }
  ] : [];

  const marketingTotal = marketingRows.reduce((sum, row) => sum + row.assets, 0);
  const marketingAwaiting = marketingRows.reduce((sum, row) => sum + row.awaiting, 0);
  const translatedCount = marketingTotal - marketingAwaiting;
  const marketingPercent = marketingTotal > 0 ? Math.round((translatedCount / marketingTotal) * 100) : 0;

  return (
    <SubcategoryBlock
      icon={CollectionIcon}
      title="Marketing Content"
      tone="info"
      totalAssets={marketingTotal}
      awaiting={marketingAwaiting}
      rows={marketingRows}
      isLoading={isLoading}
      localePercent={marketingPercent}
      localeLabel={activeLocaleData?.name}
      localeCode={activeLocaleData?.locale}
      reloadingItemId={reloadingItemId}
      onSelectItem={onSelectItem}
    />
  );
}
