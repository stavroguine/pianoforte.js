import { describe, expect, it, vi } from 'vitest';
import { Store, type AppState } from './store';

const base = { lang: 'fr', level: 'discovery', velocity: 64 } as unknown as AppState;

describe('Store', () => {
  it('merges patches and notifies selectors only when their slice changes', () => {
    const s = new Store(base);
    const level = vi.fn();
    const vel = vi.fn();
    s.select((x) => x.level, level, false);
    s.select((x) => x.velocity, vel, false);
    s.set({ velocity: 80 });
    expect(vel).toHaveBeenCalledWith(80, expect.objectContaining({ velocity: 80 }));
    expect(level).not.toHaveBeenCalled();
    expect(s.get().lang).toBe('fr');
  });

  it('ignores no-op patches and supports unsubscribe', () => {
    const s = new Store(base);
    const fn = vi.fn();
    const off = s.select((x) => x.velocity, fn);
    expect(fn).toHaveBeenCalledTimes(1);
    s.set({ velocity: 64 });
    expect(fn).toHaveBeenCalledTimes(1);
    off();
    s.set({ velocity: 10 });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
