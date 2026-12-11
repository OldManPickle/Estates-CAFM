import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { migrateLegacyLocalStorageToJamCollege } from './utils/storageMigration';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

migrateLegacyLocalStorageToJamCollege();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
