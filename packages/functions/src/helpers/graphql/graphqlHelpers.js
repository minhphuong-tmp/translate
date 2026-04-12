import {readFileSync} from 'fs';

/**
 * Load a GraphQL operation from a .graphql file.
 *
 * When a file contains multiple named operations (query/mutation),
 * pass the `operationName` to extract just that operation block.
 * Falls back to returning the full file content when no name is given.
 *
 * @param {string} path           - Relative path under ./src/graphql, e.g. '/shopLocale.graphql'
 * @param {string} [operationName] - Optional operation name to extract, e.g. 'ShopLocales'
 * @returns {string}
 */
export function loadGraphQL(path, operationName) {
  const content = readFileSync('./src/graphql' + path, 'utf8');
  if (!operationName) return content;

  // Match `query|mutation OperationName` block (handles nested braces)
  const regex = new RegExp(
    `((?:query|mutation)\\s+${operationName}\\b[\\s\\S]*?)(?=\\n\\s*(?:query|mutation)\\s+\\w|$)`,
    'g'
  );
  const match = regex.exec(content);
  if (!match) {
    throw new Error(`[loadGraphQL] Operation "${operationName}" not found in ${path}`);
  }
  return match[1].trim();
}
