import React from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';
import { AuthProvider } from './auth/AuthContext';

// Ensure browser globals exist in Node SSR environment
if (typeof globalThis.window === 'undefined') {
  globalThis.window = {
    location: { pathname: '/', search: '', hash: '' },
    history: { pushState: () => {}, replaceState: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    scrollTo: () => {},
    matchMedia: () => ({ matches: false }),
  };
  globalThis.document = {
    title: '',
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ setAttribute: () => {} }),
    body: { appendChild: () => {}, removeChild: () => {} },
  };
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  };
  globalThis.sessionStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  };
}

export function render(pageId) {
  return renderToString(
    <AuthProvider>
      <App initialPage={pageId} />
    </AuthProvider>
  );
}
