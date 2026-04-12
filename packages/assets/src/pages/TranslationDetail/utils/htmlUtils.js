import React from 'react';

export const isHtmlStringContent = (contentString) => {
  if (!contentString) return false;
  return /<[a-z][\s\S]*>/i.test(contentString);
};

export const isVisuallyEmpty = (original) => {
  if (!original) return true;
  const stripped = original.replace(/<[^>]*>/g, '').trim();
  const hasVisibleMedia = /<img|<iframe|<video/i.test(original);
  return stripped === '' && !hasVisibleMedia;
};

export const renderTextWithHighlights = (text) => {
  if (!text) return null;
  const parts = text.split(/(\{\{[\s\S]*?\}\})/g);
  return parts.map((part, i) => {
    if (part.startsWith('{{') && part.endsWith('}}')) {
      const innerText = part.slice(2, -2);
      return (
        <span key={i} className="liquid-badge">
          {innerText}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
};

export const processHtmlOriginal = (original) => {
  if (!original) return '';
  return original
    .replace(/width:\s*[0-9]+px\s*;/gi, 'max-width: 100%;')
    .replace(/body\s*\{/gi, '.scoped-email-wrapper {')
    .replace(/\{%[\s\S]*?%\}/g, '')
    .replace(/(<[^>]*>)|(\{\{([\s\S]*?)\}\})/g, (match, tag, liquidVar, innerText) => {
      if (tag) return tag;
      return `<span class="liquid-badge html-badge">${innerText}</span>`;
    });
};
