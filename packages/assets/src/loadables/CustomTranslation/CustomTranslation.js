import React from 'react';

const CustomTranslationLoadable = React.lazy(() =>
  import('../../pages/CustomTranslation/CustomTranslation')
);

export default CustomTranslationLoadable;
