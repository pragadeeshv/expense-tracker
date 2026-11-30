import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import Providers from './providers';
import AppInit from './AppInit';
import ErrorBoundary from '../components/feedback/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <Providers>
        <AppInit>
          <RouterProvider router={router} />
        </AppInit>
      </Providers>
    </ErrorBoundary>
  );
}
