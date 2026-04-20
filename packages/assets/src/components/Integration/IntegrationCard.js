import React from 'react';
import PropTypes from 'prop-types';
import {Button, Card, Box, Icon, BlockStack, Text, InlineStack} from '@shopify/polaris';
import '@assets/styles/components/integration_card.scss';

export default function IntegrationCard({app, handleOpenLink}) {
  return (
    <Card>
      <Box padding="400">
        <AppLink {...{app, handleOpenLink}}>
          <InlineStack align="start" blockAlign="center" gap="400" wrap={false}>
            <Box>
              {app.img && <img src={app.img} alt={app.title} width={45} />}
              {app.icon && <Icon source={app.icon} />}
            </Box>
            <BlockStack gap="200">
              <Text variant="bodyMd" as="span" fontWeight="semibold">
                {app.title}
              </Text>
              <Text variant="bodyMd" as="span">
                {app.description}
              </Text>
              {app.button && (
                <Button disabled={app.status === 'disable'} variant="primary">
                  {app.button}
                </Button>
              )}
            </BlockStack>
          </InlineStack>
        </AppLink>
      </Box>
    </Card>
  );
}

IntegrationCard.propTypes = {
  app: PropTypes.object,
  handleOpenLink: PropTypes.func
};

const AppLink = ({app, handleOpenLink, children}) => {
  const handleKeyDown = event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    handleOpenLink(app);
  };

  return app.url ? (
    <Box
      className="Avada-IntegrationCard__Link"
      onClick={() => handleOpenLink(app)}
      onKeyDown={handleKeyDown}
      width="100%"
      role="button"
      tabIndex={0}
    >
      {children}
    </Box>
  ) : (
    children
  );
};

AppLink.propTypes = {
  app: PropTypes.object,
  handleOpenLink: PropTypes.func,
  children: PropTypes.any
};
