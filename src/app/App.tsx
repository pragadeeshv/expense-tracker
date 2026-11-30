import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import Providers from './providers';
import AppInit from './AppInit';

export default function App() {
  return (
    <Providers>
      <AppInit>
        <RouterProvider router={router} />
      </AppInit>
    </Providers>
  );
}
