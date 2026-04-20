import React from 'react';
import { buildFlagImg } from '@assets/helpers/utils/buildFlagImg';
import { FLAG_VARIANTS } from '@assets/const/flagVariants';

export default function LocaleFlag({
  locale,
  countryCode,
  altText = 'Flag',
  variant = 'default',
  width,
  height,
  cdnWidth,
  borderRadius,
  htmlWidth,
  htmlHeight,
  withSrcSet,
  srcSetWidth,
  style
}) {
  const preset = FLAG_VARIANTS[variant] || FLAG_VARIANTS.default;
  const mergedStyle = { ...(preset.style || {}), ...(style || {}) };

  return buildFlagImg({
    locale,
    countryCode,
    altText,
    width: width === undefined ? preset.width : width,
    height: height === undefined ? preset.height : height,
    cdnWidth: cdnWidth === undefined ? preset.cdnWidth : cdnWidth,
    borderRadius: borderRadius === undefined ? preset.borderRadius : borderRadius,
    htmlWidth: htmlWidth === undefined ? preset.htmlWidth : htmlWidth,
    htmlHeight: htmlHeight === undefined ? preset.htmlHeight : htmlHeight,
    withSrcSet: withSrcSet === undefined ? preset.withSrcSet : withSrcSet,
    srcSetWidth,
    style: mergedStyle
  });
}
