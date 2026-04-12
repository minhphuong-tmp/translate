export default class DisplayManager {
  constructor(locales) {
    this.locales = locales;
  }

  createContainer() {
    const container = document.createElement('div');
    container.id = 'avada-widget';
    container.className = 'avada-widget-container';
    return container;
  }

  mount(container) {
    document.body.appendChild(container);
  }
}
