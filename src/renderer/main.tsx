import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { MiniApp } from './mini/MiniApp';
import { t } from './i18n';
import './styles.css';

document.title = t('app.title');

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Thiếu phần tử #root');

createRoot(rootElement).render(<StrictMode>{window.location.hash === '#mini' ? <MiniApp /> : <App />}</StrictMode>);
