export const SCRIPT_INFO = {
  hafs: {
    title: 'Hafs (Uthmanic)',
    summary:
      'The most widely recited transmission (qirā’ah) of the Quran—Hafs from Asim—setting vocalization and reading conventions.',
    note: 'Usually paired with Uthmanic script and stopping marks.',
  },
  indopak: {
    title: 'IndoPak',
    summary:
      'A South Asian script and typesetting style (commonly used for Hafs recitation) that changes visual layout and some marks.',
    note: 'Same meaning as Hafs; styling and mark placement differ.',
  },
  simple: {
    title: 'Simple Madani',
    summary:
      'A simplified Madani-style Arabic text (typically Hafs) with fewer editorial or stopping marks.',
    note: 'Handy for cleaner reading or search, though less detailed for tajwīd.',
  },
  naskh: {
    title: 'Uthman Taha Naskh',
    summary:
      'A Naskh calligraphy and font style modeled on Uthman Taha’s Madinah Mushaf typesetting (used for Hafs).',
    note: 'Changes letter shapes and spacing, not the underlying recitation.',
  },
};

export function resolveScriptKey(value = '') {
  const v = String(value).toLowerCase();
  if (v.includes('indopak') || v.includes('indo-pak') || v.includes('nastaleeq')) return 'indopak';
  if (v.includes('simple') || v.includes('madani')) return 'simple';
  if (v.includes('naskh') || v.includes('taha')) return 'naskh';
  if (v.includes('hafs') || v.includes('uthmani')) return 'hafs';
  return null;
}

const STORAGE_KEY = 'quran_dismissed_script_tips';

export function getDismissedScriptTips() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function setScriptTipDismissed(scriptKey, dismissed) {
  try {
    const current = getDismissedScriptTips();
    const next = { ...current, [scriptKey]: Boolean(dismissed) };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return {};
  }
}

export function resetScriptTips() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}