import React, { memo } from 'react';
import { Box, BlockStack, InlineStack, Badge, Text, TextField } from '@shopify/polaris';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { IndexTable } from '@shopify/polaris';
import { isHtmlStringContent, isVisuallyEmpty, renderTextWithHighlights, processHtmlOriginal } from '../utils/htmlUtils';

const AssetTableRow = memo(({ asset, position, isSelected, currentTranslationValue, onTranslationChange }) => {
  if (isVisuallyEmpty(asset.original)) {
    return null;
  }

  const handleEditorChange = (val) => {
    onTranslationChange(asset, val);
  };

  return (
    <IndexTable.Row
      id={asset.id}
      position={position}
      selected={isSelected}
    >
      <IndexTable.Cell>
        <Box paddingInlineEnd="400" minWidth="200px">
          <BlockStack gap="200">
            {isHtmlStringContent(asset.original) ? (
              <Box
                background="bg-surface-secondary"
                padding="300"
                borderRadius="200"
                borderWidth="025"
                borderColor="border-secondary"
              >
                <div style={{ maxHeight: '350px', overflowY: 'auto', overflowX: 'hidden' }}>
                  <div className="scoped-email-wrapper" dangerouslySetInnerHTML={{ __html: processHtmlOriginal(asset.original) }} />
                </div>
              </Box>
            ) : (
              <Box background="bg-surface-secondary" padding="200" borderRadius="200">
                <Text as="span" variant="bodySm" tone="subdued" breakWord>
                  {renderTextWithHighlights(asset.original)}
                </Text>
              </Box>
            )}
            <InlineStack gap="150" align="start" wrap>
              <Badge size="small" tone="info">{asset.context}</Badge>
              <Box
                background="bg-surface-secondary"
                borderRadius="100"
                paddingInlineStart="150"
                paddingInlineEnd="150"
                paddingBlockStart="050"
                paddingBlockEnd="050"
              >
                <InlineStack blockAlign="center" gap="100">
                  <Text as="span" variant="bodySm" fontWeight="semibold" tone="subdued">
                    KEY
                  </Text>
                  <Text as="span" variant="bodySm" tone="subdued">
                    <abbr title={asset.key} style={{ textDecoration: 'none', cursor: 'help' }}>
                      {asset.key?.length > 40
                        ? `${asset.key.substring(0, 15)}...${asset.key.substring(asset.key.length - 15)}`
                        : asset.key}
                    </abbr>
                  </Text>
                </InlineStack>
              </Box>
            </InlineStack>
          </BlockStack>
        </Box>
      </IndexTable.Cell>

      <IndexTable.Cell>
        <Box paddingInlineEnd="400">
          <BlockStack gap="100">
            {isHtmlStringContent(asset.original) ? (
              <Box
                onClick={(event) => event.stopPropagation()}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <ReactQuill
                  theme="snow"
                  value={currentTranslationValue}
                  onChange={handleEditorChange}
                  placeholder="Chỉnh sửa nội dung HTML..."
                />
              </Box>
            ) : (
              <TextField
                value={currentTranslationValue}
                onChange={handleEditorChange}
                autoComplete="off"
                multiline={asset.original?.length > 60 ? 3 : false}
                placeholder="Enter translation"
              />
            )}
            <InlineStack gap="200">
              {asset.translatedAt && (
                <Text as="span" tone="subdued" variant="bodySm">
                  Updated: {asset.translatedAt}
                </Text>
              )}
              {asset.fetchedAt && (
                <Text as="span" tone="subdued" variant="bodySm">
                  Fetched: {asset.fetchedAt}
                </Text>
              )}
            </InlineStack>
          </BlockStack>
        </Box>
      </IndexTable.Cell>
    </IndexTable.Row>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.asset.id === nextProps.asset.id &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.currentTranslationValue === nextProps.currentTranslationValue
  );
});

export default AssetTableRow;
