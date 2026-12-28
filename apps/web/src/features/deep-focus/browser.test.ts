import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';

import { enterFullscreen, exitFullscreen, resetFullscreenKept, userIsPresent } from './browser';

let fullscreenElement: Element | null = null;
let requestFullscreen: Mock<() => Promise<void>>;

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  fullscreenElement = null;
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    get: () => fullscreenElement,
  });
  Object.defineProperty(document, 'exitFullscreen', {
    configurable: true,
    value: () => {
      fullscreenElement = null;
      return Promise.resolve();
    },
  });
  requestFullscreen = vi.fn((): Promise<void> => {
    fullscreenElement = document.documentElement;
    return Promise.resolve();
  });
  Object.defineProperty(document.documentElement, 'requestFullscreen', {
    configurable: true,
    value: requestFullscreen,
  });
});

afterEach(() => {
  resetFullscreenKept();
  vi.restoreAllMocks();
});

describe('userIsPresent and full screen', () => {
  it('treats leaving a granted full screen as away', async () => {
    enterFullscreen();
    await flush();
    expect(userIsPresent()).toBe(true);

    fullscreenElement = null; // the user pressed Esc
    expect(userIsPresent()).toBe(false);
  });

  it('keeps the user present when the browser refuses full screen', async () => {
    requestFullscreen.mockImplementation(() => Promise.reject(new Error('denied')));
    enterFullscreen();
    await flush();

    expect(userIsPresent()).toBe(true);
  });

  it('does not require full screen before it was asked for (e.g. after a reload)', () => {
    expect(userIsPresent()).toBe(true);
  });

  it('stops requiring full screen once the session leaves it on purpose', async () => {
    enterFullscreen();
    await flush();
    exitFullscreen();

    expect(userIsPresent()).toBe(true);
  });

  it('still needs the window focused', () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    expect(userIsPresent()).toBe(false);
  });
});
