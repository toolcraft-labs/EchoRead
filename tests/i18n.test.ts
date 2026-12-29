import { describe, expect, it } from 'vitest';
import {
  getAllLocaleKeys,
  getSupportedResolvedLocales,
  isRtlLocale,
  resolveUiLocale,
  t,
} from '../src/shared/i18n';

describe('i18n', () => {
  it('provides non-empty translations for every key across all supported locales', () => {
    const locales = getSupportedResolvedLocales();
    const keys = getAllLocaleKeys();
    expect(locales).toEqual(['en', 'hi', 'es', 'fr', 'de', 'pt', 'ja', 'ar']);

    for (const locale of locales) {
      for (const key of keys) {
        const val = t(locale, key);
        expect(val.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('marks Arabic as RTL and other locales as LTR', () => {
    expect(isRtlLocale('ar')).toBe(true);
    expect(isRtlLocale('en')).toBe(false);
    expect(isRtlLocale('hi')).toBe(false);
  });

  it('resolves explicit locale settings directly', () => {
    expect(resolveUiLocale('hi')).toBe('hi');
    expect(resolveUiLocale('es')).toBe('es');
    expect(resolveUiLocale('ja')).toBe('ja');
  });
});
