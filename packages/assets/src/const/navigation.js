export const navigationLinks = [
  {
    label: 'Custom Translation',
    destination: '/custom-translation'
  },
  {
    label: 'History',
    destination: '/history'
  },
  {
    label: 'Settings',
    destination: '/settings'
  }
].map(item => ({
  ...item,
  destination: '/embed' + item.destination
}));
