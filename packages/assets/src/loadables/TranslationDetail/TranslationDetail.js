import React from 'react';

const TranslationDetailLoadable = React.lazy(() =>
  import('../../pages/TranslationDetail/TranslationDetail')
);

export default TranslationDetailLoadable;
