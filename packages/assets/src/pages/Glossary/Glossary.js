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
  SkeletonPage,
  SkeletonBodyText
} from '@shopify/polaris';
import {DeleteIcon, EditIcon} from '@shopify/polaris-icons';

const MOCK_TERMS = [
  {
    id: '1',
    term: 'phuong',
    createdAt: '3/15/2026, 9:14:02 PM',
    translations: {
      German: '123',
      French: '123',
      'Simplified Chinese': '123'
    }
  }
];

function GlossarySkeleton() {
  return (
    <SkeletonPage primaryAction>
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">
            <Card><SkeletonBodyText lines={2} /></Card>
            <Card><SkeletonBodyText lines={4} /></Card>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </SkeletonPage>
  );
}

export default function Glossary() {
  const [loading] = useState(false);
  const [terms, setTerms] = useState(MOCK_TERMS);
  const [newTerm, setNewTerm] = useState('');
  const [adding, setAdding] = useState(false);

  if (loading) return <GlossarySkeleton />;

  const handleAddTerm = () => {
    if (!newTerm.trim()) return;
    setAdding(true);
    setTimeout(() => {
      setTerms(prev => [
        ...prev,
        {
          id: Date.now().toString(),
          term: newTerm.trim(),
          createdAt: new Date().toLocaleString(),
          translations: {}
        }
      ]);
      setNewTerm('');
      setAdding(false);
    }, 500);
  };

  const handleDeleteTerm = (id) => {
    setTerms(prev => prev.filter(t => t.id !== id));
  };

  return (
    <Page title="Glossary">
      <BlockStack gap="500">
        <Text as="p" tone="subdued">
          Add terms to your glossary to customize how specific words are translated.
        </Text>

        {/* Add term input */}
        <InlineStack gap="200" blockAlign="end" wrap={false}>
          <div style={{flex: 1}}>
            <TextField
              label=""
              value={newTerm}
              onChange={setNewTerm}
              placeholder="Enter glossary term"
              autoComplete="off"
              onKeyDown={e => { if (e.key === 'Enter') handleAddTerm(); }}
            />
          </div>
          <Button
            variant="primary"
            loading={adding}
            onClick={handleAddTerm}
            disabled={!newTerm.trim()}
          >
            Add
          </Button>
        </InlineStack>

        {/* Terms list */}
        <BlockStack gap="300">
          {terms.length === 0 && (
            <Card>
              <Text as="p" tone="subdued" alignment="center">
                No glossary terms yet. Add your first term above.
              </Text>
            </Card>
          )}

          {terms.map(term => (
            <Card key={term.id}>
              <BlockStack gap="300">
                {/* Card header */}
                <InlineStack blockAlign="center" wrap={false}>
                  <InlineStack gap="300" blockAlign="center">
                    <Text as="span" fontWeight="semibold" variant="bodyMd">
                      {term.term}
                    </Text>
                    <Text as="span" tone="subdued" variant="bodySm">
                      {term.createdAt}
                    </Text>
                  </InlineStack>
                  <div style={{flex: 1}} />
                  <InlineStack gap="200">
                    <Button size="slim" variant="secondary">
                      Do not translate
                    </Button>
                    <Button size="slim" variant="secondary">
                      Specify translation
                    </Button>
                    <Button
                      size="slim"
                      variant="plain"
                      tone="critical"
                      icon={DeleteIcon}
                      onClick={() => handleDeleteTerm(term.id)}
                    />
                  </InlineStack>
                </InlineStack>

                {/* Translations */}
                {Object.keys(term.translations).length > 0 && (
                  <div style={{background: 'var(--p-color-bg-surface-secondary)', borderRadius: '8px', padding: '12px 16px'}}>
                    <InlineStack gap="400" blockAlign="center" wrap>
                      {Object.entries(term.translations).map(([lang, val]) => (
                        <InlineStack key={lang} gap="100" blockAlign="center">
                          <Text as="span" tone="subdued" variant="bodySm">{lang}:</Text>
                          <Badge>{val}</Badge>
                        </InlineStack>
                      ))}
                      <Button size="slim" variant="plain" icon={EditIcon} />
                    </InlineStack>
                  </div>
                )}

                {Object.keys(term.translations).length === 0 && (
                  <Text as="p" tone="subdued" variant="bodySm">
                    No translations specified yet.
                  </Text>
                )}
              </BlockStack>
            </Card>
          ))}
        </BlockStack>

        {/* Footer */}
        <Text as="p" tone="subdued">
          {terms.length} {terms.length === 1 ? 'term' : 'terms'}
        </Text>
      </BlockStack>
    </Page>
  );
}
