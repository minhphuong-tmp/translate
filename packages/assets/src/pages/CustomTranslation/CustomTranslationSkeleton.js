import React from 'react';
import {Card, Layout, SkeletonPage, SkeletonBodyText} from '@shopify/polaris';

export default function CustomTranslationSkeleton() {
  return (
    <SkeletonPage title="Custom Translation">
      <Layout>
        <Layout.Section>
          <Card>
            <SkeletonBodyText lines={5} />
          </Card>
        </Layout.Section>
        <Layout.Section>
          <Card>
            <SkeletonBodyText lines={5} />
          </Card>
        </Layout.Section>
      </Layout>
    </SkeletonPage>
  );
}
