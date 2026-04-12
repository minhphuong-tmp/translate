import App from './App';
import React from 'react';
import './styles/app.scss';
import { api } from './helpers';
import { StoreProvider } from '@assets/reducers/storeReducer';
import { collectActiveShopData } from '@assets/services/shopService';
import { createRoot } from 'react-dom/client';
import '@shopify/polaris/build/esm/styles.css';

(async () => {
  const response = await api('/shops');

  if (!response || !response.shop || !response.shopInfo) {
    console.error('Failed to load shop data (likely 401 Unauthorized or DB missing). Response:', response);
    return;
  }

  const { shop, shopInfo } = response;
  const [activeShop, user] = [
    collectActiveShopData({ shop, shopInfo }),
    { email: shop.email, displayName: shopInfo.shopOwner }
  ];
  // if (activeShop) {
  //   loadCrisp('WEBSITE_ID', shop.crispSessionToken);
  //   pushDataToCrisp({shopData: activeShop, user});
  // }

  const loading = document.getElementById('PreLoading');
  if (loading !== null) {
    loading.style.display = 'none';
  }

  const container = document.getElementById('app');
  const root = createRoot(container);
  root.render(
    <StoreProvider {...{ user, activeShop }}>
      <App />
    </StoreProvider>
  );
})();
