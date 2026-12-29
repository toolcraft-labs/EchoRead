import { describe, expect, it } from 'vitest';
import {
  detectLanguageSync,
  getLanguageInfo,
  pickBestSystemVoice,
} from '../src/shared/languages';
import type { SystemVoiceInfo } from '../src/shared/types';

describe('languages', () => {
  it('detects non-Latin scripts accurately', () => {
    expect(detectLanguageSync('आज का समाचार बहुत महत्वपूर्ण है। यह भारत में तकनीक पर आधारित है।')).toBe('hi');
    expect(detectLanguageSync('বাংলা ভাষায় এই নিবন্ধটি बहुत सुंदर। আজকের খবর।')).toBe('bn');
    expect(detectLanguageSync('வணக்கம், இது ஒரு தமிழ் கட்டுரை ஆகும்.')).toBe('ta');
    expect(detectLanguageSync('مرحبا بك في هذا المقال العربي الرائع اليوم.')).toBe('ar');
    expect(detectLanguageSync('こんにちは。これは日本語の記事です。')).toBe('ja');
    expect(detectLanguageSync('Привет! Это статья на русском языке.')).toBe('ru');
  });

  it('detects Latin-script languages using stopword heuristics even without htmlLang', () => {
    expect(
      detectLanguageSync('El desarrollo de la inteligencia artificial en el navegador es una gran ventaja para los usuarios.')
    ).toBe('es');
    expect(
      detectLanguageSync('Le développement de la lecture audio dans le navigateur est une solution pour les utilisateurs.')
    ).toBe('fr');
    expect(
      detectLanguageSync('Die Entwicklung von Audio im Browser ist eine gute Lösung für die Nutzer mit Datenschutz.')
    ).toBe('de');
    expect(
      detectLanguageSync('This is a great way for the users to read and listen to articles with your browser.', 'en-IN')
    ).toBe('en-IN');
  });

  it('ranks system voices preferring user choice, then exact locale + Google/Neural', () => {
    const voices: SystemVoiceInfo[] = [
      { voiceName: 'Basic Hindi', lang: 'hi-IN', remote: false },
      { voiceName: 'Google हिन्दी', lang: 'hi-IN', remote: true },
      { voiceName: 'Google español', lang: 'es-ES', remote: true },
      { voiceName: 'Microsoft Neerja Natural', lang: 'en-IN', remote: true },
    ];

    expect(pickBestSystemVoice(voices, 'hi-IN')?.voiceName).toBe('Google हिन्दी');
    expect(pickBestSystemVoice(voices, 'hi-IN', 'Basic Hindi')?.voiceName).toBe('Basic Hindi');
    expect(pickBestSystemVoice(voices, 'es')?.voiceName).toBe('Google español');
    expect(pickBestSystemVoice(voices, 'en-IN')?.voiceName).toBe('Microsoft Neerja Natural');
  });

  it('resolves language info metadata cleanly', () => {
    expect(getLanguageInfo('hi-IN').nativeName).toBe('हिन्दी');
    expect(getLanguageInfo('ar').rtl).toBe(true);
    expect(getLanguageInfo('en-IN').bcp47).toBe('en-IN');
  });
});
