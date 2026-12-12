import '@testing-library/jest-dom';

// Recharts uses ResizeObserver to size responsive charts. jsdom has no layout,
// so a small no-op observer is enough to let components mount in tests.
if (!('ResizeObserver' in globalThis)) {
  class ResizeObserverMock {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: ResizeObserverMock,
  });
}
