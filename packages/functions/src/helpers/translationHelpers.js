/**
 * Splits an array into smaller sub-arrays (chunks) of a given size.
 * Used to batch concurrent API calls and stay within rate limits.
 * @param {Array}  arr  - The source array to split
 * @param {number} size - Maximum number of items per chunk
 * @returns {Array[]} Array of chunk arrays
 */
export function chunkArray(arr, size) {
  return Array.from({ length: Math.ceil(arr.length / size) }, (v, i) =>
    arr.slice(i * size, i * size + size)
  );
}
