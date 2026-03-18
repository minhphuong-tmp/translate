import React, {Suspense} from 'react';
import {Route, Switch} from 'react-router-dom';
import Home from '@assets/loadables/Home/Home';
import NotFound from '@assets/loadables/NotFound/NotFound';
import Settings from '@assets/loadables/Settings/Settings';
import History from '@assets/loadables/History/History';
import Language from '@assets/loadables/Language/Language';
import CustomTranslation from '@assets/loadables/CustomTranslation/CustomTranslation';
import {routePrefix} from '@assets/config/app';
import Loading from '@assets/components/Loading';

// eslint-disable-next-line react/prop-types
const Routes = ({prefix = routePrefix}) => (
  <Suspense fallback={<Loading />}>
    <Switch>
      <Route exact path={prefix ? prefix : '/'} component={Home} />
      <Route exact path={prefix + '/language'} component={Language} />
      <Route exact path={prefix + '/history'} component={History} />
      <Route exact path={prefix + '/custom-translation'} component={CustomTranslation} />
      <Route exact path={prefix + '/settings'} component={Settings} />
      <Route path="*" component={NotFound} />
    </Switch>
  </Suspense>
);

export default Routes;
