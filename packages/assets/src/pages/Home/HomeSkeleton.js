import React from 'react';
import {Card, BlockStack, SkeletonPage, SkeletonBodyText} from '@shopify/polaris';

export default function HomeSkeleton() {
  return (
    <SkeletonPage primaryAction>
      <BlockStack gap="400">
        <Card>
          <SkeletonBodyText lines={2} />
        </Card>
        <Card>
          <SkeletonBodyText lines={8} />
        </Card>
        <Card>
          <SkeletonBodyText lines={6} />
        </Card>
        <Card>
          <SkeletonBodyText lines={6} />
        </Card>
      </BlockStack>
    </SkeletonPage>
  );
}
