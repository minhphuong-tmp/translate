import React, {useState, useCallback} from 'react';
import {
  Page,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Badge,
  IndexTable,
  Modal,
  Select,
  Banner,
  SkeletonPage,
  SkeletonBodyText,
  Button
} from '@shopify/polaris';
import {PlusIcon, DeleteIcon} from '@shopify/polaris-icons';
import {useShopLocales} from '../../hooks/useShopLocales';
import './Language.scss';

// Danh sách ngôn ngữ phổ biến có thể thêm (Shopify không có API list tất cả)
const AVAILABLE_LOCALES = [
  {value: 'zh-CN', label: '🇨🇳 Chinese (Simplified)'},
  {value: 'zh-TW', label: '🇹🇼 Chinese (Traditional)'},
  {value: 'fr', label: '🇫🇷 French'},
  {value: 'de', label: '🇩🇪 German'},
  {value: 'es', label: '🇪🇸 Spanish'},
  {value: 'it', label: '🇮🇹 Italian'},
  {value: 'ja', label: '🇯🇵 Japanese'},
  {value: 'ko', label: '🇰🇷 Korean'},
  {value: 'pt-BR', label: '🇧🇷 Portuguese (Brazil)'},
  {value: 'pt-PT', label: '🇵🇹 Portuguese (Portugal)'},
  {value: 'ru', label: '🇷🇺 Russian'},
  {value: 'ar', label: '🇸🇦 Arabic'},
  {value: 'nl', label: '🇳🇱 Dutch'},
  {value: 'sv', label: '🇸🇪 Swedish'},
  {value: 'da', label: '🇩🇰 Danish'},
  {value: 'fi', label: '🇫🇮 Finnish'},
  {value: 'nb', label: '🇳🇴 Norwegian'},
  {value: 'pl', label: '🇵🇱 Polish'},
  {value: 'tr', label: '🇹🇷 Turkish'},
  {value: 'vi', label: '🇻🇳 Vietnamese'},
  {value: 'th', label: '🇹🇭 Thai'},
  {value: 'id', label: '🇮🇩 Indonesian'},
  {value: 'cs', label: '🇨🇿 Czech'},
  {value: 'hu', label: '🇭🇺 Hungarian'},
  {value: 'ro', label: '🇷🇴 Romanian'},
  {value: 'uk', label: '🇺🇦 Ukrainian'},
  {value: 'he', label: '🇮🇱 Hebrew'},
  {value: 'el', label: '🇬🇷 Greek'},
];

// Map locale string → flag emoji
function getLocaleFlag(locale) {
  const map = {
    en: '🇺🇸', 'zh-CN': '🇨🇳', 'zh-TW': '🇹🇼',
    fr: '🇫🇷', de: '🇩🇪', es: '🇪🇸', it: '🇮🇹',
    ja: '🇯🇵', ko: '🇰🇷', 'pt-BR': '🇧🇷', 'pt-PT': '🇵🇹',
    ru: '🇷🇺', ar: '🇸🇦', nl: '🇳🇱', sv: '🇸🇪',
    da: '🇩🇰', fi: '🇫🇮', nb: '🇳🇴', pl: '🇵🇱',
    tr: '🇹🇷', vi: '🇻🇳', th: '🇹🇭', id: '🇮🇩',
    cs: '🇨🇿', hu: '🇭🇺', ro: '🇷🇴', uk: '🇺🇦',
    he: '🇮🇱', el: '🇬🇷',
  };
  return map[locale] || '🌐';
}

const ToggleSwitch = ({checked, onChange, disabled}) => (
  <div
    className={`Language__ToggleSwitch ${checked ? 'Language__ToggleSwitch--checked' : 'Language__ToggleSwitch--unchecked'} ${disabled ? 'Language__ToggleSwitch--disabled' : ''}`}
    onClick={() => { if (!disabled) onChange(!checked); }}
  >
    <div className={`Language__ToggleSwitch-Knob ${checked ? 'Language__ToggleSwitch-Knob--checked' : 'Language__ToggleSwitch-Knob--unchecked'}`} />
  </div>
);

function LanguageSkeleton() {
  return (
    <SkeletonPage primaryAction>
      <BlockStack gap="400">
        <Card><SkeletonBodyText lines={3} /></Card>
        <Card><SkeletonBodyText lines={5} /></Card>
      </BlockStack>
    </SkeletonPage>
  );
}

export default function Language() {
  const {locales, loading, error, enableLocale, updateLocale, disableLocale} = useShopLocales();

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLocale, setSelectedLocale] = useState('fr');
  const [adding, setAdding] = useState(false);

  // Delete confirm modal
  const [deleteModal, setDeleteModal] = useState(null); // locale string
  const [deleting, setDeleting] = useState(false);

  // Toast
  const [toast, setToast] = useState(null); // { message, error }

  const showToast = useCallback((message, isError = false) => {
    setToast({message, error: isError});
  }, []);

  if (loading) return <LanguageSkeleton />;

  // Filter out already-added locales from dropdown
  const addedLocaleSet = new Set(locales.map(l => l.locale));
  const availableOptions = AVAILABLE_LOCALES.filter(l => !addedLocaleSet.has(l.value));

  const handleAddLanguage = async () => {
    setAdding(true);
    const result = await enableLocale(selectedLocale);
    setAdding(false);
    setModalOpen(false);
    if (result.success) {
      showToast('Language added successfully');
    } else {
      showToast(result.error || 'Failed to add language', true);
    }
  };

  const handleTogglePublish = async (locale, currentPublished) => {
    const result = await updateLocale(locale, !currentPublished);
    if (!result.success) {
      showToast(result.error || 'Failed to update language', true);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteModal) return;
    setDeleting(true);
    const result = await disableLocale(deleteModal);
    setDeleting(false);
    setDeleteModal(null);
    if (result.success) {
      showToast('Language removed');
    } else {
      showToast(result.error || 'Failed to remove language', true);
    }
  };

  return (
    <Page title="Language">
        <BlockStack gap="500">
          {error && (
            <Banner tone="critical" title="Error loading languages">
              <Text as="p">{error}</Text>
            </Banner>
          )}

          {/* Header */}
          <InlineStack blockAlign="center" wrap={false}>
            <BlockStack gap="100">
              <Text as="h2" variant="headingMd">Manage Languages</Text>
              <Text as="p" tone="subdued">
                Control which languages are visible on your storefront.
              </Text>
            </BlockStack>
            <div style={{flex: 1}} />
            <Button
              icon={PlusIcon}
              variant="primary"
              onClick={() => setModalOpen(true)}
              disabled={availableOptions.length === 0}
            >
              Add Language
            </Button>
          </InlineStack>

          {/* Languages table */}
          <Card padding="0">
            <IndexTable
              resourceName={{singular: 'language', plural: 'languages'}}
              itemCount={locales.length}
              headings={[
                {title: 'Language'},
                {title: 'Status'},
                {title: 'Publish'},
                {title: ''}
              ]}
              selectable={false}
            >
              {locales.map((lang, index) => (
                <IndexTable.Row id={lang.locale} key={lang.locale} position={index}>
                  <IndexTable.Cell>
                    <InlineStack gap="200" blockAlign="center">
                      <Text as="span" variant="bodyLg">{getLocaleFlag(lang.locale)}</Text>
                      <BlockStack gap="050">
                        <Text as="span" fontWeight="medium">{lang.name}</Text>
                        <Text as="span" tone="subdued" variant="bodySm">{lang.locale}</Text>
                      </BlockStack>
                      {lang.primary && <Badge tone="info">Primary</Badge>}
                    </InlineStack>
                  </IndexTable.Cell>

                  <IndexTable.Cell>
                    <Badge tone={lang.published ? 'success' : 'attention'}>
                      {lang.published ? 'Published' : 'Unpublished'}
                    </Badge>
                  </IndexTable.Cell>

                  <IndexTable.Cell>
                    {lang.primary ? (
                      <Text as="span" tone="subdued" variant="bodySm">Always on</Text>
                    ) : (
                      <ToggleSwitch
                        checked={lang.published}
                        onChange={() => handleTogglePublish(lang.locale, lang.published)}
                      />
                    )}
                  </IndexTable.Cell>

                  <IndexTable.Cell>
                    {!lang.primary && (
                      <Button
                        size="slim"
                        icon={DeleteIcon}
                        variant="plain"
                        tone="critical"
                        onClick={() => setDeleteModal(lang.locale)}
                      />
                    )}
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          </Card>
        </BlockStack>

        {/* Add Language Modal */}
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Add Language"
          primaryAction={{
            content: 'Add Language',
            loading: adding,
            onAction: handleAddLanguage,
            disabled: !selectedLocale || adding
          }}
          secondaryActions={[{content: 'Cancel', onAction: () => setModalOpen(false)}]}
        >
          <Modal.Section>
            <BlockStack gap="400">
              <Text as="p">Select a language to add to your store.</Text>
              {availableOptions.length === 0 ? (
                <Banner tone="info">All available languages have already been added.</Banner>
              ) : (
                <Select
                  label="Language"
                  options={availableOptions}
                  value={selectedLocale}
                  onChange={setSelectedLocale}
                />
              )}
            </BlockStack>
          </Modal.Section>
        </Modal>

        {/* Delete Confirm Modal */}
        <Modal
          open={!!deleteModal}
          onClose={() => setDeleteModal(null)}
          title="Remove Language"
          primaryAction={{
            content: 'Remove',
            tone: 'critical',
            loading: deleting,
            onAction: handleDeleteConfirm
          }}
          secondaryActions={[{content: 'Cancel', onAction: () => setDeleteModal(null)}]}
        >
          <Modal.Section>
            <Text as="p">
              Are you sure you want to remove <strong>{deleteModal}</strong>? This will delete all translations for this language.
            </Text>
          </Modal.Section>
        </Modal>

        {/* Notification Banner */}
        {toast && (
          <Banner
            tone={toast.error ? 'critical' : 'success'}
            onDismiss={() => setToast(null)}
          >
            <Text as="p">{toast.message}</Text>
          </Banner>
        )}
      </Page>
  );
}
