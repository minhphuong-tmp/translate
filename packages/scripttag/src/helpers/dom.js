export function insertAfter(el, referenceNode) {
  referenceNode.parentNode.insertBefore(el, referenceNode.nextSibling);
}

export function insertBefore(el, referenceNode) {
  referenceNode.parentNode.insertBefore(el, referenceNode);
}

export function insertAsFirstChild(el, parent) {
  parent.insertBefore(el, parent.firstChild);
}

export function insertAsLastChild(el, parent) {
  parent.appendChild(el);
}

export function findTargetElement(position) {
  const positions = {
    'body-start': () => document.body.firstChild,
    'body-end': () => document.body.lastChild,
    'after-add-to-cart': () =>
      document.querySelector('form[action*="/cart/add"] button[type="submit"]') ||
      document.querySelector('[data-add-to-cart]') ||
      document.querySelector('.product-form__submit'),
    'before-add-to-cart': () =>
      document.querySelector('form[action*="/cart/add"]') || document.querySelector('[data-product-form]'),
    'product-description': () =>
      document.querySelector('.product-single__description') ||
      document.querySelector('[data-product-description]') ||
      document.querySelector('.product__description')
  };

  const finder = positions[position];
  return finder ? finder() : document.body.firstChild;
}

export function waitForElement(selector, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const el = document.querySelector(selector);
    if (el) { resolve(el); return; }

    const observer = new MutationObserver((mutations, obs) => {
      const el = document.querySelector(selector);
      if (el) { obs.disconnect(); resolve(el); }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Element ${selector} not found within ${timeout}ms`));
    }, timeout);
  });
}
