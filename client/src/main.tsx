import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { ApiError } from './lib/api';
import { prefetchHome } from './lib/useApi';
import { SeasonProvider } from './lib/useSeason';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry twice, but never on 4xx: those won't fix themselves.
      retry: (count, err) => count < 2 && !(err instanceof ApiError && err.status >= 400 && err.status < 500),
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

prefetchHome(queryClient, window.location.pathname);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <SeasonProvider>
            <App />
          </SeasonProvider>
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
);
