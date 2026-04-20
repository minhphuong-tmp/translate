import { BULK_OPERATION_NODE, BULK_RESULT_RESOLVE_RETRY_DELAYS_MS } from './constants';

export async function resolveBulkOperationResult(shopify, bulkOperationId, initial = {}) {
  const initialResultUrl = initial?.resultUrl || null;
  const initialErrorCode = initial?.errorCode || null;
  const initialStatus = normalizeStatus(initial?.status);
  const initialOperationType = initial?.operationType || null;

  let resolvedResult = {
    resultUrl: initialResultUrl,
    errorCode: initialErrorCode,
    status: initialStatus,
    operationType: initialOperationType,
    objectCount: null,
    fileSize: null
  };

  for (const delayMs of BULK_RESULT_RESOLVE_RETRY_DELAYS_MS) {
    if (delayMs > 0) {
      await wait(delayMs);
    }

    try {
      const result = await shopify.graphql(BULK_OPERATION_NODE, { id: bulkOperationId });
      const operation = result?.node;
      if (!operation) {
        continue;
      }

      resolvedResult = {
        resultUrl: operation.url || operation.partialDataUrl || resolvedResult.resultUrl,
        errorCode: operation.errorCode || resolvedResult.errorCode,
        status: normalizeStatus(operation.status) || resolvedResult.status,
        operationType: operation.type || resolvedResult.operationType,
        objectCount: parseUnsignedNumber(operation.objectCount),
        fileSize: parseUnsignedNumber(operation.fileSize)
      };

      if (hasResolvedBulkResult(resolvedResult)) {
        return resolvedResult;
      }
    } catch (error) {
      void error;
    }
  }

  return resolvedResult;
}

function hasResolvedBulkResult(resolvedResult) {
  return (
    !!resolvedResult.resultUrl
    || !!resolvedResult.errorCode
    || isTerminalStatus(resolvedResult.status)
  );
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isTerminalStatus(status) {
  const normalizedStatus = normalizeStatus(status);
  if (!normalizedStatus) return false;
  return (
    normalizedStatus === 'COMPLETED'
    || normalizedStatus === 'FAILED'
    || normalizedStatus === 'CANCELED'
    || normalizedStatus === 'EXPIRED'
  );
}

function normalizeStatus(status) {
  if (!status) return null;
  return String(status).trim().toUpperCase();
}

function parseUnsignedNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}
