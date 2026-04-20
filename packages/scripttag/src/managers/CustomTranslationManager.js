export default class CustomTranslationManager {
  constructor(dictionary) {
    this.dictionary = {};
    const inputDictionary = dictionary || {};
    for (const key in inputDictionary) {
      if (Object.prototype.hasOwnProperty.call(inputDictionary, key)) {
        const normalizedKey = key.replace(/\s+/g, ' ').trim();
        this.dictionary[normalizedKey] = inputDictionary[key];
      }
    }
    this.keys = Object.keys(this.dictionary);
    this.observer = null;
    this.processNode = this.processNode.bind(this);
    this.translateTextNode = this.translateTextNode.bind(this);

    this.processedNodes = new WeakSet();
  }

  init() {
    if (this.keys.length === 0) {
      return;
    }

    this.processNode(document.body);

    // Mutation observer
    this.observer = new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach(node => {
            this.processNode(node);
          });
        } else if (mutation.type === 'characterData') {
          this.translateTextNode(mutation.target);
        }
      });
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  isIgnoredElement(element) {
    if (!element || !element.tagName) return false;
    const tagName = element.tagName.toUpperCase();
    return ['SCRIPT', 'STYLE', 'SVG', 'NOSCRIPT', 'TEXTAREA'].includes(tagName);
  }

  processNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.parentNode && this.isIgnoredElement(node.parentNode)) {
        return;
      }
      this.translateTextNode(node);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (this.isIgnoredElement(node)) {
        return;
      }

      const walker = document.createTreeWalker(
        node,
        NodeFilter.SHOW_TEXT,
        {
          acceptNode: (n) => {
            if (n.parentNode && this.isIgnoredElement(n.parentNode)) {
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          }
        },
        false
      );

      while (walker.nextNode()) {
        this.translateTextNode(walker.currentNode);
      }
    }
  }

  translateTextNode(textNode) {
    const text = textNode.nodeValue;
    if (!text) return;

    const trimmed = text.trim();
    if (!trimmed) return;

    // validate text node
    const normalized = trimmed.replace(/\s+/g, ' ');

    if (this.dictionary[normalized]) {
      if (this.processedNodes.has(textNode) && textNode.nodeValue.includes(this.dictionary[normalized])) {
        return;
      }
      // save space at the beginning and end of the original string
      const matchStartSpace = text.match(/^\s*/);
      const matchEndSpace = text.match(/\s*$/);

      let beforeSpace = '';
      if (matchStartSpace) {
        beforeSpace = matchStartSpace[0];
      }

      let afterSpace = '';
      if (matchEndSpace) {
        afterSpace = matchEndSpace[0];
      }

      const newValue = beforeSpace + this.dictionary[normalized] + afterSpace;
      if (textNode.nodeValue !== newValue) {
        this.processedNodes.add(textNode);
        textNode.nodeValue = newValue;
      }
    }
  }
}
