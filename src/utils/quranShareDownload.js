export function buildAyahShareUrl({ surahNumber, ayahNumber, reciterId }) {
  const url = new URL(window.location.href);
  if (surahNumber) url.searchParams.set('surah', String(surahNumber));
  if (ayahNumber) url.searchParams.set('ayah', String(ayahNumber));
  if (reciterId) url.searchParams.set('reciter', String(reciterId));
  return url.toString();
}

export async function shareAyahLink({ title, text, url }) {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    await navigator.share({ title, text, url });
    return 'shared';
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
    return 'copied';
  }
  return 'unsupported';
}

export async function downloadAudioFile(audioUrl, filename) {
  if (!audioUrl) throw new Error('Missing audio URL');
  try {
    const response = await fetch(audioUrl, { mode: 'cors' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return 'downloaded';
  } catch {
    // Fallback when a CDN blocks cross-origin blob downloads
    window.open(audioUrl, '_blank', 'noopener,noreferrer');
    return 'opened';
  }
}