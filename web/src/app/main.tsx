import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/map.css';

createRoot(document.getElementById('fm')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
