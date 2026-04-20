const DEFAULT_FLAG_VARIANT = Object.freeze({});

const TABLE_FLAG_VARIANT = Object.freeze({
  width: '32px',
  height: '24px',
  cdnWidth: 'w80',
  borderRadius: '4px'
});

const COMPACT_FLAG_VARIANT = Object.freeze({
  cdnWidth: 'w20',
  withSrcSet: true,
  htmlWidth: 20,
  htmlHeight: 15,
  width: null,
  height: null,
  style: Object.freeze({ display: 'block', flexShrink: 0, border: 'none' })
});

export const FLAG_VARIANTS = Object.freeze({
  default: DEFAULT_FLAG_VARIANT,
  table: TABLE_FLAG_VARIANT,
  compact: COMPACT_FLAG_VARIANT
});
