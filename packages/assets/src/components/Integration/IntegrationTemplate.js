import {
  Badge,
  Banner,
  BlockStack,
  Button,
  Card,
  FormLayout,
  Icon,
  InlineStack,
  Layout,
  Link,
  List,
  Page,
  Text
} from '@shopify/polaris';
import React from 'react';
import PropTypes from 'prop-types';
import {getRawSupport} from '@assets/services/crispService';

export default function IntegrationTemplate({app, children}) {
  return (
    <Page
      backAction={{url: '/integrations'}}
      fullWidth
      title={
        <InlineStack align="center" gap="200" blockAlign="center">
          {app.img && <img src={app.img} alt={app.title} width={45} />}
          {app.icon && <Icon source={app.icon} />}
          <Text as="span" variant="bodyMd" fontWeight="semibold">
            {app.title}
          </Text>
        </InlineStack>
      }
    >
      <Layout>
        <Layout.Section>
          <FormLayout>
            {children}
            <Banner tone="info" title={`Cannot integrate with ${app.title}?`}>
              {'Don’t hesitate. '}
              <Button
                onClick={() => getRawSupport(`Hi, please help us integrate with ${app.title}`)}
                variant="plain"
              >
                Contact us for more support
              </Button>
            </Banner>
          </FormLayout>
        </Layout.Section>
        <Layout.Section oneHalf>
          <FormLayout>
            <Button fullWidth external url={app.externalUrl} variant="primary">
              Go to App
            </Button>
            {app.usefulLinks?.length > 0 ? (
              <Card>
                <BlockStack gap="300">
                  <Text as="h3" variant="headingSm">
                    Useful links
                  </Text>
                  <List>
                    {app.usefulLinks.map((link, key) => (
                      <Link removeUnderline external url={link.url} key={key}>
                        <List.Item>{link.title}</List.Item>
                      </Link>
                    ))}
                  </List>
                </BlockStack>
              </Card>
            ) : null}
            {app.tags?.length > 0 ? (
              <Card>
                <BlockStack gap="300">
                  <Text as="h3" variant="headingSm">
                    Category
                  </Text>
                  {app.tags.map((tag, key) => (
                    <Badge key={key}>{tag}</Badge>
                  ))}
                </BlockStack>
              </Card>
            ) : null}
          </FormLayout>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

IntegrationTemplate.propTypes = {
  app: PropTypes.object,
  children: PropTypes.node
};
