import {h, Component} from 'preact';
import './LanguageSwitcher.css';

const localeFlags = {
  'zh-CN': '🇨🇳', 'zh-TW': '🇹🇼', 'ja': '🇯🇵', 'ko': '🇰🇷',
  'fr': '🇫🇷', 'de': '🇩🇪', 'es': '🇪🇸', 'it': '🇮🇹',
  'pt': '🇵🇹', 'pt-BR': '🇧🇷', 'ru': '🇷🇺', 'ar': '🇸🇦',
  'vi': '🇻🇳', 'th': '🇹🇭', 'id': '🇮🇩', 'nl': '🇳🇱',
  'pl': '🇵🇱', 'sv': '🇸🇪', 'da': '🇩🇰', 'fi': '🇫🇮',
  'nb': '🇳🇴', 'cs': '🇨🇿', 'tr': '🇹🇷'
};

export default class LanguageSwitcher extends Component {
  constructor(props) {
    super(props);
    this.state = {
      isOpen: false
    };
    
    // Fallback current locale mapping if window.Shopify.locale is missing
    this.currentLocaleCode = window.Shopify?.locale || 'en';
  }

  toggleDropdown = () => {
    this.setState(prevState => ({isOpen: !prevState.isOpen}));
  }

  handleSelect = (localeObj) => {
    const { primary, locale } = localeObj;
    let currentPath = window.location.pathname;
    const currentLoc = window.Shopify?.locale || 'en';
    
    // Remove the current locale prefix if it exists (e.g., /fr/products -> /products)
    // Shopify native locales format is 2-letter usually, but could be exactly like currentLoc
    if (currentLoc !== 'en' && currentPath.startsWith(`/${currentLoc}`)) {
      currentPath = currentPath.substring(currentLoc.length + 1) || '/';
      if (!currentPath.startsWith('/')) {
        currentPath = '/' + currentPath;
      }
    }
    
    // Construct new path
    let newPath = currentPath;
    if (!primary) {
      newPath = `/${locale}${currentPath === '/' ? '' : currentPath}`;
    }
    
    // Redirect
    window.location.href = newPath + window.location.search;
  }

  render({ locales }, { isOpen }) {
    if (!locales || locales.length === 0) return null;

    // Find active locale obj based on Shopify's locale
    const activeLocaleObj = locales.find(l => l.locale === this.currentLocaleCode) || locales.find(l => l.primary) || locales[0];

    return (
      <div className="avada-lang-switcher">
        <div className={`avada-lang-dropdown ${isOpen ? 'is-open' : ''}`}>
          {locales.map(loc => (
            <div 
              key={loc.locale} 
              className={`avada-lang-option ${loc.locale === activeLocaleObj.locale ? 'is-active' : ''}`}
              onClick={() => this.handleSelect(loc)}
            >
              <span className="avada-lang-flag">{localeFlags[loc.locale] || '🌐'}</span>
              <span className="avada-lang-name">{loc.name}</span>
            </div>
          ))}
        </div>
        
        <button className="avada-lang-btn" onClick={this.toggleDropdown}>
          <span className="avada-lang-flag">{localeFlags[activeLocaleObj.locale] || '🌐'}</span>
          <span className="avada-lang-code">{activeLocaleObj.locale.toUpperCase()}</span>
        </button>
      </div>
    );
  }
}
