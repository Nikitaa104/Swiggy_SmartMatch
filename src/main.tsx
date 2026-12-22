import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const isMetaMaskExtensionError = (message: string, source: string) =>
  (source.includes('chrome-extension://') || source.includes('nkbihfbeogaeaoehlefnkodbefgpgknn')) &&
  /Failed to connect to MetaMask/i.test(message);

const extractErrorInfo = (value: unknown): { message: string; stack: string } => {
  if (typeof value === 'string') {
    return { message: value, stack: '' };
  }
  if (value && typeof value === 'object') {
    const record = value as { message?: unknown; stack?: unknown };
    const message =
      typeof record.message === 'string' ? record.message : String(value);
    const stack = typeof record.stack === 'string' ? record.stack : '';
    return { message, stack };
  }
  return { message: '', stack: '' };
};

window.addEventListener(
  'unhandledrejection',
  (event) => {
    const { message, stack } = extractErrorInfo(event.reason);
    if (isMetaMaskExtensionError(message, stack)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

window.addEventListener(
  'error',
  (event) => {
    const extracted = extractErrorInfo(event.error);
    const message = event.message || extracted.message;
    const source = event.filename || extracted.stack;
    if (isMetaMaskExtensionError(message, source)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

createRoot(document.getElementById('root')!).render(<App />);

