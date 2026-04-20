import React from 'react';
import {InlineStack, Text, Badge} from '@shopify/polaris';
import LocaleFlag from './LocaleFlag';

export default function LocaleHeader({percent, label, locale}) {
  return (
    <InlineStack gap="200" blockAlign="center">
      <Badge tone={percent >= 100 ? 'success' : 'attention'}>{percent}%</Badge>
      {locale && (
        <LocaleFlag
          locale={locale}
          altText={label || locale}
          variant="compact"
        />
      )}
      {label && (
        <Text as="span" variant="bodySm" fontWeight="semibold">
          {label}
        </Text>
      )}
    </InlineStack>
  );
}
