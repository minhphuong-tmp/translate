import React from 'react';
import { getLocaleCountryCode } from '../../const/locales';

/**
 * Builds a flag image element for a given country code or locale.
 *
 * @param {Object} props
 * @param {string} [props.locale] - The BCP-47 locale (e.g. 'vi', 'zh-CN'). Will automatically resolve country code.
 * @param {string} [props.countryCode] - The 2-letter ISO country code. Overrides locale if both provided.
 * @param {string} props.altText - Text for the image alt attribute.
 * @param {string} [props.width='24px'] - CSS width string.
 * @param {string} [props.height='16px'] - CSS height string.
 * @param {string} [props.cdnWidth='w40'] - flagcdn folder size (e.g. 'w40', 'w80').
 * @param {string} [props.borderRadius='2px'] - CSS border-radius string.
 * @returns {JSX.Element|null} The img element or null.
 */
export const buildFlagImg = ({
  locale,
  countryCode,
  altText,
  width = '24px',
  height = '16px',
  cdnWidth = 'w40',
  borderRadius = '2px',
  htmlWidth,
  htmlHeight,
  withSrcSet = false,
  srcSetWidth,
  style = {}
}) => {
  const finalCountryCode = countryCode || (locale ? getLocaleCountryCode(locale) : null);
  if (!finalCountryCode) return null;
  
  const flagUrl = `https://flagcdn.com/${cdnWidth}/${finalCountryCode}.png`;
  
  let computedSrcSet = undefined;
  if (withSrcSet) {
    const defaultSrcSetWidth = cdnWidth === 'w20' ? 'w40' : cdnWidth === 'w40' ? 'w80' : 'w160';
    const finalSrcSetWidth = srcSetWidth || defaultSrcSetWidth;
    computedSrcSet = `https://flagcdn.com/${finalSrcSetWidth}/${finalCountryCode}.png 2x`;
  }
  
  return (
    <img
      src={flagUrl}
      srcSet={computedSrcSet}
      width={htmlWidth}
      height={htmlHeight}
      alt={altText || 'Flag'}
      style={{
        ...(width && { width }),
        ...(height && { height }),
        objectFit: 'cover',
        borderRadius,
        border: style.border !== undefined ? style.border : '1px solid var(--p-color-border-subdued)',
        ...style
      }}
    />
  );
};
