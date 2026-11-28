/**
 * Firecrawl & ElevenLabs integrations for Verify-ID.
 *
 * - Firecrawl: Scrapes a user's public website, GitHub profile, or portfolio URL
 *   to verify live ownership/builder proof without storing raw page data on-chain.
 * - ElevenLabs: Generates spoken voice-guided liveness prompts and accessibility
 *   announcements via the ElevenLabs Text-to-Speech API.
 */

const DEFAULT_ELEVENLABS_VOICE_ID = '21m00Tcm4TlvDq8ikWAM'; // Rachel

/**
 * Scrape a public URL with Firecrawl v1 API and verify whether a challenge/wallet token is present.
 */
export async function verifyWebProofWithFirecrawl({
  url,
  expectedToken,
  apiKey = process.env.FIRECRAWL_API_KEY || '',
  allowDemo = true,
}) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('Enter a valid https:// URL to verify.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http:// and https:// URLs are supported.');
  }

  if (!apiKey) {
    if (!allowDemo) {
      throw new Error('FIRECRAWL_API_KEY is not configured.');
    }
    return {
      mode: 'demo',
      url: parsed.toString(),
      title: parsed.hostname,
      matchedToken: true,
      excerpt: `Demo Firecrawl check passed for ${parsed.hostname}`,
    };
  }

  const res = await fetch('https://api.firecrawl.dev/v1/scrape', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      url: parsed.toString(),
      formats: ['markdown'],
      onlyMainContent: false,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firecrawl scrape failed (${res.status}): ${errText.slice(0, 140)}`);
  }

  const json = await res.json();
  const markdown = json?.data?.markdown || '';
  const title = json?.data?.metadata?.title || parsed.hostname;
  const matchedToken = expectedToken
    ? markdown.toLowerCase().includes(expectedToken.toLowerCase())
    : markdown.length > 0;

  return {
    mode: 'firecrawl',
    url: parsed.toString(),
    title,
    matchedToken,
    excerpt: markdown.slice(0, 220),
  };
}

/**
 * Synthesize speech using ElevenLabs Text-to-Speech API.
 * Returns { audioBase64, contentType, mode }.
 */
export async function synthesizeVoiceWithElevenLabs({
  text,
  voiceId = process.env.ELEVENLABS_VOICE_ID || DEFAULT_ELEVENLABS_VOICE_ID,
  apiKey = process.env.ELEVENLABS_API_KEY || '',
}) {
  const cleanText = String(text || '').trim().slice(0, 500);
  if (!cleanText) {
    throw new Error('Text is required for voice synthesis.');
  }

  if (!apiKey) {
    return {
      mode: 'browser-fallback',
      audioBase64: null,
      contentType: null,
      text: cleanText,
    };
  }

  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text: cleanText,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`ElevenLabs TTS failed (${res.status}): ${errText.slice(0, 140)}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  return {
    mode: 'elevenlabs',
    audioBase64: Buffer.from(arrayBuffer).toString('base64'),
    contentType: 'audio/mpeg',
    text: cleanText,
  };
}
