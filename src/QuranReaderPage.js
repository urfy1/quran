import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Box,
  Select,
  Card,
  CardBody,
  Heading,
  Text,
  Stack,
  Center,
  IconButton,
  Tooltip,
  useToast,
  Grid,
  GridItem,
  Flex,
  Spinner,
  useDisclosure,
  useColorModeValue,
  Button,
  FormControl,
  FormLabel,
  Wrap,
  WrapItem,
  Tag,
  TagLabel,
  TagLeftIcon,
  RangeSlider,
  RangeSliderTrack,
  RangeSliderFilledTrack,
  RangeSliderThumb,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  HStack, Badge } from '@chakra-ui/react';
import { useLocation, useNavigate } from 'react-router-dom';
import useQuranAudio from './useQuranAudio';
import {
  FaHeart,
  FaRegHeart,
  FaSun,
  FaMoon,
  FaShare,
  FaRegClock,
  FaArrowUp,
  FaLanguage,
} from 'react-icons/fa';
import { MdSettings, MdBookmark, MdBookmarkBorder, MdMenu } from 'react-icons/md';
import localforage from 'localforage';
import axios from 'axios';
import AyahCard from './AyahCard';
import * as UI from './UIComponents';
import { SurahCompleteModal } from './UIComponents';
import QuickJumpBar from './components/QuickJumpBar';
import { OfflineAudioDrawer } from './OfflineAudioDrawer';
import { getOfflineAvailability } from './offlineAvailability';

import { buildAyahShareUrl, shareAyahLink, downloadAudioFile } from './utils/quranShareDownload';
const API_BASE_URL = 'https://api.alquran.cloud/v1';
const ITEMS_PER_PAGE = 20;

const TRANSLATION_NAMES = {
  'en.pickthall': 'Pickthall',
  'en.yusufali': 'Yusuf Ali',
  'en.sahih': 'Sahih International',
  'en.transliteration': 'Transliteration',
  'ur.maududi': 'Maududi (Urdu)',
  'fr.hamidullah': 'Hamidullah (French)',
  'bn.bengali': 'Muhiuddin Khan (Bengali)',
  'zh.jian': 'Ma Jian (Chinese)',
  'de.aburida': 'Abu Rida (German)',
  'hi.hindi': 'Suhel Farooq Khan and Saifur Rahman Nadwi (Hindi)',
  'it.piccardo': 'Hamza Roberto Piccardo (Italian)',
  'so.abduh': 'Mahmud Muhammad Abduh (Somalian)',
  'ru.kuliev': 'Elmir Kuliev (Russian)',
  'es.cortes': 'Julio Cortes (Spanish)',
  'tr.diyanet': 'Diyanet Isleri Baskanligi (Turkish)',
  'id.indonesian': 'Bahasa (Indonesia)',
};

const TAFSIR_NAMES = {
  'Ibn Kathir': 'Ibn Kathir',
  'Maarif Ul Quran': 'Maarif Ul Quran',
  'Tazkirul Quran': 'Tazkirul Quran',
};

const createDebouncedFn = (func, delay) => {
  let timeoutId = null;
  const debounced = (...args) => {
    if (timeoutId) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
  debounced.cancel = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };
  return debounced;
};

const QuranReaderPage = ({ colorMode, toggleColorMode }) => {
  const [selectedSurahData, setSelectedSurahData] = useState(null);
  const [surahs, setSurahs] = useState([]);
  const [surahNumber, setSurahNumber] = useState(null);
  const [surahInfo, setSurahInfo] = useState(null);
  const [playedAyahs, setPlayedAyahs] = useState(() => new Set());
  const markAyahPlayed = useCallback((ayahKey) => {
    if (!ayahKey) return;
    setPlayedAyahs((prev) => {
      const next = prev instanceof Set ? new Set(prev) : new Set(Array.isArray(prev) ? prev : []);
      if (next.has(ayahKey)) return prev;
      next.add(ayahKey);
      return next;
    });
  }, []);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isOfflineDrawerOpen,
    onOpen: onOfflineDrawerOpen,
    onClose: onOfflineDrawerClose,
  } = useDisclosure();
  const [offlineAvailability, setOfflineAvailability] = useState(() => ({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    textSurahs: new Set(),
    audioSurahs: new Set(),
    audioGlobalIds: new Set(),
    swAudioCount: 0,
  }));  const settingsTargetAyahNumRef = useRef(null);
  const prevSettingsOpenRef = useRef(false);

  const handleSettingsClose = useCallback(() => {
    onClose();
  }, [onClose]);
  const {
    isOpen: isFavoritesOpen,
    onOpen: onFavoritesOpen,
    onClose: onFavoritesClose,
  } = useDisclosure();
  const {
    isOpen: isMemorizationSetsOpen,
    onOpen: onMemorizationSetsOpen,
    onClose: onMemorizationSetsClose,
  } = useDisclosure();

  const [selectedTafsirs, setSelectedTafsirs] = useState(['Ibn Kathir']);
  const [currentLanguages, setCurrentLanguages] = useState(['en.sahih']);
  const [currentReciter, setCurrentReciter] = useState('ar.alafasy');
  const [arabicScript, setArabicScript] = useState('quran-uthmani');
  const [selectedFont, setSelectedFont] = useState('KFGQPC HAFS Uthmanic Script Regular');
  const [arabicFontSize, setArabicFontSize] = useState(35);
  const [translationFontSize, setTranslationFontSize] = useState(16);
  const [tempArabicFontSize, setTempArabicFontSize] = useState(35);
  const [tempTranslationFontSize, setTempTranslationFontSize] = useState(16);

  const [favorites, setFavorites] = useState([]);
  const [favoritesLoaded, setFavoritesLoaded] = useState(false);
  const [memorizationSets, setMemorizationSets] = useState([]);
  const [setsLoaded, setSetsLoaded] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const [cachedSurahs, setCachedSurahs] = useState(() => new Set());
  const [visibleAyahNumber, setVisibleAyahNumber] = useState(1);
  const [linkParams, setLinkParams] = useState(null);
  const [resumedAyahNumber, setResumedAyahNumber] = useState(null);
  const [visibleTafsirAyah, setVisibleTafsirAyah] = useState(null);
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const [showHeader, setShowHeader] = useState(false);
  const [headerOpacity, setHeaderOpacity] = useState(0);
  const [isSurahCompleteModalOpen, setIsSurahCompleteModalOpen] = useState(false);

  const btnRef = useRef();
  const autoPlayNextSurahRef = useRef(false);
  const resumePositionRef = useRef(null);
  const isDraggingRangeRef = useRef(false);
  const pendingShareLinkRef = useRef(null);
  const linkParamsRef = useRef(null);
  const jumpLockRef = useRef({ target: null, until: 0 });
  const jumpSeqRef = useRef(0);
  const jumpRetryTimerRef = useRef(null);

  useEffect(() => {
    setResumedAyahNumber(null);
  }, [surahNumber]);

  useEffect(() => {
    linkParamsRef.current = linkParams;
  }, [linkParams]);
  const initialShareLinkRef = useRef((() => {
    try {
      const search = window.location.search || '';
      if (!search) return null;
      const params = new URLSearchParams(search);
      const surahNum = parseInt(params.get('surah') || '', 10);
      const startAyah = parseInt(params.get('start') || '', 10);
      const endAyah = parseInt(params.get('end') || '', 10);
      if (!Number.isNaN(surahNum) && !Number.isNaN(startAyah) && !Number.isNaN(endAyah)) {
        return { surahNum, startAyah, endAyah };
      }
    } catch {
      // ignore malformed URL query string
    }
    return null;
  })());
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [selectedAyahs, setSelectedAyahs] = useState([]);
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [showRangeBox, setShowRangeBox] = useState(false);
  const [ayahRange, setAyahRange] = useState([1, 1]);

  const [isLoadingAyahs, setIsLoadingAyahs] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const ayahRefs = useRef({});
  const pendingQuickJumpAyahRef = useRef(null);


  // QuickJumpBar Scroll Tracker: keep bottom pill synced with visible ayah
  useEffect(() => {
    let rafId = null;
    const updateVisibleAyah = () => {
      rafId = null;
      const refs = ayahRefs?.current;
      if (!refs) return;
      let bestNum = null;
      let bestTop = Infinity;
      Object.entries(refs).forEach(([numStr, el]) => {
        if (!el || typeof el.getBoundingClientRect !== 'function') return;
        const rect = el.getBoundingClientRect();
        if (rect.bottom < 80 || rect.top > window.innerHeight * 0.85) return;
        const dist = Math.abs(rect.top - 120);
        if (dist < bestTop) {
          bestTop = dist;
          const parsed = parseInt(numStr, 10);
          if (!Number.isNaN(parsed)) bestNum = parsed;
        }
      });
      if (bestNum) {
        setVisibleAyahNumber((prev) => (prev === bestNum ? prev : bestNum));
      }
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateVisibleAyah);
      }
    };

    updateVisibleAyah();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [ayahRefs, surahNumber, selectedSurahData]);

  const [allAyahs, setAllAyahs] = useState([]);
  const [visibleAyahs, setVisibleAyahs] = useState([]);

  const highlightColor = useColorModeValue('amber.100', 'blue.700');
  const headingColor = useColorModeValue('green.800', 'gold');
  const modalBg = useColorModeValue('#fcfbfa', 'gray.700');
  const bulkModeBoxBg = useColorModeValue('#f7f6f2', 'gray.700');
  const borderColor = useColorModeValue('#e5e3dc', 'gray.600');
  const inputBg = useColorModeValue('#fcfbfa', 'dark.inputBg');
  const inputBorder = useColorModeValue('#dcd9d0', 'gray.600');
  const optionColor = useColorModeValue('gray.800', 'dark.optionColor');
  const grayTextColor = useColorModeValue('gray.600', 'gray.400');
  const arabicTextColor = useColorModeValue('green.900', 'gold');
  const headerActionBg = useColorModeValue('#fcfbfa', 'whiteAlpha.100');
  const headerActionBorder = useColorModeValue('#dcd9d0', 'whiteAlpha.200');
  const headerActionHoverBg = useColorModeValue('#f1efe9', 'whiteAlpha.200');
  const headerActionColor = useColorModeValue('gray.700', 'gray.200');
  const settingsButtonBg = useColorModeValue('gray.800', 'whiteAlpha.200');
  const settingsButtonColor = useColorModeValue('#fcfbfa', 'gray.100');
  const settingsButtonHoverBg = useColorModeValue('gray.700', 'whiteAlpha.300');
  const mobileMenuButtonBg = useColorModeValue('green.800', 'whiteAlpha.200');
  const mobileMenuButtonColor = useColorModeValue('#fcfbfa', '#6ee7b7');
  const mobileMenuButtonHoverBg = useColorModeValue('green.900', 'whiteAlpha.300');
  const scrollButtonBg = useColorModeValue('gray.800', 'whiteAlpha.200');
  const scrollButtonColor = useColorModeValue('white', 'white');
  const scrollButtonShadow = useColorModeValue('lg', 'lg');
  const optionBg = useColorModeValue('#fcfbfa', '#2d3748');

  const currentSurah = useMemo(
    () => surahs.find((s) => s.number === surahNumber),
    [surahs, surahNumber]
  );
  const nextSurah = useMemo(
    () => (surahNumber ? surahs.find((s) => s.number === surahNumber + 1) : null),
    [surahs, surahNumber]
  );
  const currentSurahName = currentSurah ? currentSurah.englishName : '';
  const nextSurahName = nextSurah ? nextSurah.englishName : 'End of Quran';

  const toggleTafsir = useCallback((ayahNumber) => {
    setVisibleTafsirAyah((prev) => (prev === ayahNumber ? null : ayahNumber));
  }, []);

  // Load persisted preferences once on mount
  useEffect(() => {
    let active = true;
    const loadStateFromDb = async () => {
      try {
        const [
          savedLangs,
          savedTafsirs,
          savedReciter,
          savedScript,
          savedSelectedFont,
          savedArabicFontSize,
          savedTranslationFontSize,
          savedFavorites,
          savedMemorizationSets,
          savedPlaybackPos,
        ] = await Promise.all([
          localforage.getItem('Qlangs'),
          localforage.getItem('Qtafsirs'),
          localforage.getItem('RecitorSet'),
          localforage.getItem('arabicScript'),
          localforage.getItem('selectedFont'),
          localforage.getItem('arabicFontSize'),
          localforage.getItem('translationFontSize'),
          localforage.getItem('quranFavorites'),
          localforage.getItem('quranMemorizationSets'),
          localforage.getItem('lastPlaybackPosition'),
        ]);

        if (!active) return;
        if (savedPlaybackPos && savedPlaybackPos.surahNumber && !initialShareLinkRef.current && !window.location.search.includes('surah=')) {
          resumePositionRef.current = savedPlaybackPos;
          setSurahNumber((prev) => prev ?? Number(savedPlaybackPos.surahNumber));
        }
        if (Array.isArray(savedLangs) && savedLangs.length > 0) setCurrentLanguages(savedLangs);
        if (Array.isArray(savedTafsirs)) setSelectedTafsirs(savedTafsirs);
        if (savedReciter) setCurrentReciter(savedReciter);
        if (savedScript) setArabicScript(savedScript);
        if (savedSelectedFont) {
          setSelectedFont(savedSelectedFont);
        } else if (savedScript === 'quran-indopak') {
          setSelectedFont('IndoPak Nastaleeq');
        } else if (savedScript === 'me-quran') {
          setSelectedFont('Me Quran Volt');
        }
        if (savedArabicFontSize) {
          setArabicFontSize(savedArabicFontSize);
          setTempArabicFontSize(savedArabicFontSize);
        }
        if (savedTranslationFontSize) {
          setTranslationFontSize(savedTranslationFontSize);
          setTempTranslationFontSize(savedTranslationFontSize);
        }
        if (Array.isArray(savedFavorites)) setFavorites(savedFavorites);
        if (Array.isArray(savedMemorizationSets)) setMemorizationSets(savedMemorizationSets);
      } catch (err) {
        console.error('Error loading state from localforage:', err);
      } finally {
        if (active) {
          setFavoritesLoaded(true);
          setSetsLoaded(true);
          setSettingsLoaded(true);
        }
      }
    };
    loadStateFromDb();
    return () => {
      active = false;
    };
  }, []);

  // Save settings when updated after initial load
  useEffect(() => {
    if (!settingsLoaded) return;
    localforage.setItem('Qtafsirs', selectedTafsirs).catch(console.error);
  }, [selectedTafsirs, settingsLoaded]);

  useEffect(() => {
    if (!settingsLoaded) return;
    localforage.setItem('arabicFontSize', arabicFontSize).catch(console.error);
  }, [arabicFontSize, settingsLoaded]);

  useEffect(() => {
    if (!settingsLoaded) return;
    localforage.setItem('translationFontSize', translationFontSize).catch(console.error);
  }, [translationFontSize, settingsLoaded]);

  useEffect(() => {
    if (!settingsLoaded) return;
    localforage.setItem('arabicScript', arabicScript).catch(console.error);
  }, [arabicScript, settingsLoaded]);

  useEffect(() => {
    if (!settingsLoaded) return;
    localforage.setItem('selectedFont', selectedFont).catch(console.error);
  }, [selectedFont, settingsLoaded]);

  useEffect(() => {
    if (!settingsLoaded) return;
    localforage.setItem('Qlangs', currentLanguages).catch(console.error);
  }, [currentLanguages, settingsLoaded]);

  useEffect(() => {
    if (!settingsLoaded) return;
    localforage.setItem('RecitorSet', currentReciter).catch(console.error);
  }, [currentReciter, settingsLoaded]);

  useEffect(() => {
    if (!favoritesLoaded) return;
    localforage.setItem('quranFavorites', favorites).catch(console.error);
  }, [favorites, favoritesLoaded]);

  useEffect(() => {
    if (!setsLoaded) return;
    localforage.setItem('quranMemorizationSets', memorizationSets).catch(console.error);
  }, [memorizationSets, setsLoaded]);

  const debouncedSetArabicFontSize = useMemo(
    () => createDebouncedFn((val) => setArabicFontSize(val), 300),
    []
  );

  const debouncedSetTranslationFontSize = useMemo(
    () => createDebouncedFn((val) => setTranslationFontSize(val), 300),
    []
  );

  useEffect(() => {
    return () => {
      debouncedSetArabicFontSize.cancel();
      debouncedSetTranslationFontSize.cancel();
    };
  }, [debouncedSetArabicFontSize, debouncedSetTranslationFontSize]);

  const {
    isPlaying,
    currentlyPlayingAyahIndex,
    stopAudio,
    handleAyahClick,
    playOrStopAyah,
    cachedAyahAudio,    isPlayingBulkMode,
    getAyahAudioUrl,
  } = useQuranAudio({
    selectedSurahData,
    surahNumber,
    currentReciter,
    selectedAyahs,
    ayahRefs,
    onSurahComplete: () => setIsSurahCompleteModalOpen(true),
    jumpLockRef,
  });


useEffect(() => {
    let active = true;
    const syncAvailability = async () => {
      const summary = await getOfflineAvailability({
        script: arabicScript,
        languages: typeof currentLanguages !== 'undefined' ? currentLanguages : [],
        tafsirs: typeof selectedTafsirs !== 'undefined' ? selectedTafsirs : [],
        cachedAyahAudioSet: cachedAyahAudio,
      });
      if (active) setOfflineAvailability(summary);
    };
    syncAvailability();
    const onNetChange = () => syncAvailability();
    window.addEventListener('online', onNetChange);
    window.addEventListener('offline', onNetChange);
    return () => {
      active = false;
      window.removeEventListener('online', onNetChange);
      window.removeEventListener('offline', onNetChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arabicScript, cachedAyahAudio, isOfflineDrawerOpen]);
  useEffect(() => {
    if (currentlyPlayingAyahIndex !== null) {
      setResumedAyahNumber(null);
    }
  }, [currentlyPlayingAyahIndex]);

  useEffect(() => {
    const ayahNum =
      (typeof currentlyPlayingAyahIndex === 'number' &&
        currentlyPlayingAyahIndex >= 0 &&
        selectedSurahData?.[currentlyPlayingAyahIndex]?.numberInSurah) ||
      resumedAyahNumber ||
      null;

    if (ayahNum) {
      settingsTargetAyahNumRef.current = ayahNum;
    }
  }, [currentlyPlayingAyahIndex, selectedSurahData, resumedAyahNumber]);

  useEffect(() => {
    const wasOpen = prevSettingsOpenRef.current;
    prevSettingsOpenRef.current = isOpen;

    if (!wasOpen || isOpen) return;

    const targetAyahNum = settingsTargetAyahNumRef.current;
    if (!targetAyahNum) return;

    // Ensure the target Ayah is included in visibleAyahs before anchoring
    if (Array.isArray(selectedSurahData) && selectedSurahData.length > 0) {
      const targetIndex = selectedSurahData.findIndex(
        (a) => Number(a.numberInSurah) === Number(targetAyahNum)
      );
      if (targetIndex !== -1) {
        setVisibleAyahs((prev) => {
          const neededCount = Math.max(prev.length, targetIndex + 1, ITEMS_PER_PAGE);
          return neededCount > prev.length ? selectedSurahData.slice(0, neededCount) : prev;
        });
      }
    }

    let cancelled = false;
    const timers = [];
    const delays = [80, 220, 420];

    const cancelOnUserScroll = () => {
      cancelled = true;
      timers.forEach((id) => clearTimeout(id));
    };

    window.addEventListener('wheel', cancelOnUserScroll, { passive: true, once: true });
    window.addEventListener('touchstart', cancelOnUserScroll, { passive: true, once: true });

    const scrollToTarget = () => {
      if (jumpLockRef?.current && Date.now() < jumpLockRef.current.until) return;
      if (cancelled) return;
      const el = ayahRefs?.current?.[targetAyahNum];
      if (el && typeof el.scrollIntoView === 'function') {
        const rect = el.getBoundingClientRect();
        const isLongAyah = rect.height > window.innerHeight * 0.65;
        el.scrollIntoView({
          behavior: 'auto',
          block: 'start',
        });
      }
    };

    delays.forEach((delay) => {
      const id = setTimeout(scrollToTarget, delay);
      timers.push(id);
    });

    return () => {
      cancelled = true;
      timers.forEach((id) => clearTimeout(id));
      window.removeEventListener('wheel', cancelOnUserScroll);
      window.removeEventListener('touchstart', cancelOnUserScroll);
    };
  }, [isOpen, ayahRefs, selectedSurahData]);

  const repeatSurah = useCallback(() => {
    handleAyahClick(0);
  }, [handleAyahClick]);

  const playNextSurah = useCallback(() => {
    if (surahNumber && surahNumber < 114) {
      const nextNum = surahNumber + 1;
      const targetSurah = surahs.find((s) => s.number === nextNum);
      if (targetSurah) {
        autoPlayNextSurahRef.current = true;
        setSurahNumber(nextNum);
        setIsSurahCompleteModalOpen(false);
        toast({
          title: 'Playing next Surah',
          description: `Now playing: ${targetSurah.englishName}`,
          status: 'info',
          duration: 3000,
          isClosable: true,
        });
      }
    } else {
      autoPlayNextSurahRef.current = false;
      toast({
        title: 'End of Quran',
        description: 'You have reached the end of the Quran.',
        status: 'info',
        duration: 3000,
        isClosable: true,
      });
    }
  }, [surahNumber, surahs, toast]);

  const handleSurahChange = useCallback(
    async (surahNum, script = arabicScript) => {
      const parsedSurahNum = parseInt(surahNum, 10);
      if (!surahNum || Number.isNaN(parsedSurahNum)) {
        setSelectedSurahData(null);
        setSurahInfo(null);
        setAllAyahs([]);
        setVisibleAyahs([]);
        setAyahRange([1, 1]);
        setSelectedAyahs([]);
        setIsBulkMode(false);
        setIsLoadingAyahs(false);
        stopAudio();
        return;
      }

      const selectedSurah = surahs.find((surah) => surah.number === parsedSurahNum);
      if (!selectedSurah) {
        return;
      }

      setIsLoadingAyahs(true);
      setErrorMessage(null);
      stopAudio();

      try {
        const cacheKey = `surah-${parsedSurahNum}-script-${script}-langs-${currentLanguages.join(',')}-tafsirs-${selectedTafsirs.join(',')}`;
        const cachedData = await localforage.getItem(cacheKey);

        let ayahsToSet;
        let infoToSet;

        if (cachedData) {
          ayahsToSet = cachedData.ayahs;
          infoToSet = cachedData.info;
        } else {
          const [arabicResponse, ...translationResponses] = await Promise.all([
            axios.get(`${API_BASE_URL}/surah/${parsedSurahNum}/${script}`),
            ...currentLanguages.map((lang) =>
              axios.get(`${API_BASE_URL}/surah/${parsedSurahNum}/${lang}`)
            ),
          ]);

          const arabicAyahs = arabicResponse.data.data.ayahs;
          infoToSet = arabicResponse.data.data;

          ayahsToSet = arabicAyahs.map((ayah, idx) => {
            const translations = translationResponses.map((res, langIdx) => ({
              lang: currentLanguages[langIdx],
              text: res.data.data.ayahs[idx]?.text ?? '',
            }));
            return { ...ayah, translations };
          });

          await localforage.setItem(cacheKey, { ayahs: ayahsToSet, info: infoToSet });
          setCachedSurahs((prev) => {
            const next = new Set(prev);
            next.add(parsedSurahNum);
            return next;
          });
        }

        setSelectedSurahData(ayahsToSet);
        setSurahInfo(infoToSet);
        setAllAyahs(ayahsToSet);
        setVisibleAyahs(ayahsToSet.slice(0, ITEMS_PER_PAGE));

        if (!linkParamsRef.current) {
          setAyahRange([1, infoToSet.numberOfAyahs]);
          setSelectedAyahs([]);
          setIsBulkMode(false);
        }
      } catch (error) {
        console.error('Error fetching or loading Surah details:', error);
        setErrorMessage('Failed to load Surah details. Please try again.');
        setSelectedSurahData(null);
        setSurahInfo(null);
      } finally {
        setIsLoadingAyahs(false);
      }
    },
    [arabicScript, surahs, stopAudio, currentLanguages, selectedTafsirs]
  );
  const handleQuickJumpSurahSelect = useCallback((surahNum, targetAyah = null) => {
    const parsed = parseInt(surahNum, 10);
    if (Number.isNaN(parsed) || parsed < 1 || parsed > 114) return;
    const parsedAyah = targetAyah != null ? parseInt(targetAyah, 10) : NaN;
    const hasTargetAyah = !Number.isNaN(parsedAyah) && parsedAyah >= 1;
    pendingQuickJumpAyahRef.current = hasTargetAyah ? parsedAyah : null;
    if (hasTargetAyah) {
      const seq = ++jumpSeqRef.current;
      jumpTargetRef.current = parsedAyah;
      jumpLockRef.current = { target: parsedAyah, seq, until: Date.now() + 4000 };
    }
    autoPlayNextSurahRef.current = false;
    setIsSurahCompleteModalOpen(false);
    setSurahNumber(parsed);
    handleSurahChange(parsed);
    if (!hasTargetAyah) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [handleSurahChange]);

  // Fetch Surah list once
  useEffect(() => {
    let active = true;
    const fetchSurahs = async () => {
      try {
        const cachedList = await localforage.getItem('surahs');
        if (cachedList && active) {
          setSurahs(cachedList);
          return;
        }
        const response = await axios.get(`${API_BASE_URL}/surah`);
        const surahList = response.data.data;
        await localforage.setItem('surahs', surahList);
        if (active) setSurahs(surahList);
      } catch (error) {
        console.error('Error fetching surahs:', error);
        if (active) {
          setErrorMessage('Failed to load surah list. Please check your connection.');
        }
      }
    };
    fetchSurahs();
    return () => {
      active = false;
    };
  }, []);

  // Track which surahs have cached payloads for current script/languages/tafsirs
  useEffect(() => {
    let active = true;
    const updateCachedSurahs = async () => {
      if (surahs.length === 0) return;
      const keys = await localforage.keys();
      if (!active) return;
      const suffix = `-script-${arabicScript}-langs-${currentLanguages.join(',')}-tafsirs-${selectedTafsirs.join(',')}`;
      const cachedNumbers = new Set();
      for (const key of keys) {
        if (key.startsWith('surah-') && key.endsWith(suffix)) {
          const num = parseInt(key.slice(6, key.indexOf('-script-')), 10);
          if (!Number.isNaN(num)) cachedNumbers.add(num);
        }
      }
      setCachedSurahs(cachedNumbers);
    };
    updateCachedSurahs();
    return () => {
      active = false;
    };
  }, [surahs, currentLanguages, selectedTafsirs, arabicScript]);

    useEffect(() => {
    if (!autoPlayNextSurahRef.current) return;
    if (isLoadingAyahs) return;
    if (!surahInfo || Number(surahInfo.number) !== Number(surahNumber)) return;
    if (!Array.isArray(selectedSurahData) || selectedSurahData.length === 0) return;

    autoPlayNextSurahRef.current = false;
    const timer = setTimeout(() => {
      if (pendingQuickJumpAyahRef.current) return;
      if (jumpLockRef?.current && Date.now() < jumpLockRef.current.until) return;
      handleAyahClick(0);
    }, 150);

    return () => clearTimeout(timer);
  }, [isLoadingAyahs, surahInfo, surahNumber, selectedSurahData, handleAyahClick]);

    useEffect(() => {
    const pos = resumePositionRef.current;
    if (!pos) return;
    if (isLoadingAyahs) return;
    if (!surahInfo || Number(surahInfo.number) !== Number(surahNumber)) return;
    if (!Array.isArray(selectedSurahData) || selectedSurahData.length === 0) return;

    resumePositionRef.current = null;
    if (Number(pos.surahNumber) === Number(surahNumber) && pos.ayahNumberInSurah) {
      const targetAyahNum = Number(pos.ayahNumberInSurah);
      setResumedAyahNumber(targetAyahNum);
      const targetIndex = selectedSurahData.findIndex((a) => Number(a.numberInSurah) === targetAyahNum);
      if (targetIndex !== -1) {
        setVisibleAyahs((prev) => {
          const neededCount = Math.max(prev.length, targetIndex + 1, ITEMS_PER_PAGE);
          return neededCount > prev.length ? selectedSurahData.slice(0, neededCount) : prev;
        });
      }
      const timer = setTimeout(() => {
      if (jumpLockRef?.current && Date.now() < jumpLockRef.current.until) return;
        const el = ayahRefs?.current?.[targetAyahNum];
        if (el) {
          const isLongAyah = el.getBoundingClientRect().height > window.innerHeight * 0.65;
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [isLoadingAyahs, surahInfo, surahNumber, selectedSurahData, ayahRefs]);

  // Single effect to load selected surah whenever surahNumber or content options change
  useEffect(() => {
    if (!surahNumber || surahs.length === 0) return;
    handleSurahChange(String(surahNumber), arabicScript);
  }, [surahNumber, surahs.length, currentLanguages, selectedTafsirs, arabicScript, handleSurahChange]);

  // Parse shared query params (?surah=X&start=Y&end=Z)
  useEffect(() => {
    const rawSearch = location.search || window.location.search || '';
    if (rawSearch) {
      const params = new URLSearchParams(rawSearch);
      const surah = params.get('surah');
      const start = params.get('start');
      const end = params.get('end');
      if (surah && start && end) {
        const surahNum = parseInt(surah, 10);
        const startAyah = parseInt(start, 10);
        const endAyah = parseInt(end, 10);
        if (!Number.isNaN(surahNum) && !Number.isNaN(startAyah) && !Number.isNaN(endAyah)) {
          pendingShareLinkRef.current = { surahNum, startAyah, endAyah };
          resumePositionRef.current = null;
        }
      }
    }

    const activeShare = pendingShareLinkRef.current;
    if (activeShare && surahs.length > 0) {
      const selectedSurah = surahs.find((s) => Number(s.number) === Number(activeShare.surahNum));
      if (selectedSurah) {
        pendingShareLinkRef.current = null;
        isDraggingRangeRef.current = false;
        setSurahNumber(Number(activeShare.surahNum));
        setLinkParams({
          surahNum: Number(activeShare.surahNum),
          startAyah: Number(activeShare.startAyah),
          endAyah: Number(activeShare.endAyah),
        });
        if (window.location.search) {
          navigate(location.pathname, { replace: true });
        }
      }
    }
  }, [location.search, surahs, navigate, location.pathname]);

  const handleAyahRangeChange = useCallback(
    ([start, end]) => {
      if (!selectedSurahData) return;

      const newSelectionNumbers = selectedSurahData
        .filter((ayah) => ayah.numberInSurah >= start && ayah.numberInSurah <= end)
        .map((ayah) => ayah.numberInSurah);

      setSelectedAyahs(newSelectionNumbers);
      setAyahRange([start, end]);

      const startIndex = allAyahs.findIndex((ayah) => ayah.numberInSurah === start);
      const endAyahIndex = allAyahs.findIndex((ayah) => ayah.numberInSurah === end);
      if (startIndex !== -1 || endAyahIndex !== -1) {
        const targetEndIndex = endAyahIndex !== -1 ? endAyahIndex : startIndex;
        const neededCount = Math.max(visibleAyahs.length, targetEndIndex + 1, ITEMS_PER_PAGE);
        if (neededCount > visibleAyahs.length) {
          setVisibleAyahs(allAyahs.slice(0, neededCount));
        }
      }
    },
    [selectedSurahData, visibleAyahs, allAyahs]
  );

  // Apply shared link range once surah data is ready
  useEffect(() => {
    if (
      linkParams &&
      Array.isArray(selectedSurahData) &&
      selectedSurahData.length > 0 &&
      surahInfo &&
      Number(surahInfo.number) === Number(linkParams.surahNum)
    ) {
      isDraggingRangeRef.current = false;
      setIsBulkMode(true);
      setShowRangeBox(true);
      handleAyahRangeChange([linkParams.startAyah, linkParams.endAyah]);
      setLinkParams(null);
      if (window.location.search) {
        navigate(location.pathname, { replace: true });
      }
    }
  }, [linkParams, selectedSurahData, surahInfo, handleAyahRangeChange, navigate, location.pathname]);

  // Scroll to first selected ayah when selection changes (skip while dragging range slider)
  useEffect(() => {
    if (isDraggingRangeRef.current) return;
    if (jumpLockRef?.current && Date.now() < jumpLockRef.current.until) return;
    if (selectedAyahs.length > 0) {
      const firstSelectedNumber = selectedAyahs[0];
      const ayahElement = ayahRefs.current[firstSelectedNumber];
      ayahElement?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [selectedAyahs]);

  // Sticky header and scroll-to-top visibility
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const scrollThreshold = 100;

      if (surahInfo && scrollY > scrollThreshold) {
        setShowHeader(true);
        setHeaderOpacity(Math.min(1, (scrollY - scrollThreshold) / 200));
      } else {
        setShowHeader(false);
        setHeaderOpacity(0);
      }

      setShowScrollToTop(scrollY > 200);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [surahInfo]);

  // Infinite scroll pagination
  const loadMoreAyahs = useCallback(() => {
    if (visibleAyahs.length < allAyahs.length) {
      const nextBatch = allAyahs.slice(visibleAyahs.length, visibleAyahs.length + ITEMS_PER_PAGE);
      setVisibleAyahs((prev) => [...prev, ...nextBatch]);
    }
  }, [allAyahs, visibleAyahs.length]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollThreshold = document.documentElement.scrollHeight - window.innerHeight - 500;
      if (window.scrollY > scrollThreshold) {
        loadMoreAyahs();
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [loadMoreAyahs]);

  const toggleFavorite = useCallback(() => {
    if (!surahNumber) return;
    const surahNum = parseInt(surahNumber, 10);
    const exists = favorites.some((fav) => fav.surahNumber === surahNum);

    if (exists) {
      setFavorites((prev) => prev.filter((fav) => fav.surahNumber !== surahNum));
      toast({
        title: 'Removed from favorites',
        status: 'info',
        duration: 2000,
        isClosable: true,
      });
    } else {
      const surah = surahs.find((s) => s.number === surahNum);
      if (!surah) return;
      setFavorites((prev) => [
        ...prev,
        {
          surahNumber: surah.number,
          name: surah.name,
          englishName: surah.englishName,
          numberOfAyahs: surah.numberOfAyahs,
          timestamp: Date.now(),
        },
      ]);
      toast({
        title: 'Added to favorites',
        status: 'success',
        duration: 2000,
        isClosable: true,
      });
    }
  }, [surahNumber, favorites, surahs, toast]);

  const isFavorited = useMemo(() => {
    if (!surahNumber) return false;
    const surahNum = parseInt(surahNumber, 10);
    return favorites.some((fav) => fav.surahNumber === surahNum);
  }, [surahNumber, favorites]);

  const toggleAyahSelection = useCallback((ayahNumber) => {
    setSelectedAyahs((prev) =>
      prev.includes(ayahNumber)
        ? prev.filter((num) => num !== ayahNumber)
        : [...prev, ayahNumber].sort((a, b) => a - b)
    );
  }, []);

  const handleSaveSelection = useCallback(() => {
    if (!surahInfo || selectedAyahs.length === 0) {
      toast({
        title: 'No ayahs selected.',
        description: 'Please select ayahs before saving.',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const startAyahNumber = Math.min(...selectedAyahs);
    const endAyahNumber = Math.max(...selectedAyahs);

    const newSet = {
      id: Date.now(),
      surahNumber: surahInfo.number,
      surahName: surahInfo.englishName,
      rangeStart: startAyahNumber,
      rangeEnd: endAyahNumber,
      ayahs: selectedAyahs,
      createdAt: new Date().toISOString(),
    };

    setMemorizationSets((prev) => [...prev, newSet]);
    setShowRangeBox(false);
    toast({
      title: 'Memorization set saved.',
      description: `Saved: ${surahInfo.englishName}, Ayahs ${startAyahNumber}-${endAyahNumber}`,
      status: 'success',
      duration: 3000,
      isClosable: true,
    });
  }, [selectedAyahs, surahInfo, toast]);

  const generateShareableLink = useCallback((targetSurahNumber, start, end) => {
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?surah=${targetSurahNumber}&start=${start}&end=${end}`;
  }, []);

  const handleShareSet = useCallback(
    async (setOrId) => {
      const set =
        typeof setOrId === 'object' && setOrId !== null
          ? setOrId
          : memorizationSets.find((s) => s.id === setOrId);

      if (!set) {
        toast({
          title: 'Error',
          description: 'Memorization set not found.',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      const shareUrl = generateShareableLink(set.surahNumber, set.rangeStart, set.rangeEnd);
      const shareData = {
        title: 'My Quran Memorization Set',
        text: `Check out my Quran memorization set: ${set.surahName} (${set.rangeStart}-${set.rangeEnd})`,
        url: shareUrl,
      };

      if (navigator.share) {
        try {
          await navigator.share(shareData);
          return;
        } catch {
          // Fallback to clipboard if user cancels or share fails
        }
      }

      try {
        await navigator.clipboard.writeText(shareUrl);
        toast({
          title: 'Link copied!',
          description: 'The link has been copied to your clipboard.',
          status: 'info',
          duration: 3000,
          isClosable: true,
        });
      } catch (err) {
        console.error('Failed to copy text:', err);
      }
    },
    [memorizationSets, generateShareableLink, toast]
  );

  const handleShareAyah = useCallback(
    async (ayah) => {
      if (!surahInfo || !ayah) return;
      const shareUrl =
        typeof generateShareableLink === 'function'
          ? generateShareableLink(surahInfo.number, ayah.numberInSurah, ayah.numberInSurah)
          : buildAyahShareUrl({
              surahNumber: surahInfo.number,
              ayahNumber: ayah.numberInSurah,
              reciterId: currentReciter,
            });

      try {
        const result = await shareAyahLink({
          title: `${surahInfo.englishName} - Ayah ${ayah.numberInSurah}`,
          text: `Listen to ${surahInfo.englishName} (${surahInfo.number}:${ayah.numberInSurah})`,
          url: shareUrl,
        });
        toast({
          title: result === 'shared' ? 'Shared' : 'Link copied',
          description: `${surahInfo.englishName} Ayah ${ayah.numberInSurah}`,
          status: 'success',
          duration: 2000,
          isClosable: true,
        });
      } catch (err) {
        if (err?.name !== 'AbortError') {
          toast({
            title: 'Could not share link',
            status: 'warning',
            duration: 2500,
            isClosable: true,
          });
        }
      }
    },
    [surahInfo, currentReciter, generateShareableLink, toast]
  );

  const handleDownloadAyah = useCallback(
    async (ayah) => {
      if (!surahInfo || !ayah) return;
      const url = getAyahAudioUrl?.(surahInfo.number, ayah.numberInSurah, currentReciter);
      if (!url) {
        toast({
          title: 'Download unavailable',
          description: 'Audio URL is not available for this reciter.',
          status: 'info',
          duration: 2500,
          isClosable: true,
        });
        return;
      }

      const paddedSurah = String(surahInfo.number).padStart(3, '0');
      const paddedAyah = String(ayah.numberInSurah).padStart(3, '0');
      const filename = `${paddedSurah}-${paddedAyah}-${currentReciter}.mp3`;

      const status = await downloadAudioFile(url, filename);
      toast({
        title: status === 'opened' ? 'Opened audio link' : 'Downloading Ayah',
        description: filename,
        status: 'info',
        duration: 2200,
        isClosable: true,
      });
    },
    [surahInfo, currentReciter, getAyahAudioUrl, toast]
  );

  const handleDirectShare = useCallback(async () => {
    if (!surahInfo || !ayahRange || ayahRange[0] == null || ayahRange[1] == null) {
      toast({
        title: 'Invalid ayah range',
        description: 'Please select a valid range of ayahs to share.',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const link = generateShareableLink(surahInfo.number, ayahRange[0], ayahRange[1]);
    try {
      await navigator.clipboard.writeText(link);
      toast({
        title: 'Link copied!',
        description: `Shareable link for ${surahInfo.englishName} (${ayahRange[0]}-${ayahRange[1]}) copied to clipboard.`,
        status: 'success',
        duration: 5000,
        isClosable: true,
      });
    } catch (err) {
      console.error('Failed to copy link:', err);
      toast({
        title: 'Failed to copy link',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  }, [surahInfo, ayahRange, generateShareableLink, toast]);

  const loadSavedSet = useCallback(
    (set) => {
      const startAyah = Number(set.rangeStart) || 1;
      const endAyah = Number(set.rangeEnd) || startAyah;
      onMemorizationSetsClose();
      isDraggingRangeRef.current = false;

      if (surahInfo && surahInfo.number === set.surahNumber && Array.isArray(selectedSurahData) && selectedSurahData.length > 0) {
        const ayahsInRange = selectedSurahData
          .filter((ayah) => ayah.numberInSurah >= startAyah && ayah.numberInSurah <= endAyah)
          .map((ayah) => ayah.numberInSurah);
        setIsBulkMode(true);
        setShowRangeBox(false);
        setAyahRange([startAyah, endAyah]);
        setSelectedAyahs(ayahsInRange);

        const endIdx = allAyahs.findIndex((ayah) => ayah.numberInSurah === endAyah);
        if (endIdx !== -1) {
          setVisibleAyahs((prev) => {
            const neededCount = Math.max(prev.length, endIdx + 1, ITEMS_PER_PAGE);
            return allAyahs.slice(0, neededCount);
          });
        }
        setLinkParams(null);
      } else {
        setSurahNumber(set.surahNumber);
        setLinkParams({
          surahNum: set.surahNumber,
          startAyah,
          endAyah,
        });
      }

      toast({
        title: `Loaded ${set.surahName} Ayahs ${startAyah}-${endAyah}`,
        status: 'info',
        duration: 3000,
        isClosable: true,
      });
    },
    [onMemorizationSetsClose, toast, surahInfo, selectedSurahData, allAyahs]
  );

  const loadFavoriteSurah = useCallback(
    (surah) => {
      onFavoritesClose();
      setIsBulkMode(false);
      setLinkParams(null);
      setSurahNumber(surah.surahNumber);
      toast({
        title: `Loaded favorite Surah: ${surah.englishName}`,
        status: 'info',
        duration: 3000,
        isClosable: true,
      });
    },
    [onFavoritesClose, toast]
  );

  const [jumpModalOpen, setJumpModalOpen] = useState(false);
  const [jumpTargetInput, setJumpTargetInput] = useState('1');
  const jumpTargetRef = useRef(null);
  const totalSurahAyahs = Number(surahInfo?.numberOfAyahs || selectedSurahData?.length || allAyahs?.length || 0);

  const handleJumpToAyah = useCallback((currentAyahNum) => {
    const maxAyah = totalSurahAyahs > 0 ? totalSurahAyahs : 1;
    const fallback = Math.min(Math.max(Number(currentAyahNum) || 1, 1), maxAyah);
    setJumpTargetInput(String(fallback));
    setJumpModalOpen(true);
  }, [totalSurahAyahs]);

  const executeJumpToAyah = useCallback((rawTarget) => {
    const maxAyah = totalSurahAyahs > 0 ? totalSurahAyahs : 1;
    const parsed = parseInt(String(rawTarget ?? '').trim(), 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.min(Math.max(parsed, 1), maxAyah);

    if (jumpRetryTimerRef.current) {
      clearTimeout(jumpRetryTimerRef.current);
      jumpRetryTimerRef.current = null;
    }

    const seq = ++jumpSeqRef.current;
    jumpTargetRef.current = clamped;
    jumpLockRef.current = { target: clamped, seq, until: Date.now() + 3500 };
    setJumpTargetInput(String(clamped));
    setJumpModalOpen(false);
    setResumedAyahNumber(clamped);

    if (Array.isArray(visibleAyahs) && Array.isArray(allAyahs) && clamped > visibleAyahs.length) {
      setVisibleAyahs(allAyahs);
    }

    if (isPlaying && Array.isArray(selectedSurahData) && selectedSurahData.length > 0) {
      const targetIdx = selectedSurahData.findIndex(
        (a) => Number(a?.numberInSurah) === clamped
      );
      const resolvedIdx = targetIdx !== -1 ? targetIdx : Math.min(clamped - 1, selectedSurahData.length - 1);
      if (resolvedIdx >= 0) {
        if (isPlayingBulkMode && Array.isArray(selectedAyahs) && selectedAyahs.length > 0) {
          const remainingNums = [...selectedAyahs]
            .map(Number)
            .filter((n) => n >= clamped)
            .sort((a, b) => a - b);
          const remainingIndices = remainingNums
            .map((n) => selectedSurahData.findIndex((a) => Number(a?.numberInSurah) === n))
            .filter((idx) => idx !== -1);
          if (remainingIndices.length > 0) {
            handleAyahClick(remainingIndices[0], remainingIndices);
          } else {
            handleAyahClick(resolvedIdx);
          }
        } else {
          handleAyahClick(resolvedIdx);
        }
      }
    }

    let attempts = 0;
    const scrollNow = () => {
      if (seq !== jumpSeqRef.current) return;
      attempts += 1;
      const lock = jumpLockRef.current;
      const target = (lock && Date.now() < lock.until && lock.target) ? lock.target : clamped;
      const el =
        document.getElementById(`ayah-${target}`) ||
        ayahRefs?.current?.[target] ||
        document.querySelector(`[data-ayah="${target}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        const prevAnchor = document.documentElement.style.overflowAnchor;
        document.documentElement.style.overflowAnchor = 'none';
        el.style.scrollMarginTop = window.innerWidth < 768 ? '136px' : '116px';
                el.scrollIntoView({ behavior: 'instant', block: 'start' });
        requestAnimationFrame(() => {
          document.documentElement.style.overflowAnchor = prevAnchor || '';
        });
        return;
      }
      if (attempts < 40) {
        jumpRetryTimerRef.current = setTimeout(scrollNow, 50);
      }
    };
    requestAnimationFrame(() => {
      if (seq !== jumpSeqRef.current) return;
      requestAnimationFrame(scrollNow);
    });
  }, [totalSurahAyahs, ayahRefs, visibleAyahs, allAyahs, selectedSurahData, isPlaying, isPlayingBulkMode, selectedAyahs, handleAyahClick]);

  useEffect(() => {
    if (isLoadingAyahs) return;
    const pending = pendingQuickJumpAyahRef.current;
    if (!pending) return;
    if (!Array.isArray(allAyahs) || allAyahs.length === 0) return;

    const clamped = Math.min(Math.max(pending, 1), allAyahs.length);
    pendingQuickJumpAyahRef.current = null;
    let fired = false;

    const seq = ++jumpSeqRef.current;
    jumpTargetRef.current = clamped;
    jumpLockRef.current = { target: clamped, seq, until: Date.now() + 4000 };

    if (Array.isArray(visibleAyahs) && clamped > visibleAyahs.length) {
      setVisibleAyahs(allAyahs);
    }

    const timer = setTimeout(() => {
      fired = true;
      executeJumpToAyah(clamped);
    }, 120);

    return () => {
      clearTimeout(timer);
      if (!fired && !pendingQuickJumpAyahRef.current) {
        pendingQuickJumpAyahRef.current = clamped;
      }
    };
  }, [isLoadingAyahs, allAyahs, visibleAyahs, surahNumber, executeJumpToAyah]);

  return (
    <>
      <Box w="full" minH="100vh" py={6} px={{ base: 2, md: 4 }}>
        <Flex justify="space-between" align="center" mb={6} flexDirection="row" gap={2}>
          <Heading size="xl" color={headingColor}>
            QalamQuran
          </Heading>

          <Flex
            display="flex"
            justify="flex-end"
            gap={1}
            alignItems="center"
            flexShrink={1}
            wrap="nowrap"
          >
            <IconButton
              display={{ base: 'none', md: 'flex' }}
              icon={colorMode === 'light' ? <FaMoon /> : <FaSun />}
              onClick={toggleColorMode}
              aria-label="Toggle theme"
              color={colorMode === 'dark' ? 'yellow.400' : headerActionColor}
              bg={headerActionBg}
              borderWidth="1px"
              borderColor={headerActionBorder}
              _hover={{ bg: headerActionHoverBg }}
              variant="outline"
            />
            {surahNumber && (
              <Tooltip label="Bulk Ayah Selection">
                <IconButton
                  h={{ base: '36px', md: '40px' }}
                  w={{ base: '36px', md: '40px' }}
                  minW={{ base: '36px', md: '40px' }}
                  icon={isBulkMode ? <MdBookmark /> : <MdBookmarkBorder />}
                  onClick={() => {
                    const nextBulkState = !isBulkMode;
                    setIsBulkMode(nextBulkState);
                    setShowRangeBox(nextBulkState);
                    setSelectedAyahs([]);
                    stopAudio();
                    if (surahInfo) {
                      setAyahRange([1, surahInfo.numberOfAyahs]);
                    } else {
                      setAyahRange([1, 1]);
                    }
                    if (nextBulkState) {
                      toast({
                        title: 'Bulk Ayah Selection Enabled',
                        description: 'Use the slider to select a range of ayahs.',
                        status: 'info',
                        duration: 3000,
                        isClosable: true,
                      });
                    }
                  }}
                  colorScheme={isBulkMode ? 'blue' : 'gray'}
                  variant="outline"
                  bg={headerActionBg}
                  borderColor={headerActionBorder}
                  _hover={{ bg: headerActionHoverBg }}
                  aria-label="Bulk mode"
                />
              </Tooltip>
            )}
            <Tooltip label="View Favorite Surahs">
              <IconButton
                display='inline-flex'
                h={{ base: '36px', md: '40px' }}
                w={{ base: '36px', md: '40px' }}
                minW={{ base: '36px', md: '40px' }}
                icon={<FaHeart color={favorites.length > 0 ? 'red' : 'gray'} />}
                onClick={onFavoritesOpen}
                variant="outline"
                bg={headerActionBg}
                borderColor={headerActionBorder}
                _hover={{ bg: headerActionHoverBg }}
                aria-label="Favorites"
              />
            </Tooltip>
            <Tooltip label="View Saved Ayah Sets">
              <IconButton
                display={{ base: 'none', md: 'inline-flex' }}
                icon={<FaRegClock color={memorizationSets.length > 0 ? 'green' : 'gray'} />}
                onClick={onMemorizationSetsOpen}
                variant="outline"
                bg={headerActionBg}
                borderColor={headerActionBorder}
                _hover={{ bg: headerActionHoverBg }}
                aria-label="Saved Memorization Sets"
              />
            </Tooltip>
            <Button
              ref={btnRef}
              display={{ base: 'none', md: 'flex' }}
              leftIcon={<MdSettings />}
              onClick={onOpen}
              bg={settingsButtonBg}
              color={settingsButtonColor}
              _hover={{ bg: settingsButtonHoverBg }}
            >
              Settings
            </Button>
            <Flex display={{ base: 'flex', md: 'none' }} alignItems="center" gap={1.5} flexShrink={0}>
              <IconButton
                h="36px"
                w="36px"
                minW="36px"
                icon={<FaRegClock color={memorizationSets.length > 0 ? '#38A169' : 'gray'} />}
                onClick={onMemorizationSetsOpen}
                variant="outline"
                bg={headerActionBg}
                borderColor={headerActionBorder}
                _hover={{ bg: headerActionHoverBg }}
                aria-label="View Saved Ayah Sets"
              />
              <IconButton
                h="36px"
                w="36px"
                minW="36px"
                icon={<MdSettings />}
                aria-label="Open Settings"
                onClick={onOpen}
                bg={settingsButtonBg}
                color={settingsButtonColor}
                _hover={{ bg: settingsButtonHoverBg }}
              />
            </Flex>
          </Flex>
        </Flex>

        {!offlineAvailability.isOnline && (
          <Flex
            align="center"
            justify="space-between"
            wrap="wrap"
            gap={2}
            px={4}
            py={2}
            bg="orange.900"
            color="orange.100"
            borderBottomWidth="1px"
            borderColor="orange.700"
            fontSize="xs"
          >
            <Text fontWeight="medium">
              Offline — showing saved content only
            </Text>
            <Flex align="center" gap={2}>
              <Badge colorScheme="teal">
                Text Ready: {offlineAvailability.textSurahs?.size || 0} Surahs
              </Badge>
              <Badge colorScheme="purple">
                Audio Ready: {offlineAvailability.audioSurahs?.size || 0} Surahs
              </Badge>
              <Button size="xs" variant="outline" colorScheme="orange" onClick={onOfflineDrawerOpen}>
                Inspect
              </Button>
            </Flex>
          </Flex>
        )}
        {showHeader && surahInfo && (
          <Box
            position="sticky"
            top="0"
            zIndex="banner"
            bg={modalBg}
            p={4}
            borderBottomWidth="1px"
            borderColor={borderColor}
            textAlign="center"
            opacity={headerOpacity}
            transition="opacity 0.2s ease-in-out"
          >
            <Heading as="h2" size="lg" color={headingColor} mb={1}>
              {surahInfo.englishName}
            </Heading>
            <Text fontSize="md" color={grayTextColor}>
              {surahInfo.englishNameTranslation} | Revelation: {surahInfo.revelationType} | Ayahs:{' '}
              {surahInfo.numberOfAyahs}
            </Text>
          </Box>
        )}

        <Card mt={6} mb={6} bg={modalBg} borderColor={borderColor} borderWidth="1px">
          <CardBody>
            <Grid
              templateColumns={{ base: '1fr', md: '2fr 3fr' }}
              gap={{ base: 4, md: 6 }}
              alignItems="center"
            >
              <GridItem>
                <FormControl>
                  <FormLabel color={optionColor}>Select Surah</FormLabel>
                  <Select
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '') {
                        setSurahNumber(null);
                        handleSurahChange(null);
                      } else {
                        autoPlayNextSurahRef.current = false;
                        setSurahNumber(parseInt(value, 10));
                      }
                    }}
                    placeholder="Choose a Surah"
                    size="lg"
                    variant="filled"
                    value={surahNumber || ''}
                    focusBorderColor="brand.500"
                    bg={inputBg}
                    borderColor={inputBorder}
                    color={optionColor}
                  >
                    {surahs.map((surah) => (
                      <option
                        value={surah.number}
                        key={surah.number}
                        style={{ backgroundColor: optionBg, color: optionColor }}
                      >
                        {cachedSurahs.has(surah.number) ? '• ' : ''}
                        {surah.number}. {surah.englishName} ({surah.name})
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </GridItem>
              <GridItem>
                <Flex direction="column" gap={4}>
                  <Wrap spacing={2} justify={{ base: 'center', md: 'flex-start' }}>
                    {currentLanguages.map((lang) => (
                      <WrapItem key={lang}>
                        <Tag size="md" colorScheme="blue" borderRadius="full">
                          <TagLeftIcon as={FaLanguage} />
                          <TagLabel>{TRANSLATION_NAMES[lang] || lang}</TagLabel>
                        </Tag>
                      </WrapItem>
                    ))}
                    <WrapItem display={{ base: 'none', sm: 'inline-flex' }}>
                      <Tag
                        size="md"
                        variant="subtle"
                        colorScheme="gray"
                        borderRadius="full"
                        title="Active Arabic script (change in Settings)"
                      >
                        <TagLabel>
                          {/indopak|nastaleeq/i.test(selectedFont || '') || arabicScript === 'quran-indopak'
                            ? 'IndoPak (Arabic Script)'
                            : /me quran/i.test(selectedFont || '') || arabicScript === 'me-quran'
                              ? 'Simple Madani (Arabic Script)'
                              : /uthman taha/i.test(selectedFont || '')
                                ? 'Uthman Taha (Arabic Script)'
                                : 'Hafs (Arabic Script)'}
                        </TagLabel>
                      </Tag>
                    </WrapItem>
                  </Wrap>
                  <Flex wrap="wrap" gap={2} justify={{ base: 'center', md: 'flex-start' }}>
                    {isBulkMode && selectedSurahData && selectedAyahs.length > 0 && (
                      <>
                        <Button
                          leftIcon={<MdBookmark />}
                          colorScheme="orange"
                          onClick={handleSaveSelection}
                          size="sm"
                        >
                          Save
                        </Button>
                        <Tooltip label="Copy shareable link for this range">
                          <IconButton
                            icon={<FaShare />}
                            size="sm"
                            colorScheme="teal"
                            onClick={handleDirectShare}
                            aria-label="Share memorization set"
                          />
                        </Tooltip>
                      </>
                    )}
                    {surahNumber && (
                      <IconButton
                        icon={isFavorited ? <FaHeart color="red" /> : <FaRegHeart />}
                        onClick={toggleFavorite}
                        aria-label="Toggle favorite"
                        colorScheme={isFavorited ? 'red' : 'gray'}
                        variant="ghost"
                      />
                    )}
                  </Flex>
                </Flex>
              </GridItem>
            </Grid>
          </CardBody>
        </Card>

        {isLoadingAyahs ? (
          <Center py={10}>
            <Spinner size="xl" color="brand.500" thickness="4px" />
            <Text ml={4} fontSize="lg" color={optionColor}>
              Loading Ayahs...
            </Text>
          </Center>
        ) : errorMessage && !selectedSurahData ? (
          <Text color="red.500" textAlign="center" fontSize="lg">
            {errorMessage}
          </Text>
        ) : (
          selectedSurahData && (
            <Stack spacing={4}>
              {isBulkMode && showRangeBox && surahInfo && surahInfo.numberOfAyahs > 0 && (
                <Box
                  position="sticky"
                  top={{ base: '68px', md: '76px' }}
                  zIndex={15}
                  p={4}
                  borderWidth="1px"
                  borderRadius="lg"
                  mb={4}
                  bg={bulkModeBoxBg}
                  borderColor={borderColor}
                  boxShadow="md"
                  maxW="100%"
                  overflowX="hidden"
                >
                  <FormLabel color={optionColor} mt={5} mb={3}>
                    Select Ayah Range ({ayahRange[0]} to {ayahRange[1]})
                  </FormLabel>
                  <Box px={2}>
                    <RangeSlider
                      aria-label="Select ayah range"
                      min={1}
                      max={surahInfo.numberOfAyahs}
                      step={1}
                      value={ayahRange}
                      onChange={(val) => {
                        isDraggingRangeRef.current = true;
                        setAyahRange(val);
                      }}
                      onChangeEnd={(val) => {
                        isDraggingRangeRef.current = false;
                        handleAyahRangeChange(val);
                      }}
                      colorScheme="green"
                    >
                      <RangeSliderTrack>
                        <RangeSliderFilledTrack />
                      </RangeSliderTrack>
                      <Tooltip
                        hasArrow
                        bg="green.500"
                        color="white"
                        placement="top"
                        label={`${ayahRange[0]}`}
                      >
                        <RangeSliderThumb index={0} aria-label="Minimum ayah" />
                      </Tooltip>
                      <Tooltip
                        hasArrow
                        bg="green.500"
                        color="white"
                        placement="top"
                        label={`${ayahRange[1]}`}
                      >
                        <RangeSliderThumb index={1} aria-label="Maximum ayah" />
                      </Tooltip>
                    </RangeSlider>
                  </Box>
                  <Flex gap={2} mt={3} wrap="wrap" align="center">
                    <Button
                      onClick={() => handleAyahRangeChange([1, surahInfo.numberOfAyahs])}
                      size="sm"
                    >
                      Select All
                    </Button>
                    {selectedAyahs.length > 0 && (
                      <>
                        <Button
                          leftIcon={<MdBookmark />}
                          colorScheme="orange"
                          size="sm"
                          onClick={handleSaveSelection}
                        >
                          Save
                        </Button>
                        <Tooltip label="Copy shareable link for this range">
                          <IconButton
                            icon={<FaShare />}
                            size="sm"
                            aria-label="Copy shareable link"
                            onClick={() => {
                              const start = Math.min(...selectedAyahs);
                              const end = Math.max(...selectedAyahs);
                              const url = generateShareableLink(surahInfo.number, start, end);
                              navigator.clipboard?.writeText(url);
                              toast({
                                title: 'Link copied!',
                                description: 'Shareable range link copied to clipboard.',
                                status: 'success',
                                duration: 2500,
                                isClosable: true,
                              });
                            }}
                          />
                        </Tooltip>
                      </>
                    )}
                  </Flex>
                </Box>
              )}

              {visibleAyahs
                .filter((ayah) =>
                  isBulkMode
                    ? ayah.numberInSurah >= ayahRange[0] && ayah.numberInSurah <= ayahRange[1]
                    : true
                )
                .map((ayah, index) => {
                  const isSelected = selectedAyahs.includes(ayah.numberInSurah);
                  const isTafsirVisible = visibleTafsirAyah === ayah.numberInSurah;  return (
                    <AyahCard
                      key={ayah.number}
                      ayah={ayah}
                      index={index}
                      currentlyPlayingAyahIndex={currentlyPlayingAyahIndex}
                    isPlayed={Boolean(playedAyahs && (typeof playedAyahs.has === 'function' ? playedAyahs.has(`${surahNumber}:${ayah.numberInSurah}`) : playedAyahs[`${surahNumber}:${ayah.numberInSurah}`]))}
                      isSelected={isSelected}
                      toggleAyahSelection={() => toggleAyahSelection(ayah.numberInSurah)}
                      onAudioAction={() => { markAyahPlayed(`${surahNumber}:${ayah.numberInSurah}`); playOrStopAyah(ayah.numberInSurah); }}
                      stopAudio={stopAudio}
                      ayahRefs={ayahRefs}
                      highlightColor={highlightColor}
                      arabicFontSize={arabicFontSize}
                      translationFontSize={translationFontSize}
                      grayTextColor={grayTextColor}
                      arabicTextColor={arabicTextColor}
                      cachedAyahAudio={cachedAyahAudio}
                      arabicScript={arabicScript}
                      fontFamily={selectedFont}
                      translationNames={TRANSLATION_NAMES}
                      surahName={surahInfo?.englishName || ''}
                      onViewTafsir={toggleTafsir}
                      isTafsirVisible={isTafsirVisible}
                      surahInfo={surahInfo}
                      selectedTafsirs={selectedTafsirs}
                      tafsirNames={TAFSIR_NAMES}
                      currentLanguages={currentLanguages}
                      ref={(el) => {
                        ayahRefs.current[ayah.numberInSurah] = el;
                      }}
                      isPlayingBulkMode={isPlayingBulkMode}
                      isLastResumed={resumedAyahNumber === ayah.numberInSurah}
                      onOpenSettings={onOpen}
                      onShareAyah={handleShareAyah}
                      onJumpToAyah={handleJumpToAyah}
                      onDownloadAyah={handleDownloadAyah}
                    />
                  );
                })}
            </Stack>
          )
        )}
      </Box>

      {showScrollToTop && (
        <IconButton
          aria-label="Scroll to top"
          icon={<FaArrowUp />}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          position="fixed"
          bottom="20px"
          right="20px"
          size="lg"
          bg={scrollButtonBg}
          color={scrollButtonColor}
          _hover={{ bg: 'darkGreen' }}
          zIndex="99999"
          boxShadow={scrollButtonShadow}
        />
      )}

      <UI.SettingsDrawer
        isOpen={isOpen}
        onClose={handleSettingsClose}
        btnRef={btnRef}
        colorMode={colorMode}
        toggleColorMode={toggleColorMode}
        currentReciter={currentReciter}
        setCurrentReciter={setCurrentReciter}
        selectedFont={selectedFont}
        setSelectedFont={setSelectedFont}
        setArabicScript={setArabicScript}
        currentLanguages={currentLanguages}
        setCurrentLanguages={setCurrentLanguages}
        selectedTafsirs={selectedTafsirs}
        setSelectedTafsirs={setSelectedTafsirs}
        tempArabicFontSize={tempArabicFontSize}
        setTempArabicFontSize={setTempArabicFontSize}
        debouncedSetArabicFontSize={debouncedSetArabicFontSize}
        tempTranslationFontSize={tempTranslationFontSize}
        setTempTranslationFontSize={setTempTranslationFontSize}
        debouncedSetTranslationFontSize={debouncedSetTranslationFontSize}
        toast={toast}
        stopAudio={stopAudio}
      />

      <UI.FavoritesModal
        isOpen={isFavoritesOpen}
        onClose={onFavoritesClose}
        favorites={favorites}
        setFavorites={setFavorites}
        loadFavoriteSurah={loadFavoriteSurah}
      />

      <UI.MemorizationSetsModal
        isOpen={isMemorizationSetsOpen}
        onClose={onMemorizationSetsClose}
        memorizationSets={memorizationSets}
        setMemorizationSets={setMemorizationSets}
        loadSavedSet={loadSavedSet}
        handleShareSet={handleShareSet}
      />

      <SurahCompleteModal
        isOpen={isSurahCompleteModalOpen}
        onClose={() => setIsSurahCompleteModalOpen(false)}
        repeatSurah={repeatSurah}
        playNextSurah={playNextSurah}
        currentSurahName={currentSurahName}
        nextSurahName={nextSurahName}
      />
      <Modal isOpen={jumpModalOpen} onClose={() => setJumpModalOpen(false)} isCentered size="xs" returnFocusOnClose={false}>
        <ModalOverlay />
        <ModalContent bg="gray.800" color="white" borderWidth="1px" borderColor="gray.700">
          <ModalHeader fontSize="md">Jump to Ayah</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Stack spacing={3}>
              <Text fontSize="xs" color="gray.400">
                {totalSurahAyahs > 0 ? `Select an Ayah (1–${totalSurahAyahs})` : 'Select an Ayah'}
              </Text>
              <Select
                value={jumpTargetInput}
                onChange={(e) => setJumpTargetInput(e.target.value)}
                autoFocus
              >
                {Array.from({ length: Math.max(totalSurahAyahs, 1) }, (_, idx) => idx + 1).map((num) => (
                  <option key={num} value={String(num)} style={{ color: 'black' }}>
                    Ayah {num}
                  </option>
                ))}
              </Select>
              <HStack spacing={2} wrap="wrap">
                <Button size="xs" variant="outline" onClick={() => executeJumpToAyah((parseInt(jumpTargetInput, 10) || 1) - 5)}>-5</Button>
                <Button size="xs" variant="outline" onClick={() => executeJumpToAyah((parseInt(jumpTargetInput, 10) || 1) + 5)}>+5</Button>
                <Button size="xs" variant="ghost" onClick={() => executeJumpToAyah(1)}>Start</Button>
                {totalSurahAyahs > 0 && (
                  <Button size="xs" variant="ghost" onClick={() => executeJumpToAyah(totalSurahAyahs)}>End</Button>
                )}
              </HStack>
            </Stack>
          </ModalBody>
          <ModalFooter gap={2}>
            <Button size="sm" variant="ghost" onClick={() => setJumpModalOpen(false)}>Cancel</Button>
            <Button size="sm" colorScheme="teal" onClick={() => executeJumpToAyah(jumpTargetInput)}>Go</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
      <OfflineAudioDrawer
        isOpen={isOfflineDrawerOpen}
        onClose={onOfflineDrawerClose}
        surahs={surahs}
        cachedAyahAudioSet={cachedAyahAudio}
        onJumpToAyah={(targetSurah, targetAyah) => {
          if (Number(targetSurah) !== Number(surahNumber)) {
            handleSurahChange(String(targetSurah), arabicScript);
          }
          if (targetAyah) {
            executeJumpToAyah(targetAyah);
          }
        }}
      />
      <QuickJumpBar
        surahs={surahs}
        currentSurahNumber={surahNumber}
        currentSurahName={currentSurahName}
        currentAyahNumber={
          (typeof isPlaying !== 'undefined' && isPlaying && selectedSurahData?.[currentlyPlayingAyahIndex]?.numberInSurah) ||
          visibleAyahNumber ||
          1
        }
        onSelectSurah={handleQuickJumpSurahSelect}
        onJumpToAyah={executeJumpToAyah}
      />
    </>
  );
};

export default QuranReaderPage;
