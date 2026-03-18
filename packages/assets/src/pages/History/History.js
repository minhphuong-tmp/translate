import React, {useState} from 'react';
import {
  Page,
  Layout,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Badge,
  IndexTable,
  Tabs,
  SkeletonPage,
  SkeletonBodyText
} from '@shopify/polaris';

const MOCK_HISTORY = [
  {
    id: 'DumfTBBCpFnpNmHdQbw0',
    langs: 'English → Chinese',
    status: 'Succeeded',
    credits: 277,
    words: 217,
    complete: '100% (49/49)',
    by: 'Manual',
    createdAt: '3/15 10:37 PM',
    finishedAt: '3/15 10:37 PM'
  },
  {
    id: '2aAghWhrsNev1WFAxfg1',
    langs: 'English → Chinese',
    status: 'Succeeded',
    credits: 61,
    words: 1,
    complete: '100% (1/1)',
    by: 'Manual',
    createdAt: '3/15 10:36 PM',
    finishedAt: '3/15 10:36 PM'
  },
  {
    id: 'jU1TzHIPMkkrebG0L1u0',
    langs: 'English → Chinese',
    status: 'Succeeded',
    credits: 240,
    words: 180,
    complete: '100% (50/50)',
    by: 'Manual',
    createdAt: '3/15 9:42 PM',
    finishedAt: '3/15 9:42 PM'
  },
  {
    id: 'bN8MC70ZZsCoJJuI3Xt',
    langs: 'English → French',
    status: 'Succeeded',
    credits: 172,
    words: 56,
    complete: '100% (18/18)',
    by: 'Manual',
    createdAt: '3/15 9:07 PM',
    finishedAt: '3/15 9:07 PM'
  }
];

const TABS = [
  {id: 'translation', content: 'Translation'}
];

const STATUS_TONE = {
  Succeeded: 'success',
  Failed: 'critical',
  Pending: 'attention',
  Running: 'info'
};

function HistorySkeleton() {
  return (
    <SkeletonPage primaryAction>
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">
            <Card><SkeletonBodyText lines={6} /></Card>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </SkeletonPage>
  );
}

export default function History() {
  const [loading] = useState(false);
  const [selectedTab, setSelectedTab] = useState(0);

  if (loading) return <HistorySkeleton />;

  const resourceName = {singular: 'task', plural: 'tasks'};

  const headings = [
    {title: 'Task ID'},
    {title: 'Languages'},
    {title: 'Status'},
    {title: 'Credits'},
    {title: 'Words'},
    {title: 'Complete'},
    {title: 'Created By'},
    {title: 'Created At'},
    {title: 'Finished At'}
  ];

  const rows = MOCK_HISTORY.map((item, index) => (
    <IndexTable.Row id={item.id} key={item.id} position={index}>
      <IndexTable.Cell>
        <Text as="span" variant="bodySm" breakWord>
          <span title={item.id} style={{fontFamily: 'monospace', fontSize: '11px'}}>
            {item.id.length > 16 ? item.id.slice(0, 16) + '…' : item.id}
          </span>
        </Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodySm">{item.langs}</Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Badge tone={STATUS_TONE[item.status] || 'attention'}>
          ✅ {item.status}
        </Badge>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodySm">{item.credits}</Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodySm">{item.words}</Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodySm">{item.complete}</Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodySm">{item.by}</Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodySm">{item.createdAt}</Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodySm">{item.finishedAt}</Text>
      </IndexTable.Cell>
    </IndexTable.Row>
  ));

  return (
    <Page title="History">
      <BlockStack gap="400">
        <Tabs tabs={TABS} selected={selectedTab} onSelect={setSelectedTab} />
        <Card padding="0">
          <IndexTable
            resourceName={resourceName}
            itemCount={MOCK_HISTORY.length}
            headings={headings}
            selectable={false}
            pagination={{
              hasNext: false,
              hasPrevious: false,
              label: `1-${MOCK_HISTORY.length} / ${MOCK_HISTORY.length}`
            }}
          >
            {rows}
          </IndexTable>
        </Card>
      </BlockStack>
    </Page>
  );
}
