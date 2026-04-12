import {SettingsIcon} from '@shopify/polaris-icons';

const menuIcons = [];

export const getMenuIcon = url => menuIcons.find(x => x.destination === url)?.icon || SettingsIcon;
