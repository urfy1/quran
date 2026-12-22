import localforage from 'localforage';

const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;
const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const apiCache = localforage.createInstance({
  name: 'QalamQuran',
  storeName: 'islamic_apis_cache',
});

export function calculateQiblaBearing(lat, lng) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;

  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_LAT);
  const dLambda = toRad(KAABA_LNG - lng);

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);

  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

async function fetchWithCache(key, url, ttlMs = CACHE_TTL_MS) {
  const now = Date.now();
  const cached = await apiCache.getItem(key);
  if (cached && now - cached.savedAt < ttlMs) {
    return cached.data;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    await apiCache.setItem(key, { savedAt: now, data });
    return data;
  } catch (err) {
    if (cached?.data) {
      return cached.data;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function getQiblaData(lat, lng) {
  const localBearing = calculateQiblaBearing(lat, lng);
  const key = `qibla:${lat.toFixed(3)}:${lng.toFixed(3)}`;
  try {
    const res = await fetchWithCache(
      key,
      `https://api.aladhan.com/v1/qibla/${lat}/${lng}`
    );
    return {
      direction: res?.data?.direction ?? localBearing,
      source: res?.data?.direction != null ? 'aladhan' : 'local',
    };
  } catch {
    return { direction: localBearing, source: 'local' };
  }
}

export async function getPrayerTimings(lat, lng, method = 3, school = 1) {
  const dayKey = new Date().toISOString().slice(0, 10);
  const key = `timings:${dayKey}:${lat.toFixed(3)}:${lng.toFixed(3)}:${method}:${school}`;
  const url = `https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lng}&method=${method}&school=${school}`;
  const res = await fetchWithCache(key, url);
  return {
    timings: res?.data?.timings ?? {},
    hijri: res?.data?.date?.hijri ?? null,
    readableDate: res?.data?.date?.readable ?? dayKey,
  };
}

export async function getDuasByCategory(category = 'morning') {
  const safeCat = encodeURIComponent(String(category).trim().toLowerCase());
  const key = `duas:cat:${safeCat}`;
  const res = await fetchWithCache(
    key,
    `https://ummahapi.com/api/duas/category/${safeCat}`
  );
  return res?.data ?? res;
}

export async function getHadithCollections() {
  const res = await fetchWithCache(
    'hadith:collections',
    'https://ummahapi.com/api/hadith/collections',
    24 * 60 * 60 * 1000
  );
  return res?.data?.collections ?? [];
}