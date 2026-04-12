export const navigationLinks = [
  {
    label: 'Custom Translation',
    destination: '/custom-translation'
  }
].map(item => ({
  ...item,
  destination: '/embed' + item.destination
}));
