import React from 'react';
import {InlineStack, Text, Badge} from '@shopify/polaris';
import { buildFlagImg } from '../../../helpers/utils/buildFlagImg';

export default function LocaleHeader({percent, label, locale}) {
  return (
    <InlineStack gap="200" blockAlign="center">
      <Badge tone={percent >= 100 ? 'success' : 'attention'}>{percent}%</Badge>
      {locale && buildFlagImg({
        locale,
        altText: label || locale,
        cdnWidth: 'w20',
        withSrcSet: true,
        htmlWidth: 20,
        htmlHeight: 15,
        width: null, 
        height: null, 
        style: { display: 'block', flexShrink: 0, border: 'none' }
      })}
      {label && (
        <Text as="span" variant="bodySm" fontWeight="semibold">
          {label}
        </Text>
      )}
    </InlineStack>
  );
}
