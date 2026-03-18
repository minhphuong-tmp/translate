import {SettingsIcon, GlobeIcon, ClockIcon} from '@shopify/polaris-icons';

const menuIcons = [
  {
    icon: GlobeIcon,
    destination: '/embed/language'
  },
  {
    icon: ClockIcon,
    destination: '/embed/history'
  },
  {
    icon: SettingsIcon,
    destination: '/embed/settings'
  }
];

export const getMenuIcon = url => menuIcons.find(x => x.destination === url)?.icon || SettingsIcon;
