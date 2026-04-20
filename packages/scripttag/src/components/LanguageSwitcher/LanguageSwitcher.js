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

  normalizeLocaleCode = (locale) => {
    const normalized = String(locale || '').trim().toLowerCase();
    const aliases = {
      kr: 'ko',
      no: 'nb'
    };

    return aliases[normalized] || normalized;
  }

  submitLocalizationForm = (locale, returnTo) => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/localization';
    form.enctype = 'multipart/form-data';
    form.style.display = 'none';

    const formTypeInput = document.createElement('input');
    formTypeInput.type = 'hidden';
    formTypeInput.name = 'form_type';
    formTypeInput.value = 'localization';
    form.appendChild(formTypeInput);

    const utf8Input = document.createElement('input');
    utf8Input.type = 'hidden';
    utf8Input.name = 'utf8';
    utf8Input.value = '✓';
    form.appendChild(utf8Input);

    const methodInput = document.createElement('input');
    methodInput.type = 'hidden';
    methodInput.name = '_method';
    methodInput.value = 'put';
    form.appendChild(methodInput);

    const localeInput = document.createElement('input');
    localeInput.type = 'hidden';
    localeInput.name = 'locale_code';
    localeInput.value = locale;
    form.appendChild(localeInput);

    const returnToInput = document.createElement('input');
    returnToInput.type = 'hidden';
    returnToInput.name = 'return_to';
    returnToInput.value = returnTo;
    form.appendChild(returnToInput);

    document.body.appendChild(form);
    form.submit();
  }

  handleSelect = (localeObj) => {
    const { primary } = localeObj;
    const rawLocale = localeObj?.locale;
    if (!rawLocale) return;

    const locale = this.normalizeLocaleCode(rawLocale);
    const { locales } = this.props;
    const hasLocale = Array.isArray(locales) && locales.some(item => item.locale === locale);
    if (!hasLocale) {
      console.warn(`[AVADA Translate] Locale ${locale} is not available in published locales.`);
      return;
    }

    const returnTo = window.location.pathname + window.location.search;
    this.submitLocalizationForm(locale, returnTo);

    // Fallback path-based redirect for themes/stores that don't support /localization.
    let currentPath = window.location.pathname;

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

    window.setTimeout(() => {
      window.location.href = newPath + window.location.search;
    }, 1200);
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
