import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import axios from "axios";
import {
  Box, Select, Card, CardBody, Heading, Text, Stack, Center, IconButton,
  Tooltip, useToast, Grid, GridItem, Flex, Spinner, useDisclosure, useColorModeValue,
  Button, FormControl, FormLabel, Wrap, WrapItem, Tag, TagLabel, TagLeftIcon, RangeSlider,
  RangeSliderTrack, RangeSliderFilledTrack, RangeSliderThumb,
} from '@chakra-ui/react';
import { useLocation, useNavigate } from "react-router-dom";
import { Howl } from 'howler';
import { FaPlay, FaPause, FaStop, FaHeart, FaRegHeart, FaSun, FaMoon, FaShare, FaRegClock, FaArrowUp, FaLanguage } from 'react-icons/fa';
import { MdSettings, MdBookmark, MdBookmarkBorder, MdMenu } from 'react-icons/md';
import localforage from 'localforage';
import AyahCard from './AyahCard';
import * as UI from './UIComponents';

const QuranReaderPage = ({ colorMode, toggleColorMode }) => {
  const [selectedSurahData, setSelectedSurahData] = useState(null);
  const [surahs, setSurahs] = useState([]);
  const [surahNumber, setSurahNumber] = useState(null);
  const [surahInfo, setSurahInfo] = useState(null);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isFavoritesOpen, onOpen: onFavoritesOpen, onClose: onFavoritesClose } = useDisclosure();
  const { isOpen: isMemorizationSetsOpen, onOpen: onMemorizationSetsOpen, onClose: onMemorizationSetsClose } = useDisclosure();
  const { isOpen: isMenuOpen, onOpen: onMenuOpen, onClose: onMenuClose } = useDisclosure();

  const [selectedTafsirs, setSelectedTafsirs] = useState(['Ibn Kathir']);
  const [currentLanguages, setCurrentLanguages] = useState(['en.sahih']);
  const [currentReciter, setCurrentReciter] = useState('ar.alafasy');
  const [arabicScript, setArabicScript] = useState('quran-uthmani');
  const [selectedFont, setSelectedFont] = useState('KFGQPC HAFS Uthmanic Script Regular');
  const [arabicFontSize, setArabicFontSize] = useState(45);
  const [translationFontSize, setTranslationFontSize] = useState(16);

  const [favorites, setFavorites] = useState([]);
  const [favoritesLoaded, setFavoritesLoaded] = useState(false);
  const [memorizationSets, setMemorizationSets] = useState([]);
  const [setsLoaded, setSetsLoaded] = useState(false);

  const [cachedAyahAudio, setCachedAyahAudio] = useState(new Set());
  const [audioCacheLoaded, setAudioCacheLoaded] = useState(false);

  const [cachedSurahs, setCachedSurahs] = useState(new Set());

  const [linkParams, setLinkParams] = useState(null);

  const { isOpen: isEndOfSurahPromptOpen, onOpen: onEndOfSurahPromptOpen, onClose: onEndOfSurahPromptClose } = useDisclosure();
  const [timerId, setTimerId] = useState(null);

  const [visibleTafsirAyah, setVisibleTafsirAyah] = useState(null);
  const [replayCount, setReplayCount] = useState(1);
  const [currentReplayLoop, setCurrentReplayLoop] = useState(0);
  const replayLoopRef = useRef(currentReplayLoop);

  useEffect(() => {
    replayLoopRef.current = currentReplayLoop;
  }, [currentReplayLoop]);

  const [showScrollToTop, setShowScrollToTop] = useState(false);

  // ✅ New state to manage the visibility and opacity of the fixed header
  const [showHeader, setShowHeader] = useState(false);
  const [headerOpacity, setHeaderOpacity] = useState(0);

  const btnRef = useRef();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [selectedAyahs, setSelectedAyahs] = useState([]);
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [ayahRange, setAyahRange] = useState([1, 1]);

  const [isLoadingSurahs, setIsLoadingSurahs] = useState(true);
  const [isLoadingAyahs, setIsLoadingAyahs] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const currentSoundRef = useRef(null);
  const nextSoundRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentlyPlayingAyahIndex, setCurrentlyPlayingAyahIndex] = useState(null);
  const ayahRefs = useRef({});

  const [audioHowl, setAudioHowl] = useState(null);

  const highlightColor = useColorModeValue('yellow.100', 'blue.700');

  const everyAyahReciterMap = useMemo(() => ({
    'ar.alafasy': 'Alafasy_128kbps',
    'ar.abdulbasit': 'Abdul_Basit_Murattal_192kbps',
    'ar.husary': 'Husary_128kbps',
    'ar.ayyoub': 'Muhammad_Ayyoub_128kbps',
    'ar.qatami': 'Nasser_Alqatami_128kbps',
    'ar.dussary': 'Yasser_Ad-Dussary_128kbps',
    'ar.hani': 'Hani_Rifai_192kbps',
    'ar.tunaiji': 'khalefa_al_tunaiji_64kbps',
    'ar.juhany': 'Abdullaah_3awwaad_Al-Juhaynee_128kbps',
    'ar.shuraym': 'Saood_ash-Shuraym_64kbps',
    'ar.sudais': 'Abdurrahmaan_As-Sudais_64kbps',
    'ar.jaber': 'Ali_Jaber_64kbps',
    'ar.ajmi': 'ahmed_ibn_ali_al_ajamy_128kbps',
    'ibrahim_aldosary': 'warsh/warsh_ibrahim_aldosary_128kbps',
    'ar.ghamadi': 'Ghamadi_40kbps',
    'ar.maher': 'MaherAlMuaiqly128kbps',
    'ar.minshawy': 'Minshawy_Murattal_128kbps',
    'en.walk': 'English/Sahih_Intnl_Ibrahim_Walk_192kbps',
    'ur.khan': 'translations/urdu_shamshad_ali_khan_46kbps',
    'bosnian': 'translations/besim_korkut_ajet_po_ajet',
    'persian': 'translations/Makarem_Kabiri_16Kbps',
  }), []);

  const headingColor = useColorModeValue('darkGreen', 'gold');
  const surahInfoBg = useColorModeValue('blue.50', 'blue.900');
  const surahInfoTextColor = useColorModeValue('darkGreen', 'gold');
  const bulkModeBoxBg = useColorModeValue('gray.50', 'gray.700');
  const modalBg = useColorModeValue('white', 'gray.700');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const inputBg = useColorModeValue('white', 'dark.inputBg');
  const inputBorder = useColorModeValue('gray.200', 'gray.600');
  const optionColor = useColorModeValue('gray.800', 'dark.optionColor');
  const grayTextColor = useColorModeValue('gray.600', 'gray.400');
  const arabicTextColor = useColorModeValue('darkGreen', 'gold');
  const settingsButtonBg = useColorModeValue('darkGreen', 'gold');
  const settingsButtonColor = useColorModeValue('white', 'black');
  const settingsButtonHoverBg = useColorModeValue('gray.600', 'gray.700');
  const mobileMenuButtonBg = useColorModeValue('darkGreen', 'gold');
  const mobileMenuButtonColor = useColorModeValue('white', 'black');
  const mobileMenuButtonHoverBg = useColorModeValue('gray.600', 'gray.700');
  const scrollButtonBg = useColorModeValue('darkGreen', 'gold');
  const scrollButtonColor = useColorModeValue('white', 'white');
  const scrollButtonShadow = useColorModeValue('lg', 'lg');
  const cachedSurahColor = useColorModeValue('gray.400', 'gray.500');
  const optionBg = useColorModeValue('white', '#2d3748');

  const API_BASE_URL = 'https://api.alquran.cloud/v1';

  const translationNames = {
    'en.pickthall': "Pickthall",
    'en.yusufali': "Yusuf Ali",
    'en.sahih': "Sahih International",
    'en.transliteration': "Transliteration",
    'ur.maududi': "Maududi (Urdu)",
    'fr.hamidullah': "Hamidullah (French)",
    'bn.bengali': "Muhiuddin Khan (Bengali)",
    'zh.jian': "Ma Jian (Chinese)",
    'de.aburida': "Abu Rida (German)",
    'hi.hindi': "Suhel Farooq Khan and Saifur Rahman Nadwi (Hindi)",
    'it.piccardo': "Hamza Roberto Piccardo (Italian)",
    'so.abduh': "Mahmud Muhammad Abduh (Somalian)",
    'ru.kuliev': "Elmir Kuliev (Russian)",
    'es.cortes': "Julio Cortes (Spanish)",
    'tr.diyanet': "Diyanet Isleri Baskanligi (Turkish)",
    'id.indonesian': "Bahasa (Indonesia)"
  };

  const tafsirNames = useMemo(() => ({
    'Ibn Kathir': 'Ibn Kathir',
    'Maarif Ul Quran': 'Maarif Ul Quran',
    'Tazkirul Quran': 'Tazkirul Quran',
  }), []);

  const toggleTafsir = useCallback((ayahNumber) => {
    setVisibleTafsirAyah(prev => prev === ayahNumber ? null : ayahNumber);
  }, []);

  const debounce = (func, delay) => {
    let timeout;
    return function(...args) {
      const context = this;
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(context, args), delay);
    };
  };

  useEffect(() => {
    const loadStateFromDb = async () => {
      try {
        const savedLangs = await localforage.getItem('Qlangs');
        if (savedLangs) setCurrentLanguages(savedLangs);
        const savedTafsirs = await localforage.getItem('Qtafsirs');
        if (savedTafsirs) setSelectedTafsirs(savedTafsirs);
        const savedReciter = await localforage.getItem('RecitorSet');
        if (savedReciter) setCurrentReciter(savedReciter);
        const savedScript = await localforage.getItem('arabicScript');
        if (savedScript) setArabicScript(savedScript);
        const savedArabicFontSize = await localforage.getItem('arabicFontSize');
        if (savedArabicFontSize) setArabicFontSize(savedArabicFontSize);
        const savedTranslationFontSize = await localforage.getItem('translationFontSize');
        if (savedTranslationFontSize) setTranslationFontSize(savedTranslationFontSize);
        const savedFavorites = await localforage.getItem('quranFavorites');
        if (savedFavorites) setFavorites(savedFavorites);
        const savedMemorizationSets = await localforage.getItem('quranMemorizationSets');
        if (savedMemorizationSets) setMemorizationSets(savedMemorizationSets);
        const savedAudioCache = await localforage.getItem('cachedAyahAudio');
        if (savedAudioCache) {
          setCachedAyahAudio(new Set(savedAudioCache));
        }
      } catch (err) {
        console.error('Error loading state from localforage:', err);
      }
    };
    loadStateFromDb();
  }, []);

  useEffect(() => {
    const loadFavorites = async () => {
      try {
        const savedFavorites = await localforage.getItem('quranFavorites');
        if (savedFavorites) {
          setFavorites(savedFavorites);
        }
      } catch (err) {
        console.error("Error loading favorites:", err);
      } finally {
        setFavoritesLoaded(true);
      }
    };
    loadFavorites();
  }, []);

  useEffect(() => {
    if (favoritesLoaded) {
      (async () => {
        try {
          await localforage.setItem('quranFavorites', favorites);
        } catch (err) {
          console.error("Error saving favorites:", err);
        }
      })();
    }
  }, [favorites, favoritesLoaded]);

  const toggleFavorite = useCallback(async () => {
    if (!surahNumber) return;

    const surahNum = parseInt(surahNumber, 10);
    let newFavorites;

    const exists = favorites.some(fav => fav.surahNumber === surahNum);
    if (exists) {
      newFavorites = favorites.filter(fav => fav.surahNumber !== surahNum);
      toast({
        title: "Removed from favorites",
        status: "info",
        duration: 2000,
        isClosable: true,
      });
    } else {
      const surah = surahs.find(s => s.number === surahNum);
      if (!surah) return;

      newFavorites = [
        ...favorites,
        {
          surahNumber: surah.number,
          name: surah.name,
          englishName: surah.englishName,
          numberOfAyahs: surah.numberOfAyahs,
          timestamp: Date.now(),
        },
      ];
      toast({
        title: "Added to favorites",
        status: "success",
        duration: 2000,
        isClosable: true,
      });
    }
    setFavorites(newFavorites);
  }, [surahNumber, favorites, surahs, toast]);

  const isFavorited = useCallback(() => {
    const surahNum = parseInt(surahNumber, 10);
    return surahNum && favorites.some(fav => fav.surahNumber === surahNum);
  }, [surahNumber, favorites]);

  useEffect(() => {
    localforage.setItem('quranMemorizationSets', memorizationSets);
  }, [memorizationSets]);

  useEffect(() => {
    localforage.setItem('Qtafsirs', selectedTafsirs);
  }, [selectedTafsirs]);

  useEffect(() => {
    localforage.setItem('arabicFontSize', arabicFontSize);
  }, [arabicFontSize]);

  useEffect(() => {
    localforage.setItem('translationFontSize', translationFontSize);
  }, [translationFontSize]);

  useEffect(() => {
    localforage.setItem('arabicScript', arabicScript);
  }, [arabicScript]);

  useEffect(() => {
    localforage.setItem('Qlangs', currentLanguages);
  }, [currentLanguages]);

  useEffect(() => {
    localforage.setItem('RecitorSet', currentReciter);
  }, [currentReciter]);

  // ✅ New useEffect to control header visibility and opacity based on scroll position
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const scrollThreshold = 100;

      if (surahInfo) {
        if (scrollY > scrollThreshold) {
          setShowHeader(true);
          setHeaderOpacity(Math.min(1, (scrollY - scrollThreshold) / 200));
        } else {
          setShowHeader(false);
          setHeaderOpacity(0);
        }
      }

      if (scrollY > 200) {
        setShowScrollToTop(true);
      } else {
        setShowScrollToTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [surahInfo]);

  useEffect(() => {
    if (surahNumber) {
      handleSurahChange(String(surahNumber));
    }
  }, [currentLanguages]);

  useEffect(() => {
    const loadSets = async () => {
      try {
        const savedSets = await localforage.getItem('memorizationSets');
        if (savedSets) {
          setMemorizationSets(savedSets);
        }
      } catch (err) {
        console.error("Error loading memorization sets:", err);
      } finally {
        setSetsLoaded(true);
      }
    };
    loadSets();
  }, []);

  useEffect(() => {
    if (setsLoaded) {
      (async () => {
        try {
          await localforage.setItem('memorizationSets', memorizationSets);
        } catch (err) {
          console.error("Error saving memorization sets:", err);
        }
      })();
    }
  }, [memorizationSets, setsLoaded]);

  useEffect(() => {
    const loadAudioCache = async () => {
      try {
        const savedCache = await localforage.getItem('cachedAyahAudio');
        if (savedCache) {
          setCachedAyahAudio(new Set(Array.isArray(savedCache) ? savedCache : []));
        }
      } catch (err) {
        console.error("Error loading cached audio:", err);
      } finally {
        setAudioCacheLoaded(true);
      }
    };
    loadAudioCache();
  }, []);

  useEffect(() => {
    if (audioCacheLoaded) {
      (async () => {
        try {
          await localforage.setItem('cachedAyahAudio', Array.from(cachedAyahAudio));
        } catch (err) {
          console.error("Error saving cached audio:", err);
        }
      })();
    }
  }, [cachedAyahAudio, audioCacheLoaded]);

  useEffect(() => {
    return () => {
      if (currentSoundRef.current) {
        currentSoundRef.current.stop();
        currentSoundRef.current.unload();
        currentSoundRef.current = null;
      }
      if (nextSoundRef.current) {
        nextSoundRef.current.unload();
        nextSoundRef.current = null;
      }
    };
  }, []);

  const getAyahAudioUrl = useCallback((surahNum, ayahNumInSurah, reciterId) => {
    const everyAyahFolder = everyAyahReciterMap[reciterId];
    if (everyAyahFolder) {
      const formattedSurahNum = surahNum.toString().padStart(3, '0');
      const formattedAyahNum = ayahNumInSurah.toString().padStart(3, '0');
      return `https://everyayah.com/data/${everyAyahFolder}/${formattedSurahNum}${formattedAyahNum}.mp3`;
    }
    return '';
  }, [everyAyahReciterMap]);

  const stopAudio = useCallback(() => {
    if (currentSoundRef.current) {
      currentSoundRef.current.stop();
      currentSoundRef.current.unload();
      currentSoundRef.current = null;
    }
    if (nextSoundRef.current) {
      nextSoundRef.current.unload();
      nextSoundRef.current = null;
    }
    setIsPlaying(false);
    setCurrentlyPlayingAyahIndex(null);
  }, []);

  const preloadNextAyah = useCallback((nextIndexInSelectedSurahData) => {
    if (!selectedSurahData || nextIndexInSelectedSurahData >= selectedSurahData.length) return;
    const nextAyah = selectedSurahData[nextIndexInSelectedSurahData];
    if (!nextAyah || typeof nextAyah.numberInSurah === 'undefined' || nextAyah.numberInSurah === null) {
      console.warn('Skipping preload: Next ayah data is invalid or missing numberInSurah.', nextAyah);
      nextSoundRef.current = null;
      return;
    }
    const nextSrc = getAyahAudioUrl(surahNumber, nextAyah.numberInSurah, currentReciter);
    if (nextSrc && nextSoundRef.current) {
      nextSoundRef.current.unload();
    }
    if (nextSrc) {
      nextSoundRef.current = new Howl({
        src: [nextSrc],
        html5: true,
        preload: true,
        onloaderror: (id, error) => {
          console.error(`Failed to preload next ayah (${nextAyah.numberInSurah}):`, error);
          nextSoundRef.current = null;
        }
      });
    }
  }, [selectedSurahData, surahNumber, currentReciter, getAyahAudioUrl]);

  const handleAyahClick = useCallback(async (index, customPlaylistIndices = null) => {
    console.log(`[LOG] handleAyahClick called for index: ${index}`);
    if (!selectedSurahData) {
      console.warn('[WARN] No surah data available in handleAyahClick.');
      return;
    }
    const ayah = selectedSurahData[index];
    if (!ayah || typeof ayah.numberInSurah === 'undefined' || ayah.numberInSurah === null) {
      console.error(`[ERROR] Invalid Ayah object or numberInSurah at index ${index}. Skipping playback.`);
      if (customPlaylistIndices) {
        const currentPos = customPlaylistIndices.indexOf(index);
        if (currentPos < customPlaylistIndices.length - 1) {
          handleAyahClick(customPlaylistIndices[currentPos + 1], customPlaylistIndices);
        } else {
          stopAudio();
        }
      } else {
        stopAudio();
      }
      return;
    }

    if (!navigator.onLine) {
      toast({
          title: "Network Disconnected",
          description: "You are currently offline. Please reconnect to play audio.",
          status: "error",
          duration: 5000,
          isClosable: true,
      });
      stopAudio();
      return;
    }

    console.log(`[LOG] Playing audio for Surah ${surahNumber}, Ayah ${ayah.numberInSurah}.`);
    const newSrc = getAyahAudioUrl(surahNumber, ayah.numberInSurah, currentReciter);
    if (!newSrc) {
      console.warn('[WARN] No audio URL available for this ayah. Skipping playback.');
      if (customPlaylistIndices) {
        const currentPos = customPlaylistIndices.indexOf(index);
        if (currentPos < customPlaylistIndices.length - 1) {
          handleAyahClick(customPlaylistIndices[currentPos + 1], customPlaylistIndices);
        } else {
          stopAudio();
        }
      } else {
        stopAudio();
      }
      return;
    }
    if (currentlyPlayingAyahIndex === index && isPlaying) {
      console.log('[LOG] Toggling pause/stop for current ayah.');
      stopAudio();
    } else {
      stopAudio();
      currentSoundRef.current = new Howl({
        src: [newSrc],
        html5: true,
        onload: () => {
          console.log(`[LOG] Audio for Ayah ${ayah.numberInSurah} loaded.`);
          setCachedAyahAudio(prev => new Set(prev).add(ayah.number));
        },
        onend: () => handleAudioEnd(index, customPlaylistIndices),
        onplay: () => {
          const nextIndexForPreload = customPlaylistIndices
            ? customPlaylistIndices.indexOf(index) + 1
            : index + 1;
          preloadNextAyah(nextIndexForPreload);
        },
        onplayerror: (id, error) => {
          console.error(`[ERROR] Error playing audio for Ayah ${ayah.numberInSurah}:`, error);
          stopAudio();
        },
        onloaderror: async (id, error) => {
          console.error(`[ERROR] Error loading audio for Ayah ${ayah.numberInSurah} (URL: ${newSrc}):`, error);
          stopAudio();

          if (navigator.onLine) {
            console.log(`[LOG] Retrying download for Ayah ${ayah.numberInSurah}...`);
            setTimeout(() => {
              handleAyahClick(index, customPlaylistIndices);
            }, 1000);
          } else {
            console.warn(`[WARN] Network is offline. Aborting retry for Ayah ${ayah.numberInSurah}.`);
            toast({
                title: "Network Disconnected",
                description: "Please check your internet connection.",
                status: "error",
                duration: null,
                isClosable: true,
            });
          }
        }
      });
      currentSoundRef.current.play();
      setCurrentlyPlayingAyahIndex(index);
      setIsPlaying(true);
      const ayahElement = ayahRefs.current[ayah.numberInSurah];
      if (ayahElement) {
        ayahElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [selectedSurahData, surahNumber, currentReciter, currentlyPlayingAyahIndex, isPlaying, stopAudio, getAyahAudioUrl, preloadNextAyah, setCachedAyahAudio, toast]);

  const [tempArabicFontSize, setTempArabicFontSize] = useState(arabicFontSize);
  const [tempTranslationFontSize, setTempTranslationFontSize] = useState(translationFontSize);

  const debouncedSetArabicFontSize = useMemo(
    () => debounce((val) => {
      setArabicFontSize(val);
    }, 300),
    [setArabicFontSize]
  );

  const debouncedSetTranslationFontSize = useMemo(
    () => debounce((val) => {
      setTranslationFontSize(val);
    }, 300),
    [setTranslationFontSize]
  );

  const playNextSurah = useCallback(() => {
    console.log('[LOG] playNextSurah called.');
    onEndOfSurahPromptClose();
    if (timerId) {
      clearTimeout(timerId);
      setTimerId(null);
    }
    const nextSurah = surahs.find(s => s.number === (surahNumber + 1));
    if (nextSurah) {
      console.log(`[LOG] Found next surah: ${nextSurah.englishName}. Setting surah number.`);
      setSurahNumber(nextSurah.number);
      toast({
        title: `Playing next surah: ${nextSurah.englishName}`,
        status: "info",
        duration: 3000,
        isClosable: true,
      });
    } else {
      console.log('[LOG] End of Quran reached.');
      toast({
        title: "End of Quran",
        description: "You have reached the last surah.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    }
  }, [surahNumber, surahs, toast, onEndOfSurahPromptClose, timerId]);

  const replayCurrentSurah = useCallback((loopCount) => {
    console.log(`[LOG] replayCurrentSurah called with loopCount: ${loopCount}`);
    onEndOfSurahPromptClose();
    if (timerId) {
      clearTimeout(timerId);
      setTimerId(null);
    }
    setCurrentReplayLoop(loopCount);
    handleAyahClick(0);
  }, [handleAyahClick, onEndOfSurahPromptOpen, timerId]);

  const handleAudioEnd = useCallback((currentIndex, customPlaylistIndices = null) => {
    console.log(`[LOG] handleAudioEnd called for index: ${currentIndex}. currentReplayLoop (from ref): ${replayLoopRef.current}`);
    if (!selectedSurahData || currentIndex === null) {
      console.warn("[WARN] handleAudioEnd called with invalid data. Stopping audio.");
      stopAudio();
      return;
    }
    const isEndOfPlaylistOrSurah = customPlaylistIndices
      ? (customPlaylistIndices.indexOf(currentIndex) === customPlaylistIndices.length - 1)
      : (currentIndex === selectedSurahData.length - 1);

    console.log(`[LOG] isEndOfPlaylistOrSurah: ${isEndOfPlaylistOrSurah}`);

    if (!isEndOfPlaylistOrSurah) {
      console.log('[LOG] Playing next ayah in sequence.');
      let nextIndex;
      if (customPlaylistIndices) {
        const currentPos = customPlaylistIndices.indexOf(currentIndex);
        nextIndex = customPlaylistIndices[currentPos + 1];
      } else {
        nextIndex = currentIndex + 1;
      }
      const nextAyah = selectedSurahData[nextIndex];
      if (!nextAyah) {
        console.error(`[ERROR] Next ayah at index ${nextIndex} is undefined. Ending playback.`);
        stopAudio();
        return;
      }
      if (nextSoundRef.current) {
        console.log(`[LOG] Using preloaded audio for Ayah ${nextAyah.numberInSurah}.`);
        if (currentSoundRef.current) {
          currentSoundRef.current.unload();
        }
        currentSoundRef.current = nextSoundRef.current;
        nextSoundRef.current = null;
        currentSoundRef.current.on('end', () => handleAudioEnd(nextIndex, customPlaylistIndices));
        currentSoundRef.current.on('play', () => {
          const nextAyahToPreloadIndex = customPlaylistIndices
            ? customPlaylistIndices.indexOf(nextIndex) + 1
            : nextIndex + 1;
          preloadNextAyah(nextAyahToPreloadIndex);
        });
        currentSoundRef.current.play();
        setCurrentlyPlayingAyahIndex(nextIndex);
        setIsPlaying(true);
        const nextAyahElement = ayahRefs.current[nextAyah.numberInSurah];
        if (nextAyahElement) {
          nextAyahElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else {
        console.log('[LOG] Preload failed or not ready. Trying direct play.');
        setTimeout(() => {
          handleAyahClick(nextIndex, customPlaylistIndices);
        }, 50);
      }
    } else {
      console.log('[LOG] Reached the end of the surah or playlist.');
      stopAudio();

      if (replayLoopRef.current > 1) {
        console.log(`[LOG] Replay loop continues. Replaying. New counter: ${replayLoopRef.current - 1}`);
        setCurrentReplayLoop(prev => prev - 1);
        handleAyahClick(customPlaylistIndices ? customPlaylistIndices[0] : 0, customPlaylistIndices);
      } else if (replayLoopRef.current === -1) {
        console.log(`[LOG] Replaying indefinitely.`);
        handleAyahClick(customPlaylistIndices ? customPlaylistIndices[0] : 0, customPlaylistIndices);
      } else {
        console.log('[LOG] Replay finished. Showing end-of-surah prompt.');
        setCurrentReplayLoop(0);
        onEndOfSurahPromptOpen();
      }
    }
  }, [selectedSurahData, handleAyahClick, stopAudio, preloadNextAyah, onEndOfSurahPromptOpen]);

  const [allAyahs, setAllAyahs] = useState([]);
  const [visibleAyahs, setVisibleAyahs] = useState([]);
  const itemsPerPage = 20;

  const handleSurahChange = useCallback(async (surahNum, script = arabicScript) => {
    setErrorMessage(null);
    const selectedSurah = surahs.find((surah) => surah.number === parseInt(surahNum));

    if (!selectedSurah) {
        setSelectedSurahData(null);
        setSurahInfo(null);
        setAyahRange([1, 1]);
        setSelectedAyahs([]);
        setIsBulkMode(false);
        setIsLoadingAyahs(false);
        stopAudio();
        return;
    }

    setIsLoadingAyahs(true);
    stopAudio();

    try {
        const cacheKey = `surah-${surahNum}-script-${script}-langs-${currentLanguages.join(',')}-tafsirs-${selectedTafsirs.join(',')}`;
        let cachedData = await localforage.getItem(cacheKey);
        let ayahsToSet;
        let infoToSet;

        if (linkParams) {
            console.log(`[LOG] Detected shared link. Attempting to load memorization set for Surah ${surahNum}.`);
        }
        if (cachedData) {
            console.log(`[CACHE LOG] Found cached data for surah ${surahNum}. Using it.`);
            ayahsToSet = cachedData.ayahs;
            infoToSet = cachedData.info;
        } else {
            console.log(`[API FETCH LOG] No cached data for surah ${surahNum}. Fetching from API.`);
            const fetchPromises = currentLanguages.map(lang =>
                axios.get(`${API_BASE_URL}/surah/${surahNum}/${lang}`)
            );
            const arabicResponse = await axios.get(`${API_BASE_URL}/surah/${surahNum}/${script}`);
            const arabicAyahs = arabicResponse.data.data.ayahs;
            const surahInfoFromApi = arabicResponse.data.data;
            const translationResponses = await Promise.all(fetchPromises);

            console.log(`[API FETCH LOG] Fetching tafsir data for ${arabicAyahs.length} ayahs.`);
            ayahsToSet = arabicAyahs.map((ayah, idx) => {
                const translations = translationResponses.map(res => {
                    const lang = res.config.url.split('/').pop();
                    return { lang: lang, text: res.data.data.ayahs[idx].text };
                });
                return { ...ayah, translations: translations };
            });
            infoToSet = surahInfoFromApi;

            await localforage.setItem(cacheKey, { ayahs: ayahsToSet, info: infoToSet });
            setCachedSurahs(prev => new Set(prev).add(parseInt(surahNum)));
            console.log(`[CACHE LOG] Successfully fetched and cached surah ${surahNum}.`);
        }
        setSelectedSurahData(ayahsToSet);
        setSurahInfo(infoToSet);

        setAllAyahs(ayahsToSet);
        setVisibleAyahs(ayahsToSet.slice(0, itemsPerPage));

        if (!linkParams) {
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
        console.log('[LOADING LOG] Finished loading process for Surah.');
    }
  }, [currentLanguages, surahs, stopAudio, selectedTafsirs, arabicScript, linkParams]);

  const loadMoreAyahs = useCallback(() => {
    if (visibleAyahs.length < allAyahs.length) {
      const nextBatch = allAyahs.slice(visibleAyahs.length, visibleAyahs.length + itemsPerPage);
      setVisibleAyahs(prevAyahs => [...prevAyahs, ...nextBatch]);
    }
  }, [allAyahs, visibleAyahs, itemsPerPage]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollThreshold = document.documentElement.scrollHeight - window.innerHeight - 500;
      if (window.scrollY > scrollThreshold) {
        loadMoreAyahs();
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [loadMoreAyahs]);

  const handleAyahRangeChange = useCallback(([start, end]) => {
    if (!selectedSurahData) return;

    const newSelection = selectedSurahData.filter(ayah =>
      ayah.numberInSurah >= start && ayah.numberInSurah <= end
    );
    setSelectedAyahs(newSelection);

    const isStartAyahVisible = visibleAyahs.some(ayah => ayah.numberInSurah === start);
    if (!isStartAyahVisible) {
      const startIndex = allAyahs.findIndex(ayah => ayah.numberInSurah === start);
      if (startIndex !== -1) {
        const endAyahIndex = allAyahs.findIndex(ayah => ayah.numberInSurah === end);
        const ayahsToRender = allAyahs.slice(0, Math.max(endAyahIndex + 1, itemsPerPage));
        setVisibleAyahs(ayahsToRender);
      }
    }

    toast({
      title: `Selected Ayahs ${start} to ${end}`,
      status: "success",
      duration: 2000,
      isClosable: true,
    });
  }, [selectedSurahData, setSelectedAyahs, visibleAyahs, allAyahs, itemsPerPage, toast]);

  useEffect(() => {
    if (selectedAyahs.length > 0) {
      const firstSelectedAyah = selectedAyahs[0];
      const ayahNumberInSurah = firstSelectedAyah.numberInSurah;
      const ayahElement = ayahRefs.current[ayahNumberInSurah];

      if (ayahElement) {
        ayahElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [selectedAyahs]);

  const toggleAyahSelection = useCallback((index) => {
    const ayahToSelect = selectedSurahData[index];
    const isSelected = selectedAyahs.some(ayah => ayah.number === ayahToSelect.number);
    if (isSelected) {
      setSelectedAyahs(selectedAyahs.filter(ayah => ayah.number !== ayahToSelect.number));
    } else {
      setSelectedAyahs([...selectedAyahs, ayahToSelect]);
    }
  }, [selectedAyahs, selectedSurahData]);

  const playSelectedAyahs = useCallback(() => {
    if (selectedAyahs.length === 0) {
      toast({ title: "No ayahs selected", description: "Please select ayahs to play", status: "warning", duration: 3000, isClosable: true });
      return;
    }
    const sortedSelectedAyahs = [...selectedAyahs].sort((a, b) => a.numberInSurah - b.numberInSurah);
    const customPlaylistIndices = sortedSelectedAyahs.map(ayah => selectedSurahData.findIndex(dataAyah => dataAyah.number === ayah.number)).filter(index => index !== -1);
    if (customPlaylistIndices.length === 0) {
      toast({ title: "Error playing selected ayahs", description: "No valid ayahs found to play.", status: "error", duration: 3000, isClosable: true });
      return;
    }
    handleAyahClick(customPlaylistIndices[0], customPlaylistIndices);
  }, [selectedAyahs, selectedSurahData, handleAyahClick, toast]);

  useEffect(() => {
    const fetchSurahs = async () => {
      try {
        const cachedSurahs = await localforage.getItem('surahs');
        if (cachedSurahs) {
          setSurahs(cachedSurahs);
        } else {
          const response = await axios.get(`${API_BASE_URL}/surah`);
          const surahList = response.data.data;
          await localforage.setItem('surahs', surahList);
          setSurahs(surahList);
        }
      } catch (error) {
        console.error('Error fetching surahs:', error);
        setErrorMessage('Failed to load surah list. Please check your connection.');
      } finally {
        setIsLoadingSurahs(false);
      }
    };
    fetchSurahs();
  }, []);

  useEffect(() => {
    const updateCachedSurahs = async () => {
      if (surahs.length > 0) {
        const cachedSurahNumbers = new Set();
        for (const surah of surahs) {
          const cacheKey = `surah-${surah.number}-script-${arabicScript}-langs-${currentLanguages.join(',')}-tafsirs-${selectedTafsirs.join(',')}`;
          const cachedData = await localforage.getItem(cacheKey);
          if (cachedData) {
            cachedSurahNumbers.add(surah.number);
          }
        }
        setCachedSurahs(cachedSurahNumbers);
      }
    };
    updateCachedSurahs();
  }, [surahs, currentLanguages, selectedTafsirs, arabicScript]);

  useEffect(() => {
    stopAudio();
  }, [currentReciter, stopAudio]);

  useEffect(() => {
    console.log(`[LOG] Main useEffect triggered. surahNumber: ${surahNumber}, currentReplayLoop: ${currentReplayLoop}`);
    if (currentReplayLoop > 0) {
        console.log('[REPLAY BLOCK] Replay in progress, skipping data fetch.');
        return;
    }

    if (selectedSurahData && surahInfo && surahInfo.number === surahNumber) {
      console.log(`[LOG] Surah ${surahNumber} is already loaded. Skipping re-fetch.`);
      return;
    }

    console.log(`[LOG] Calling handleSurahChange for surahNumber: ${surahNumber}.`);
    handleSurahChange(String(surahNumber));

  }, [surahNumber, currentLanguages, selectedTafsirs, arabicScript, currentReplayLoop]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const surah = params.get('surah');
    const start = params.get('start');
    const end = params.get('end');
    if (surah && start && end && surahs.length > 0) {
      const surahNum = parseInt(surah);
      const startAyah = parseInt(start);
      const endAyah = parseInt(end);
      if (!isNaN(surahNum) && !isNaN(startAyah) && !isNaN(endAyah)) {
        const selectedSurah = surahs.find(s => s.number === surahNum);
        if (selectedSurah) {
          console.log(`[LOG] Found URL parameters: surah=${surahNum}, start=${startAyah}, end=${endAyah}.`);
          setSurahNumber(surahNum);
          setLinkParams({ surahNum, startAyah, endAyah });
          navigate(location.pathname, { replace: true });
        } else {
          console.error("[ERROR] Shared link surah number not found in surah list.");
        }
      }
    }
  }, [location.search, surahs, navigate, location.pathname]);

  useEffect(() => {
    if (linkParams && selectedSurahData && surahInfo && surahInfo.number === linkParams.surahNum) {
      console.log(`[LOG] Applying link parameters to loaded Surah data.`);
      setIsBulkMode(true);
      handleAyahRangeChange([linkParams.startAyah, linkParams.endAyah]);
      setAyahRange([linkParams.startAyah, linkParams.endAyah]);
      toast({
        title: `Loaded shared memorization set for ${surahInfo.englishName} (${linkParams.startAyah}-${linkParams.endAyah})`,
        status: "success",
        duration: 5000,
        isClosable: true,
      });
      setLinkParams(null);
    }
  }, [linkParams, selectedSurahData, surahInfo, toast, handleAyahRangeChange]);

  useEffect(() => {
    if (isEndOfSurahPromptOpen) {
      const id = setTimeout(() => {
        playNextSurah();
      }, 5000);
      setTimerId(id);
    } else {
      if (timerId) {
        clearTimeout(timerId);
        setTimerId(null);
      }
    }
    return () => {
      if (timerId) {
        clearTimeout(timerId);
      }
    };
  }, [isEndOfSurahPromptOpen, playNextSurah, timerId]);

  const handleSaveSelection = useCallback(async () => {
    if (!surahInfo || selectedAyahs.length === 0) {
      toast({ title: "No selection to save", description: "Please select ayahs using the slider first.", status: "warning", duration: 3000, isClosable: true });
      return;
    }
    const startAyahNumber = Math.min(...selectedAyahs.map(a => a.numberInSurah));
    const endAyahNumber = Math.max(...selectedAyahs.map(a => a.numberInSurah));
    const newSet = {
      id: Date.now(),
      surahNumber: surahInfo.number,
      surahName: surahInfo.englishName,
      rangeStart: startAyahNumber,
      rangeEnd: endAyahNumber,
      numberOfAyahs: selectedAyahs.length,
      timestamp: Date.now(),
    };
    setMemorizationSets(prevSets => {
      const updatedSets = [...prevSets, newSet];
      localforage.setItem('quranMemorizationSets', updatedSets);
      return updatedSets;
    });
    toast({ title: "Ayah range saved!", status: "success", duration: 2000, isClosable: true });
  }, [selectedAyahs, surahInfo, toast]);

  const generateShareableLink = useCallback((surahNumber, start, end) => {
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?surah=${surahNumber}&start=${start}&end=${end}`;
  }, []);

  const handleShareSet = async (setId) => {
    const set = memorizationSets.find(s => s.id === setId);
    if (!set) {
      toast({
        title: "Error",
        description: "Memorization set not found.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const shareData = {
      title: 'My Quran Memorization Set',
      text: `Check out my new Quran memorization set: ${set.name}`,
      url: window.location.href,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        toast({
          title: "Success!",
          description: "Shared successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } catch (error) {
        console.error('Error sharing:', error);
        toast({
          title: "Sharing failed",
          description: "Could not share the set.",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      }
    } else {
      console.log('Web Share API not supported. Copying link to clipboard instead.');
      navigator.clipboard.writeText(shareData.url).then(() => {
        toast({
          title: "Link copied!",
          description: "The link has been copied to your clipboard.",
          status: "info",
          duration: 3000,
          isClosable: true,
        });
      }).catch(err => {
        console.error('Failed to copy text: ', err);
      });
    }
  };

  const handleDirectShare = useCallback(() => {
    if (!surahInfo || !ayahRange || ayahRange[0] === null || ayahRange[1] === null) {
        toast({ title: "Invalid ayah range", description: "Please select a valid range of ayahs to share.", status: "warning", duration: 3000, isClosable: true });
        return;
    }
    const link = generateShareableLink(surahInfo.number, ayahRange[0], ayahRange[1]);
    navigator.clipboard.writeText(link).then(() => {
        toast({ title: "Link copied!", description: `Shareable link for ${surahInfo.englishName} (${ayahRange[0]}-${ayahRange[1]}) copied to clipboard.`, status: "success", duration: 5000, isClosable: true });
    }).catch(err => {
        console.error('Failed to copy link:', err);
        toast({ title: "Failed to copy link", status: "error", duration: 3000, isClosable: true });
    });
  }, [surahInfo, ayahRange, generateShareableLink, toast]);

  const loadSavedSet = useCallback(async (set) => {
    onMemorizationSetsClose();
    setSurahNumber(set.surahNumber);
    setLinkParams({ surahNum: set.surahNumber, startAyah: set.rangeStart, endAyah: set.rangeEnd });
    toast({ title: `Loaded ${set.surahName} Ayahs ${set.rangeStart}-${set.rangeEnd}`, status: "info", duration: 3000, isClosable: true });
  }, [onMemorizationSetsClose, setSurahNumber, setLinkParams, toast]);

  const loadFavoriteSurah = useCallback(async (surah) => {
    onFavoritesClose();
    setIsBulkMode(false);
    setSurahNumber(surah.surahNumber);
    setLinkParams(null);
    toast({ title: `Loaded favorite Surah: ${surah.englishName}`, status: "info", duration: 3000, isClosable: true });
  }, [onFavoritesClose, setSurahNumber, setLinkParams, toast]);

  const displaySelectedTexts = useCallback(() => {
    if (selectedAyahs.length === 0) {
      toast({ title: "No ayahs selected", description: "Please select ayahs to display.", status: "warning", isClosable: true });
      return;
    }
    const sortedSelectedAyahs = [...selectedAyahs].sort((a, b) => a.numberInSurah - b.numberInSurah);
    navigate('/tafsirs', { state: { selectedAyahsData: sortedSelectedAyahs, surahInfo: surahInfo } });
  }, [selectedAyahs, surahInfo, navigate, toast]);

  const debouncedSetSelectedAyahs = useMemo(
    () =>
      debounce((val) => {
        const [start, end] = val;
        if (selectedSurahData) {
          const newSelected = selectedSurahData.filter(
            (ayah) => ayah.numberInSurah >= start && ayah.numberInSurah <= end
          );
          setSelectedAyahs(newSelected);
        }
      }, 100),
    [selectedSurahData]
  );
  return (
    <>
      <Box w="full" minH="100vh" py={6} px={{ base: 2, md: 4 }}>
        <Flex
  justify="space-between"
  align="center"
  mb={6}
  flexDirection="row"
  gap={2} // Reduced the gap for smaller screens
>
  <Heading size="xl" color={headingColor}>
    AdQuran
  </Heading>

  <Flex
    display="flex"
    justify="flex-end"
    gap={1} // Reduced gap for mobile
    alignItems="center"
    flexShrink={1} // Allow shrinking
    wrap="wrap" // Allow wrapping to avoid horizontal overflow
  >
    {/* Desktop-only buttons */}
    <IconButton
      display={{ base: 'none', md: 'flex' }}
      icon={colorMode === 'light' ? <FaMoon /> : <FaSun />}
      onClick={toggleColorMode}
      aria-label="Toggle theme"
      color={colorMode === 'dark' ? 'yellow.400' : 'gray.500'}
      variant="ghost"
    />
    {surahInfo && (
      <Tooltip label="Bulk Ayah Selection">
        <IconButton
          display={{ base: 'none', md: 'flex' }} // Hide on mobile
          icon={isBulkMode ? <MdBookmark /> : <MdBookmarkBorder />}
          onClick={() => {
            setIsBulkMode(!isBulkMode);
            setSelectedAyahs([]);
            stopAudio();
            if (surahInfo) {
              setAyahRange([1, surahInfo.numberOfAyahs]);
            } else {
              setAyahRange([1, 1]);
            }
          }}
          colorScheme={isBulkMode ? 'blue' : 'gray'}
          aria-label="Bulk mode"
        />
      </Tooltip>
    )}
    <Tooltip label="View Favorite Surah's">
      <IconButton
        display={{ base: 'none', md: 'flex' }} // Hide on mobile
        icon={<FaHeart color={favorites.length > 0 ? 'red' : 'gray'} />}
        onClick={onFavoritesOpen}
        aria-label="Favorites"
      />
    </Tooltip>
    <Tooltip label="View Saved Ayah Sets">
      <IconButton
        display={{ base: 'none', md: 'flex' }} // Hide on mobile
        icon={<FaRegClock color={memorizationSets.length > 0 ? 'green' : 'gray'} />}
        onClick={onMemorizationSetsOpen}
        aria-label="Saved Memorization Sets"
      />
    </Tooltip>
    <Button
      display={{ base: 'none', md: 'flex' }}
      leftIcon={<MdSettings />}
      onClick={onOpen}
      bg={settingsButtonBg}
      color={settingsButtonColor}
      _hover={{ bg: settingsButtonHoverBg }}
    >
      Settings
    </Button>
    {/* Mobile-only menu and theme toggle */}
    <Flex display={{ base: 'flex', md: 'none' }} alignItems="center" gap={2}>
      {surahInfo && (
        <Tooltip label="Bulk Ayah Selection">
          <IconButton
            icon={isBulkMode ? <MdBookmark /> : <MdBookmarkBorder />}
            onClick={() => {
              setIsBulkMode(!isBulkMode);
              setSelectedAyahs([]);
              stopAudio();
              if (surahInfo) {
                setAyahRange([1, surahInfo.numberOfAyahs]);
              } else {
                setAyahRange([1, 1]);
              }
            }}
            colorScheme={isBulkMode ? 'blue' : 'gray'}
            aria-label="Bulk mode"
          />
        </Tooltip>
      )}
      <Tooltip label="View Favorite Surah's">
        <IconButton
          icon={<FaHeart color={favorites.length > 0 ? 'red' : 'gray'} />}
          onClick={onFavoritesOpen}
          aria-label="Favorites"
        />
      </Tooltip>
      <Tooltip label="View Saved Ayah Sets">
        <IconButton
          icon={<FaRegClock color={memorizationSets.length > 0 ? 'green' : 'gray'} />}
          onClick={onMemorizationSetsOpen}
          aria-label="Saved Memorization Sets"
        />
      </Tooltip>
      <IconButton
        icon={colorMode === 'light' ? <FaMoon /> : <FaSun />}
        onClick={toggleColorMode}
        aria-label="Toggle theme"
        color={colorMode === 'dark' ? 'yellow.400' : 'gray.500'}
        variant="ghost"
      />
      <IconButton
        icon={<MdMenu />}
        aria-label="Open Menu"
        onClick={onOpen}
        bg={mobileMenuButtonBg}
        color={mobileMenuButtonColor}
        _hover={{ bg: mobileMenuButtonHoverBg }}
      />
    </Flex>
  </Flex>
</Flex>
    

        {/* ✅ Updated Fixed Header */}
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
            // ✅ Dynamically set opacity and transition
            opacity={headerOpacity}
            transition="opacity 0.2s ease-in-out"
          >
            <Heading as="h2" size="lg" color={headingColor} mb={1}>
              {surahInfo.englishName}
            </Heading>
            <Text fontSize="md" color={grayTextColor}>
              {surahInfo.englishNameTranslation} | Revelation: {surahInfo.revelationType} | Ayahs: {surahInfo.numberOfAyahs}
            </Text>
          </Box>
        )}

        <Card mt={6} mb={6} bg={modalBg} borderColor={borderColor} borderWidth="1px">
          <CardBody>
            <Grid
              templateColumns={{ base: "1fr", md: "2fr 3fr" }}
              gap={{ base: 4, md: 6 }}
              alignItems="center"
            >
              <GridItem>
                <FormControl>
                  <FormLabel color={optionColor}>Select Surah</FormLabel>
                  <Select
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === "") {
                        setSurahNumber(null);
                      } else {
                        setSurahNumber(parseInt(value));
                      }
                    }}
                    placeholder="Choose a Surah"
                    size="lg"
                    variant="filled"
                    value={surahNumber || ""}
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
                        {cachedSurahs.has(surah.number) ? '• ' : ''}{surah.number}. {surah.englishName} ({surah.name})
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </GridItem>
              <GridItem>
                <Flex direction="column" gap={4}>
                  <Wrap spacing={2} justify={{ base: 'center', md: 'flex-start' }}>
                    {currentLanguages.map(lang => (
                      <WrapItem key={lang}>
                        <Tag size="md" colorScheme="blue" borderRadius="full">
                          <TagLeftIcon as={FaLanguage} />
                          <TagLabel>{translationNames[lang] || lang}</TagLabel>
                        </Tag>
                      </WrapItem>
                    ))}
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
                    <IconButton
                      icon={isFavorited() ? <FaHeart color="red" /> : <FaRegHeart />}
                      onClick={toggleFavorite}
                      aria-label={isFavorited() ? "Remove from favorites" : "Add to favorites"}
                      colorScheme={isFavorited() ? "red" : "gray"}
                      variant="ghost"
                    />
                  </Flex>
                </Flex>
              </GridItem>
            </Grid>
          </CardBody>
        </Card>

        {isLoadingAyahs ? (
          <Center py={10}>
            <Spinner size="xl" color="brand.500" thickness="4px" />
            <Text ml={4} fontSize="lg" color={optionColor}>Loading Ayahs...</Text>
          </Center>
        ) : errorMessage && !selectedSurahData ? (
          <Text color="red.500" textAlign="center" fontSize="lg">{errorMessage}</Text>
        ) : selectedSurahData && (
          <Stack spacing={4}>
            {isBulkMode && surahInfo && surahInfo.numberOfAyahs > 0 && (
              <Box p={4} borderWidth="1px" borderRadius="lg" mb={4} bg={bulkModeBoxBg} borderColor={borderColor}>
                <FormLabel color={optionColor}>
                  Select Ayah Range ({ayahRange[0]} to {ayahRange[1]})
                </FormLabel>
                <RangeSlider
                  aria-label={['min-ayah', 'max-ayah']}
                  min={1}
                  max={surahInfo.numberOfAyahs}
                  step={1}
                  value={ayahRange}
                  onChange={(val) => setAyahRange(val)}
                  onChangeEnd={(val) => handleAyahRangeChange(val)}
                  colorScheme="green"
                >
                  <RangeSliderTrack>
                    <RangeSliderFilledTrack />
                  </RangeSliderTrack>
                  <Tooltip hasArrow bg='green.500' color='white' placement='top' label={`${ayahRange[0]}`} isOpen>
                    <RangeSliderThumb index={0} />
                  </Tooltip>
                  <Tooltip hasArrow bg='green.500' color='white' placement='top' label={`${ayahRange[1]}`} isOpen>
                    <RangeSliderThumb index={1} />
                  </Tooltip>
                </RangeSlider>
                <Button onClick={() => handleAyahRangeChange([1, surahInfo.numberOfAyahs])} size="sm">Select All</Button>
              </Box>
            )}
            {visibleAyahs
              .filter(ayah => isBulkMode ? (ayah.numberInSurah >= ayahRange[0] && ayah.numberInSurah <= ayahRange[1]) : true)
              .map((ayah, index) => {
                const isSelected = selectedAyahs.some(sAyah => sAyah.number === ayah.number);
                const isTafsirVisible = visibleTafsirAyah === ayah.numberInSurah;
                return (
                  <AyahCard
                    key={ayah.number}
                    ayah={ayah}
                    index={index}
                    currentlyPlayingAyahIndex={currentlyPlayingAyahIndex}
                    isSelected={isSelected}
                    toggleAyahSelection={toggleAyahSelection}
                    handleAyahClick={() => handleAyahClick(index)}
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
                    translationNames={translationNames}
                    surahName={surahInfo.englishName}
                    onViewTafsir={toggleTafsir}
                    isTafsirVisible={isTafsirVisible}
                    surahInfo={surahInfo}
                    selectedTafsirs={selectedTafsirs}
                    tafsirNames={tafsirNames}
                    currentLanguages={currentLanguages}
                    ref={(el) => (ayahRefs.current[ayah.numberInSurah] = el)}
                  />
                );
              })}
          </Stack>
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
        onClose={onClose}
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
        translationNames={translationNames}
        tafsirNames={tafsirNames}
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
      <UI.EndOfSurahModal
        isOpen={isEndOfSurahPromptOpen}
        onClose={onEndOfSurahPromptClose}
        surahInfo={surahInfo}
        replayCount={replayCount}
        setReplayCount={setReplayCount}
        replayCurrentSurah={replayCurrentSurah}
        playNextSurah={playNextSurah}
      />
    </>
  );
};

export default QuranReaderPage;