import React, {useState} from 'react';
import {
  Page,
  Layout,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Button,
  TextField,
  Badge,
  Divider,
  Modal,
  Select,
  Banner,
  SkeletonPage,
  SkeletonBodyText
} from '@shopify/polaris';
import {DeleteIcon, PlusIcon, EditIcon} from '@shopify/polaris-icons';

const MOCK_UNTRANSLATED = [
  {id: '1', text: 'Write a review', source: 'Loox Reviews'},
  {id: '2', text: 'Free shipping for orders over $50', source: 'Free Shipping Bar'},
  {id: '3', text: 'Verified Buyer', source: 'Judge.me'},
  {id: '4', text: 'Spin to Win!', source: 'Privy'}
];

const MOCK_SKIPPED = [
  {id: '5', text: 'Nike Air Max'},
  {id: '6', text: 'SKU: ABC-123'},
  {id: '7', text: 'iPhone 15 Pro'}
];

const MOCK_LANGUAGES = [
  {label: 'Simplified Chinese', value: 'zh'},
  {label: 'French', value: 'fr'},
  {label: 'German', value: 'de'},
  {label: 'Vietnamese', value: 'vi'}
];

function Skeleton() {
  return (
    <SkeletonPage title="Custom Translation">
      <Layout>
        <Layout.Section>
          <Card><SkeletonBodyText lines={5} /></Card>
        </Layout.Section>
        <Layout.Section>
          <Card><SkeletonBodyText lines={5} /></Card>
        </Layout.Section>
      </Layout>
    </SkeletonPage>
  );
}

export default function CustomTranslation() {
  const [loading] = useState(false);

  // Panel 1: Needs translation
  const [untranslated, setUntranslated] = useState(MOCK_UNTRANSLATED);
  const [newUntranslatedText, setNewUntranslatedText] = useState('');

  // Panel 2: Do not translate
  const [skipped, setSkipped] = useState(MOCK_SKIPPED);
  const [newSkippedText, setNewSkippedText] = useState('');

  // Translate modal
  const [translateModal, setTranslateModal] = useState(null); // {id, text}
  const [selectedLang, setSelectedLang] = useState('vi');
  const [translatedValue, setTranslatedValue] = useState('');
  const [translations, setTranslations] = useState({}); // {id: {lang: value}}

  if (loading) return <Skeleton />;

  const handleAddUntranslated = () => {
    const text = newUntranslatedText.trim();
    if (!text) return;
    setUntranslated(prev => [...prev, {id: Date.now().toString(), text, source: 'Manual'}]);
    setNewUntranslatedText('');
  };

  const handleAddSkipped = () => {
    const text = newSkippedText.trim();
    if (!text) return;
    setSkipped(prev => [...prev, {id: Date.now().toString(), text}]);
    setNewSkippedText('');
  };

  const handleDeleteUntranslated = (id) => setUntranslated(prev => prev.filter(t => t.id !== id));
  const handleDeleteSkipped = (id) => setSkipped(prev => prev.filter(t => t.id !== id));

  const handleMoveToSkip = (item) => {
    setUntranslated(prev => prev.filter(t => t.id !== item.id));
    setSkipped(prev => [...prev, {id: item.id, text: item.text}]);
  };

  const handleSaveTranslation = () => {
    if (!translatedValue.trim()) return;
    setTranslations(prev => ({
      ...prev,
      [translateModal.id]: {
        ...(prev[translateModal.id] || {}),
        [selectedLang]: translatedValue.trim()
      }
    }));
    setTranslateModal(null);
    setTranslatedValue('');
  };

  return (
    <Page
      title="Custom Translation"
      subtitle="Manually control how third-party app text is translated or skipped."
    >
      <BlockStack gap="500">
        <Banner tone="info">
          Use this page to manually provide translations for text from third-party apps that was not automatically detected, or to mark certain terms that should never be translated.
        </Banner>

        <Layout>
          {/* Left Panel: Needs Translation */}
          <Layout.Section variant="oneHalf">
            <Card>
              <BlockStack gap="400">
                <InlineStack blockAlign="center">
                  <BlockStack gap="100">
                    <Text as="h2" variant="headingMd">Needs Translation</Text>
                    <Text as="p" tone="subdued" variant="bodySm">
                      Text from third-party apps that should be translated
                    </Text>
                  </BlockStack>
                  <div style={{flex: 1}} />
                  <Badge tone="attention">{untranslated.length}</Badge>
                </InlineStack>

                <Divider />

                {/* Add new entry */}
                <InlineStack gap="200" blockAlign="end" wrap={false}>
                  <div style={{flex: 1}}>
                    <TextField
                      label=""
                      placeholder="e.g. Write a review"
                      value={newUntranslatedText}
                      onChange={setNewUntranslatedText}
                      autoComplete="off"
                      onKeyDown={e => { if (e.key === 'Enter') handleAddUntranslated(); }}
                    />
                  </div>
                  <Button
                    icon={PlusIcon}
                    variant="primary"
                    onClick={handleAddUntranslated}
                    disabled={!newUntranslatedText.trim()}
                  >
                    Add
                  </Button>
                </InlineStack>

                {/* List */}
                {untranslated.length === 0 ? (
                  <div style={{textAlign: 'center', padding: '24px'}}>
                    <Text as="p" tone="subdued">No terms yet. Add text from third-party apps that need translation.</Text>
                  </div>
                ) : (
                  <div style={{maxHeight: '400px', overflowY: 'auto'}}>
                    <BlockStack gap="200">
                      {untranslated.map(item => (
                        <div
                          key={item.id}
                          style={{
                            background: 'var(--p-color-bg-surface-secondary)',
                            borderRadius: '8px',
                            padding: '12px 14px'
                          }}
                        >
                          <InlineStack blockAlign="center" wrap={false}>
                            <BlockStack gap="100">
                              <Text as="span" fontWeight="semibold" variant="bodyMd">
                                {item.text}
                              </Text>
                              {item.source && (
                                <Text as="span" tone="subdued" variant="bodySm">
                                  Source: {item.source}
                                </Text>
                              )}
                            </BlockStack>
                            <div style={{flex: 1}} />
                            <Button
                              size="slim"
                              variant="plain"
                              tone="critical"
                              icon={DeleteIcon}
                              accessibilityLabel="Delete"
                              onClick={() => handleDeleteUntranslated(item.id)}
                            />
                          </InlineStack>
                        </div>
                      ))}
                    </BlockStack>
                  </div>
                )}
              </BlockStack>
            </Card>
          </Layout.Section>

          {/* Right Panel: Do Not Translate */}
          <Layout.Section variant="oneHalf">
            <Card>
              <BlockStack gap="400">
                <InlineStack blockAlign="center">
                  <BlockStack gap="100">
                    <Text as="h2" variant="headingMd">Do Not Translate</Text>
                    <Text as="p" tone="subdued" variant="bodySm">
                      Brand names, SKUs, and terms to keep in original language
                    </Text>
                  </BlockStack>
                  <div style={{flex: 1}} />
                  <Badge>{skipped.length}</Badge>
                </InlineStack>

                <Divider />

                {/* Add new entry */}
                <InlineStack gap="200" blockAlign="end" wrap={false}>
                  <div style={{flex: 1}}>
                    <TextField
                      label=""
                      placeholder="e.g. Nike Air Max"
                      value={newSkippedText}
                      onChange={setNewSkippedText}
                      autoComplete="off"
                      onKeyDown={e => { if (e.key === 'Enter') handleAddSkipped(); }}
                    />
                  </div>
                  <Button
                    icon={PlusIcon}
                    variant="primary"
                    onClick={handleAddSkipped}
                    disabled={!newSkippedText.trim()}
                  >
                    Add
                  </Button>
                </InlineStack>

                {/* List */}
                {skipped.length === 0 ? (
                  <div style={{textAlign: 'center', padding: '24px'}}>
                    <Text as="p" tone="subdued">No terms yet. Add brand names or technical terms that should never be translated.</Text>
                  </div>
                ) : (
                  <div style={{maxHeight: '400px', overflowY: 'auto'}}>
                    <BlockStack gap="200">
                      {skipped.map(item => (
                        <div
                          key={item.id}
                          style={{
                            background: 'var(--p-color-bg-surface-secondary)',
                            borderRadius: '8px',
                            padding: '12px 14px'
                          }}
                        >
                          <InlineStack blockAlign="center" wrap={false}>
                            <InlineStack gap="200" blockAlign="center">
                              <Badge tone="warning">Keep original</Badge>
                              <Text as="span" fontWeight="semibold" variant="bodyMd">
                                {item.text}
                              </Text>
                            </InlineStack>
                            <div style={{flex: 1}} />
                            <Button
                              size="slim"
                              variant="plain"
                              tone="critical"
                              icon={DeleteIcon}
                              accessibilityLabel="Delete"
                              onClick={() => handleDeleteSkipped(item.id)}
                            />
                          </InlineStack>
                        </div>
                      ))}
                    </BlockStack>
                  </div>
                )}
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>

      {/* Translate Modal */}
      {translateModal && (
        <Modal
          open={!!translateModal}
          onClose={() => setTranslateModal(null)}
          title={`Translate: "${translateModal.text}"`}
          primaryAction={{
            content: 'Save Translation',
            onAction: handleSaveTranslation,
            disabled: !translatedValue.trim()
          }}
          secondaryActions={[{content: 'Cancel', onAction: () => setTranslateModal(null)}]}
        >
          <Modal.Section>
            <BlockStack gap="400">
              <Select
                label="Language"
                options={MOCK_LANGUAGES}
                value={selectedLang}
                onChange={setSelectedLang}
              />
              <TextField
                label={`Translation in ${MOCK_LANGUAGES.find(l => l.value === selectedLang)?.label}`}
                value={translatedValue}
                onChange={setTranslatedValue}
                placeholder={`Enter translation for "${translateModal.text}"`}
                autoComplete="off"
                autoFocus
              />
            </BlockStack>
          </Modal.Section>
        </Modal>
      )}
    </Page>
  );
}
