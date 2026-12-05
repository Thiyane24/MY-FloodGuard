import assert from 'node:assert/strict';
import test from 'node:test';
import { ensureWavBytes, isRiffWav, matchDeviceVoice, prepareTextForTts } from './ttsUtils';

test('matchDeviceVoice never falls back to English voices for Tamil', () => {
  const englishOnlyVoices = [
    { name: 'Microsoft David - English (United States)', lang: 'en-US' },
    { name: 'Google US English', lang: 'en-US' },
    { name: 'Daniel', lang: 'en-GB' },
  ];

  const picked = matchDeviceVoice(englishOnlyVoices, 'ta', ['ta-IN', 'ta-MY', 'ta-SG', 'ta']);
  assert.equal(picked.voice, null);
  assert.equal(picked.isExact, false);
  assert.equal(picked.targetLocale, 'ta-IN');
});

test('matchDeviceVoice picks native Tamil voice when installed', () => {
  const voices = [
    { name: 'Microsoft David', lang: 'en-US' },
    { name: 'Microsoft Valluvar - Tamil (India)', lang: 'ta_IN' },
  ];

  const picked = matchDeviceVoice(voices, 'ta', ['ta-IN', 'ta-MY', 'ta-SG', 'ta']);
  assert.equal(picked.voice?.name, 'Microsoft Valluvar - Tamil (India)');
  assert.equal(picked.isExact, true);
});

test('prepareTextForTts transliterates Latin units and acronyms cleanly for Tamil speech', () => {
  const input =
    'Amaran கடுமையான எச்சரிக்கை: Sungai Klang @ Jambatan Sulaiman நீர்மட்டம் 29.80m ஆகும். JPS மற்றும் MERS 999.';
  const out = prepareTextForTts(input, 'ta');
  assert.match(out, /29\.80 மீட்டர்/);
  assert.match(out, /சுங்கை கிள்ளான்/);
  assert.match(out, /ஜம்பாத்தான் சுலைமான்/);
  assert.match(out, /அருகே/);
  assert.match(out, /ஜே\.பி\.எஸ்/);
  assert.match(out, /மெர்ஸ் 999/);
  assert.doesNotMatch(out, /@/);
});

test('ensureWavBytes leaves valid RIFF WAV untouched and wraps raw L16 PCM', () => {
  const pcm = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
  const wrapped = ensureWavBytes(pcm, 'audio/l16;rate=24000');
  assert.equal(wrapped.length, 44 + pcm.length);
  assert.equal(isRiffWav(wrapped), true);

  // Calling ensureWavBytes again on a valid WAV must NOT double-wrap
  const untouched = ensureWavBytes(wrapped, 'audio/wav');
  assert.equal(untouched.length, wrapped.length);
  assert.strictEqual(untouched, wrapped);
});
