import {h, Component} from 'preact';
import './LanguageSwitcher.css';

export default class LanguageSwitcher extends Component {
  constructor(props) {
    super(props);
    this.state = { isOpen: false };
    this.currentLocaleCode = window.Shopify?.locale || 'en';
  }

  toggleDropdown = () => {
    this.setState(prevState => ({isOpen: !prevState.isOpen}));
  }

  handleSelect = (localeObj) => {
    const { primary, locale } = localeObj;
    let currentPath = window.location.pathname;
    const { locales } = this.props;

    if (locales) {
      const nonPrimaryLocales = locales.filter(l => !l.primary).map(l => l.locale);
      for (const locCode of nonPrimaryLocales) {
        const prefixMatch = new RegExp(`^/${locCode}(/|$)`, 'i');
        if (currentPath.match(prefixMatch)) {
          currentPath = currentPath.substring(locCode.length + 1) || '/';
          if (!currentPath.startsWith('/')) currentPath = '/' + currentPath;
          break; 
        }
      }
    }

    let newPath = currentPath;
    if (!primary) {
      newPath = `/${locale}${currentPath === '/' ? '' : currentPath}`;
    }

    window.location.href = newPath + window.location.search;
  }

  render({ locales }, { isOpen }) {
    if (!locales || locales.length === 0) return null;

    const activeLocaleObj = locales.find(l => l.locale === this.currentLocaleCode)
      || locales.find(l => l.primary)
      || locales[0];

    return (
      <div className="avada-lang-switcher">
        <div className={`avada-lang-dropdown ${isOpen ? 'is-open' : ''}`}>
          {locales.map(loc => (
            <div
              key={loc.locale}
              className={`avada-lang-option ${loc.locale === activeLocaleObj.locale ? 'is-active' : ''}`}
              onClick={() => this.handleSelect(loc)}
            >
              <span className="avada-lang-code-small" style={{fontWeight: 'bold', marginRight: '8px'}}>{loc.locale.toUpperCase()}</span>
              <span className="avada-lang-name">{loc.name}</span>
            </div>
          ))}
        </div>

        <button className="avada-lang-btn" onClick={this.toggleDropdown}>
          <span className="avada-lang-code">{activeLocaleObj.locale.toUpperCase()}</span>
        </button>
      </div>
    );
  }
}
