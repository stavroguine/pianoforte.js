import { describe, expect, it, vi } from 'vitest';
import { getLang, num, onLangChange, setLang, t, tr } from './index';

describe('i18n', () => {
  it('switches language and notifies listeners', () => {
    const fn = vi.fn();
    const off = onLangChange(fn);
    setLang('en');
    expect(getLang()).toBe('en');
    expect(fn).toHaveBeenCalledWith('en');
    expect(tr({ fr: 'touche', en: 'key' })).toBe('key');
    off();
    setLang('fr');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(tr({ fr: 'touche', en: 'key' })).toBe('touche');
  });

  it('fills placeholders and formats numbers per language', () => {
    setLang('en');
    expect(t('lessonStep', { n: 2, total: 5 })).toBe('Step 2 / 5');
    expect(num(1.5, 2)).toBe('1.50');
    setLang('fr');
    expect(num(1.5, 2)).toBe('1,50');
    expect(num(Number.NaN)).toBe('—');
  });
});
