import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/base.css';
import './styles/map.css';
import './styles/panel.css';
import './styles/shell.css';
import './styles/requests.css';
import './styles/chat.css';
import './styles/team.css';

createRoot(document.getElementById('fm')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
