import React from 'react';
import { BlockStack, InlineGrid, Box } from '@shopify/polaris';
import Sidebar from './sidebar/Sidebar';

// Context
import { TranslationDetailProvider, useTranslationDetail } from './context/TranslationDetailContext';

// Components
import TranslationHeader from './components/TranslationHeader';
import TranslationToolbar from './components/TranslationToolbar';
import TranslationContent from './components/TranslationContent';

export default function TranslationDetail(props) {
  const { item, onBack, localeData, targetLocale } = props;

  if (!item) return <TranslationHeader onBack={onBack} />;

  return (
    <TranslationDetailProvider
      item={item}
      localeData={localeData}
      targetLocale={targetLocale}
      onBack={onBack}
    >
      <TranslationDetailPageContent />
    </TranslationDetailProvider>
  );
}

/**
 * Inner content component that consumes the context
 */
function TranslationDetailPageContent() {
  return (
    <BlockStack gap="0">
      <TranslationHeader />

      <InlineGrid columns="280px 1fr" gap="0">
        <Sidebar />

        <Box overflowX="auto" overflowY="auto" minWidth="0">
          <TranslationToolbar />
          <TranslationContent />
        </Box>
      </InlineGrid>
    </BlockStack>
  );
}
