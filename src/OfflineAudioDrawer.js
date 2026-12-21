import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerHeader,
  DrawerCloseButton,
  DrawerBody,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Box,
  Flex,
  Text,
  Badge,
  Button,
  Stack,
  useColorModeValue,
} from '@chakra-ui/react';
import localforage from 'localforage';
import {
  getListenedHistory,
  clearListenedHistory,
  getCachedAudioSummary,
} from './audioHistoryService';

function buildGlobalAyahLookup(surahs = []) {
  const ranges = [];
  let cursor = 1;
  for (const s of surahs) {
    const surahNum = Number(s?.number);
    const count = Number(s?.numberOfAyahs ?? s?.ayahs?.length ?? 0);
    if (surahNum > 0 && count > 0) {
      ranges.push({ surah: surahNum, start: cursor, end: cursor + count - 1 });
      cursor += count;
    }
  }
  return function resolveGlobalAyah(num) {
    const n = Number(num);
    if (!Number.isFinite(n) || n <= 0) return null;
    for (const r of ranges) {
      if (n >= r.start && n <= r.end) {
        return { surah: r.surah, ayah: n - r.start + 1 };
      }
    }
    return null;
  };
}

function parseCachedKey(entry, resolveGlobalAyah) {
  if (typeof entry === 'number' || (typeof entry === 'string' && /^\d+$/.test(entry.trim()))) {
    const resolved = resolveGlobalAyah?.(Number(entry));
    if (resolved) {
      return { reciter: 'cached', surah: resolved.surah, ayah: resolved.ayah, raw: String(entry) };
    }
    return { reciter: 'cached', surah: 0, ayah: 0, globalId: Number(entry), raw: String(entry) };
  }

  if (entry && typeof entry === 'object') {
    const surah = Number(entry.surah ?? entry.surahNumber ?? 0);
    const ayah = Number(entry.ayah ?? entry.ayahNumber ?? 0);
    const reciter = entry.reciter || 'cached';
    if (surah > 0 && ayah > 0) {
      return { reciter, surah, ayah, raw: JSON.stringify(entry) };
    }
  }

  if (typeof entry === 'string') {
    const parts = entry.split(':');
    if (parts.length >= 3) {
      const surah = Number(parts[parts.length - 2]);
      const ayah = Number(parts[parts.length - 1]);
      const reciter = parts.slice(0, -2).join(':');
      if (surah > 0 && ayah > 0) return { reciter, surah, ayah, raw: entry };
    }
    return { reciter: 'default', surah: 0, ayah: 0, raw: entry };
  }

  return null;
}

export const OfflineAudioDrawer = ({
  isOpen,
  onClose,
  surahs = [],
  onJumpToAyah,
  cachedAyahAudioSet,
}) => {
  const [history, setHistory] = useState([]);
  const [forageKeys, setForageKeys] = useState([]);
  const [swSummary, setSwSummary] = useState({ totalEntries: 0, bySurah: {} });
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [loading, setLoading] = useState(false);
  const [expandedSurah, setExpandedSurah] = useState(null);

  const cardBg = useColorModeValue('gray.50', 'whiteAlpha.100');
  const borderCol = useColorModeValue('gray.200', 'gray.700');

  const surahNameMap = useMemo(() => {
    const map = new Map();
    for (const s of surahs) {
      map.set(Number(s.number), s);
    }
    return map;
  }, [surahs]);

  const resolveGlobalAyah = useMemo(() => buildGlobalAyahLookup(surahs), [surahs]);

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [hist, sw] = await Promise.all([
        getListenedHistory(),
        getCachedAudioSummary(),
      ]);
      setHistory(Array.isArray(hist) ? hist : []);
      setSwSummary(sw || { totalEntries: 0, bySurah: {} });

      if (cachedAyahAudioSet && typeof cachedAyahAudioSet[Symbol.iterator] === 'function') {
        setForageKeys(Array.from(cachedAyahAudioSet));
      } else {
        const saved = (await localforage.getItem('cachedAyahAudio')) || [];
        setForageKeys(Array.isArray(saved) ? saved : []);
      }
    } finally {
      setLoading(false);
    }
  }, [cachedAyahAudioSet]);

  useEffect(() => {
    if (isOpen) {
      refreshData();
    }
  }, [isOpen, refreshData]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const groupedCache = useMemo(() => {
    const groups = new Map();
    for (const raw of forageKeys) {
      const parsed = parseCachedKey(raw, resolveGlobalAyah);
      if (!parsed) continue;
      const key = parsed.surah || 0;
      if (!groups.has(key)) {
        groups.set(key, { surahNumber: key, items: [], swCount: 0 });
      }
      groups.get(key).items.push(parsed);
    }
    for (const [surahNum, info] of Object.entries(swSummary.bySurah || {})) {
      const num = Number(surahNum);
      if (!groups.has(num)) {
        groups.set(num, { surahNumber: num, items: [], swCount: 0 });
      }
      groups.get(num).swCount += info.count || 0;
    }
    const list = Array.from(groups.values()).sort((a, b) => a.surahNumber - b.surahNumber);
    for (const group of list) {
      const seen = new Set();
      group.ayahs = group.items
        .filter((it) => it.surah > 0 && it.ayah > 0)
        .filter((it) => {
          const k = `${it.surah}:${it.ayah}:${it.reciter}`;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .sort((a, b) => a.ayah - b.ayah || a.reciter.localeCompare(b.reciter));
    }
    return list;
  }, [forageKeys, swSummary, resolveGlobalAyah]);

  const handleClearHistory = async () => {
    await clearListenedHistory();
    setHistory([]);
  };

  return (
    <Drawer isOpen={isOpen} placement="right" onClose={onClose} size="md">
      <DrawerOverlay />
      <DrawerContent bg="gray.900" color="white" borderLeftWidth="1px" borderColor={borderCol}>
        <DrawerHeader borderBottomWidth="1px" borderColor={borderCol} pr={10}>
          <Flex align="center" justify="space-between" gap={2}>
            <Text fontSize="md" fontWeight="semibold">
              Listened & Offline Audio
            </Text>
            <Badge colorScheme={isOnline ? 'green' : 'orange'}>
              {isOnline ? 'Online' : 'Offline'}
            </Badge>
          </Flex>
        </DrawerHeader>
        <DrawerCloseButton />
        <DrawerBody px={3} py={3}>
          <Tabs variant="enclosed" colorScheme="teal" size="sm">
            <TabList>
              <Tab>Listened ({history.length})</Tab>
              <Tab>Stored Offline ({forageKeys.length + (swSummary.totalEntries || 0)})</Tab>
            </TabList>
            <TabPanels>
              <TabPanel px={0} pt={3}>
                <Flex justify="space-between" align="center" mb={3}>
                  <Text fontSize="xs" color="gray.400">
                    Tap any Ayah to jump directly to it.
                  </Text>
                  <Button size="xs" variant="ghost" onClick={handleClearHistory} isDisabled={!history.length}>
                    Clear History
                  </Button>
                </Flex>
                {loading ? (
                  <Text fontSize="sm" color="gray.400">Loading...</Text>
                ) : history.length === 0 ? (
                  <Text fontSize="sm" color="gray.400">
                    No listened Ayahs recorded yet. Play an Ayah to start tracking.
                  </Text>
                ) : (
                  <Stack spacing={2}>
                    {history.slice(0, 100).map((item) => {
                      const surahObj = surahNameMap.get(item.surahNumber);
                      return (
                        <Box
                          key={item.key}
                          p={2.5}
                          borderRadius="md"
                          bg={cardBg}
                          borderWidth="1px"
                          borderColor={borderCol}
                          cursor="pointer"
                          onClick={() => {
                            onJumpToAyah?.(item.surahNumber, item.ayahNumber);
                            onClose();
                          }}
                        >
                          <Flex justify="space-between" align="center">
                            <Text fontSize="sm" fontWeight="medium">
                              {item.surahNumber}. {surahObj?.englishName || 'Surah'} · Ayah {item.ayahNumber}
                            </Text>
                            <Badge colorScheme={item.completed ? 'green' : 'blue'}>
                              {item.completed ? 'Completed' : `Played x${item.playCount || 1}`}
                            </Badge>
                          </Flex>
                          <Text fontSize="xs" color="gray.400" mt={0.5}>
                            Reciter: {item.reciter}
                          </Text>
                        </Box>
                      );
                    })}
                  </Stack>
                )}
              </TabPanel>

              <TabPanel px={0} pt={3}>
                <Flex justify="space-between" align="center" mb={3}>
                  <Text fontSize="xs" color="gray.400">
                    App cache: {forageKeys.length} · Browser/SW cache: {swSummary.totalEntries || 0}
                  </Text>
                  <Button size="xs" variant="outline" onClick={refreshData}>
                    Refresh
                  </Button>
                </Flex>
                {groupedCache.length === 0 ? (
                  <Text fontSize="sm" color="gray.400">
                    No cached audio entries detected yet.
                  </Text>
                ) : (
                  <Stack spacing={2}>
                    {groupedCache.map((group) => {
                      const surahObj = surahNameMap.get(group.surahNumber);
                      const isExpanded = expandedSurah === group.surahNumber;
                      const firstAyah = group.ayahs?.[0]?.ayah || 1;
                      const totalCount = Math.max(group.items.length, group.swCount || 0);
                      return (
                        <Box
                          key={group.surahNumber}
                          p={2.5}
                          borderRadius="md"
                          bg={cardBg}
                          borderWidth="1px"
                          borderColor={borderCol}
                        >
                          <Flex justify="space-between" align="center" gap={2}>
                            <Box
                              flex="1"
                              cursor="pointer"
                              onClick={() =>
                                setExpandedSurah(isExpanded ? null : group.surahNumber)
                              }
                            >
                              <Text fontSize="sm" fontWeight="medium">
                                {group.surahNumber
                                  ? `${group.surahNumber}. ${surahObj?.englishName || 'Surah'}`
                                  : 'General Audio Cache'}
                              </Text>
                              {group.ayahs?.length > 0 && (
                                <Text fontSize="xs" color="gray.400">
                                  {group.ayahs.length} cached Ayah{group.ayahs.length === 1 ? '' : 's'} · tap to {isExpanded ? 'hide' : 'pick'}
                                </Text>
                              )}
                            </Box>
                            <Flex align="center" gap={1.5}>
                              <Badge colorScheme="purple">
                                {totalCount}
                              </Badge>
                              {group.surahNumber > 0 && onJumpToAyah && (
                                <Button
                                  size="xs"
                                  colorScheme="teal"
                                  variant="outline"
                                  onClick={() => {
                                    onJumpToAyah(group.surahNumber, firstAyah);
                                    onClose();
                                  }}
                                >
                                  Open
                                </Button>
                              )}
                            </Flex>
                          </Flex>
                          {isExpanded && group.ayahs?.length > 0 && (
                            <Flex wrap="wrap" gap={1.5} mt={2.5} pt={2} borderTopWidth="1px" borderColor={borderCol}>
                              {group.ayahs.map((entry) => (
                                <Button
                                  key={entry.raw}
                                  size="xs"
                                  variant="solid"
                                  colorScheme="teal"
                                  onClick={() => {
                                    onJumpToAyah?.(entry.surah, entry.ayah);
                                    onClose();
                                  }}
                                >
                                  Ayah {entry.ayah}
                                </Button>
                              ))}
                            </Flex>
                          )}
                        </Box>
                      );
                    })}
                  </Stack>
                )}
              </TabPanel>
            </TabPanels>
          </Tabs>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
};