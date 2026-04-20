import React, {useRef} from 'react';
import PropTypes from 'prop-types';
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  EmptyState,
  InlineStack,
  SkeletonBodyText,
  SkeletonDisplayText,
  Spinner,
  TextContainer,
  TextField,
  Text
} from '@shopify/polaris';
import usePaginate from '@assets/hooks/api/usePaginate';
import SheetBody from '@assets/components/Sheet/SheetBody';
import SheetHeader from '@assets/components/Sheet/SheetHeader';
import {SearchIcon} from '@shopify/polaris-icons';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import {formatDateOnly} from '@assets/helpers/utils/formatFullTime';
import useInput from '@assets/hooks/form/useInput';

const CATEGORY_UPDATE_ID = 445;
const APP_NEWS_URL = 'https://blog.avada.io/resources';
const DEFAULT_SEARCH = {openSearch: false, searchValue: ''};

/**
 * @param closeSheet
 * @returns {JSX.Element}
 * @constructor
 */
export default function AppNewsSheet({closeSheet}) {
  const lastSearchValue = useRef('');
  const [actions, handleActionsChange, setActions] = useInput(DEFAULT_SEARCH);
  const {data, pageInfo, fetched, loading, nextPage, onQueryChange, onQueriesChange} = usePaginate({
    url: '/appNews',
    defaultLimit: 2,
    defaultSort: 'published_at:desc',
    initQueries: {categories: CATEGORY_UPDATE_ID},
    keepPreviousData: true
  });

  const category = item => item.categories.find(cate => cate.id === CATEGORY_UPDATE_ID);

  const loadMoreOnScroll = async () => {
    if (!loading && fetched && pageInfo.hasNext) await nextPage();
  };

  const prepareUrl = item => `${APP_NEWS_URL}/${item.slug}.html`;

  const onSearch = () => {
    lastSearchValue.current = actions.searchValue;
    onQueriesChange({page: 1, searchKey: actions.searchValue}, true);
  };

  const toggleSearch = () => {
    // if search is closed, open search input
    if (!actions.openSearch) {
      handleActionsChange('openSearch', true);
      return;
    }
    // else close search input
    if (lastSearchValue.current) {
      // reload list with no search params
      onQueryChange('searchKey', '', true);
    }
    // reset search state to default
    setActions(DEFAULT_SEARCH);
    lastSearchValue.current = '';
  };

  return (
    <>
      <SheetHeader handleClose={closeSheet} loading={loading}>
        <InlineStack align="center" blockAlign="center">
          <Box width="100%">
            {actions.openSearch ? (
              <Box as="div" onKeyDown={event => event.key === 'Enter' && onSearch()}>
                <TextField
                  label=""
                  autoFocus
                  value={actions.searchValue}
                  placeholder="Search by title"
                  onChange={val => handleActionsChange('searchValue', val)}
                  suffix={
                    loading && (
                      <Box paddingBlockStart="100">
                        <Spinner size="small" />
                      </Box>
                    )
                  }
                  autoComplete="off"
                />
              </Box>
            ) : (
              <Text variant="headingLg" as="p">
                {"What's new on Avada"}
              </Text>
            )}
          </Box>
        </InlineStack>
        {!actions.openSearch && loading && (
          <Box paddingBlockStart="100">
            <Spinner size="small" />
          </Box>
        )}
        <Box paddingInlineEnd="400" />
        <Button
          icon={SearchIcon}
          disabled={loading}
          onClick={() => toggleSearch()}
          variant="plain"
        />
        <Box paddingInlineEnd="400" />
      </SheetHeader>
      <SheetBody
        footer={false}
        loading={loading}
        darkBackground={true}
        classNames={['Avada-Sheet__AppNews']}
        onScrolledToBottom={() => loadMoreOnScroll()}
      >
        <BlockStack gap="400">
          {!fetched && <AppNewsSkeleton loop={2} />}
          {data.map((item, index) => (
            <Card key={index}>
              <Box padding="400">
                <InlineStack align="center" gap="200">
                  <Badge tone="success">{category(item).title}</Badge>
                  <Text variant="bodyMd" as="span" tone="subdued">
                    {formatDateOnly(item.updated_at)}
                  </Text>
                </InlineStack>
                <Box paddingBlockEnd="400" />
                <Button
                  url={prepareUrl(item)}
                  removeUnderline
                  external
                  textAlign="left"
                  variant="plain"
                >
                  <Text variant="headingXl" as="p">
                    <Text variant="bodyMd" as="span" fontWeight="semibold">
                      {item.title}
                    </Text>
                  </Text>
                </Button>
                <ReactMarkdown
                  className="prose"
                  rehypePlugins={[rehypeRaw]}
                  remarkPlugins={[remarkGfm]}
                >
                  {item.content}
                </ReactMarkdown>
              </Box>
            </Card>
          ))}
          {fetched && pageInfo.hasNext && <AppNewsSkeleton />}
          {fetched && data.length === 0 && (
            <EmptyState heading="No results found" image="">
              Try changing the filters or search term
            </EmptyState>
          )}
        </BlockStack>
      </SheetBody>
    </>
  );
}

AppNewsSheet.propTypes = {
  closeSheet: PropTypes.func
};

const AppNewsSkeleton = ({loop = 1}) => {
  return Array.from(Array(loop)).map((value, key) => (
    <Card key={key}>
      <Box padding="400">
        <TextContainer>
          <SkeletonDisplayText size="small" />
          <SkeletonBodyText lines={6} />
        </TextContainer>
      </Box>
    </Card>
  ));
};
