import { loadGraphQL } from '@functions/helpers/graphql/graphqlHelpers';
import appConfig from '@functions/config/app';
import { RESOURCE_TYPE_MAP } from '@functions/const/translationConstants';

export const BULK_QUERY_MUTATION = loadGraphQL('/bulkTranslations.graphql', 'BulkOperationRunQuery');
export const BULK_MUTATION_RUN = loadGraphQL('/bulkTranslations.graphql', 'BulkOperationRunMutation');
export const STAGED_UPLOADS_CREATE = loadGraphQL('/bulkTranslations.graphql', 'StagedUploadsCreate');
export const BULK_RESOURCE_TEMPLATE = loadGraphQL('/bulkTranslations.graphql', 'BulkTranslatableResourcesTemplate');
export const BULK_OPERATION_NODE = loadGraphQL('/bulkTranslations.graphql', 'BulkOperationNode');

export const BULK_RESULT_RESOLVE_RETRY_DELAYS_MS = [0, 300, 700, 1500, 3000, 5000];
export const MAX_CONCURRENT_BULK_OPERATIONS = appConfig.shopifyBulkConcurrency;
export const ALL_RESOURCE_TYPES = Object.keys(RESOURCE_TYPE_MAP);
