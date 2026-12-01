/// <reference types="node" />
import '@testing-library/jest-dom';
import { TextDecoder, TextEncoder } from 'util';

// React Router 7 needs TextEncoder/TextDecoder, which jsdom does not provide
Object.assign(globalThis, { TextEncoder, TextDecoder });

// jsdom lacks ResizeObserver, which MUI and Recharts' ResponsiveContainer use
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

beforeEach(() => {
  localStorage.clear();
});
