import { useState, useEffect, useRef, useCallback } from 'react';
import { recordListenedAyah } from './audioHistoryService';
import localforage from 'localforage';
import { useToast } from '@chakra-ui/react';
import { Howl } from 'howler';

const EVERY_AYAH_RECITER_MAP = {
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
};

const CACHE_STORAGE_KEY = 'cachedAyahAudio';

const useQuranAudio = ({
  selectedSurahData,
  surahNumber,
  currentReciter,
  selectedAyahs = [],
  ayahRefs,
  onSurahComplete,
  jumpLockRef,
}) => {
  const toast = useToast();
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentlyPlayingAyahIndex, setCurrentlyPlayingAyahIndex] = useState(null);
  const [cachedAyahAudio, setCachedAyahAudio] = useState(() => new Set());
  const [isPlayingBulkMode, setIsPlayingBulkMode] = useState(false);
  const [isPlayingBismillah, setIsPlayingBismillah] = useState(false);
  const bismillahSoundRef = useRef(null);
  const skipBismillahRef = useRef(false);
  const pendingAfterBismillahRef = useRef(null);

  const currentSoundRef = useRef(null);
  const nextSoundRef = useRef(null);
  const nextSrcRef = useRef('');
  const retryTimerRef = useRef(null);
  const lastPositionRef = useRef(null);
  const cacheLoadedRef = useRef(false);
  const isPlayingRef = useRef(false);
  const activeAyahIndexRef = useRef(null);
  const handleAyahClickRef = useRef(null);
  const surahDataRef = useRef(selectedSurahData);
  const ayahRefsRef = useRef(ayahRefs);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const unloadSounds = useCallback(() => {
    clearRetryTimer();
    if (currentSoundRef.current) {
      currentSoundRef.current.stop();
      currentSoundRef.current.unload();
      currentSoundRef.current = null;
    }
    if (bismillahSoundRef.current) {
      bismillahSoundRef.current.stop();
      bismillahSoundRef.current.unload();
      bismillahSoundRef.current = null;
    }
    setIsPlayingBismillah(false);
    if (nextSoundRef.current) {
      nextSoundRef.current.unload();
      nextSoundRef.current = null;
    }
    nextSrcRef.current = '';
  }, [clearRetryTimer]);

  const persistPlaybackPosition = useCallback(
    (overridePos = null) => {
      const target = overridePos || lastPositionRef.current;
      if (!target || !target.surahNumber) return;
      localforage
        .setItem('lastPlaybackPosition', {
          surahNumber: Number(target.surahNumber),
          ayahIndex: target.ayahIndex ?? 0,
          ayahNumberInSurah: target.ayahNumberInSurah ?? 1,
          reciter: target.reciter || currentReciter,
          isPlayingBulkMode: Boolean(target.isPlayingBulkMode),
          updatedAt: Date.now(),
        })
        .catch(console.error);
    },
    [currentReciter]
  );
  const stopAudio = useCallback(() => {
    unloadSounds();
    setIsPlaying(false);
    setCurrentlyPlayingAyahIndex(null);
    setIsPlayingBulkMode(false);
    persistPlaybackPosition();
  }, [unloadSounds, persistPlaybackPosition]);

  useEffect(() => {
    return () => {
      unloadSounds();
    };
  }, [unloadSounds]);

  useEffect(() => {
    let isMounted = true;
    localforage
      .getItem(CACHE_STORAGE_KEY)
      .then((savedCache) => {
        if (isMounted && Array.isArray(savedCache)) {
          setCachedAyahAudio(new Set(savedCache));
        }
      })
      .catch((err) => {
        console.error('Error loading cached audio:', err);
      })
      .finally(() => {
        if (isMounted) {
          cacheLoadedRef.current = true;
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!cacheLoadedRef.current) return;
    localforage
      .setItem(CACHE_STORAGE_KEY, Array.from(cachedAyahAudio))
      .catch((err) => {
        console.error('Error saving cached audio:', err);
      });
  }, [cachedAyahAudio]);





  const getAyahAudioUrl = useCallback((surahNum, ayahNumInSurah, reciterId) => {
    const folder = EVERY_AYAH_RECITER_MAP[reciterId];
    if (!folder || surahNum == null || ayahNumInSurah == null) return '';
    const formattedSurah = String(surahNum).padStart(3, '0');
    const formattedAyah = String(ayahNumInSurah).padStart(3, '0');
    return `https://everyayah.com/data/${folder}/${formattedSurah}${formattedAyah}.mp3`;
  }, []);

  const getBismillahAudioUrl = useCallback(
    (reciterId) => getAyahAudioUrl(1, 1, reciterId || currentReciter),
    [getAyahAudioUrl, currentReciter]
  );

  const playBismillah = useCallback(
    (reciterId, onEnded) => {
      const targetReciter = reciterId || currentReciter;
      const src = getBismillahAudioUrl(targetReciter);
      if (!src) {
        onEnded?.();
        return;
      }

      if (bismillahSoundRef.current && isPlayingBismillah) {
        bismillahSoundRef.current.stop();
        bismillahSoundRef.current.unload();
        bismillahSoundRef.current = null;
        pendingAfterBismillahRef.current = null;
        if (isPlayingBismillah) return;
      skipBismillahRef.current = false;
        setIsPlayingBismillah(false);
        return;
      }

      unloadSounds();
      setIsPlayingBismillah(true);

      const sound = new Howl({
        src: [src],
        html5: true,
        preload: true,
        onend: () => {
          sound.unload();
          bismillahSoundRef.current = null;
          setIsPlayingBismillah(false);
          onEnded?.();
        },
        onloaderror: () => {
          sound.unload();
          bismillahSoundRef.current = null;
          setIsPlayingBismillah(false);
          onEnded?.();
        },
        onplayerror: () => {
          sound.unload();
          bismillahSoundRef.current = null;
          setIsPlayingBismillah(false);
          onEnded?.();
        },
      });

      bismillahSoundRef.current = sound;
      sound.play();
    },
    [currentReciter, getBismillahAudioUrl, isPlayingBismillah, unloadSounds]
  );

  const preloadNextAyah = useCallback(
    (nextPositionInSequence, customPlaylistIndices = null) => {
      if (!Array.isArray(selectedSurahData) || selectedSurahData.length === 0) return;

      const nextDataIndex = customPlaylistIndices
        ? customPlaylistIndices[nextPositionInSequence]
        : nextPositionInSequence;

      if (nextDataIndex == null || nextDataIndex < 0 || nextDataIndex >= selectedSurahData.length) {
        return;
      }

      const nextAyah = selectedSurahData[nextDataIndex];
      if (!nextAyah || nextAyah.numberInSurah == null) return;

      const nextSrc = getAyahAudioUrl(surahNumber, nextAyah.numberInSurah, currentReciter);
      if (!nextSrc || nextSrc === nextSrcRef.current) return;

      if (bismillahSoundRef.current) {
      bismillahSoundRef.current.stop();
      bismillahSoundRef.current.unload();
      bismillahSoundRef.current = null;
    }
    setIsPlayingBismillah(false);
    if (nextSoundRef.current) {
        nextSoundRef.current.unload();
        nextSoundRef.current = null;
      }

      nextSrcRef.current = nextSrc;
      nextSoundRef.current = new Howl({
        src: [nextSrc],
        html5: true,
        preload: true,
        onloaderror: (_id, error) => {
          console.error(`Failed to preload next ayah (${nextAyah.numberInSurah}):`, error);
          nextSoundRef.current = null;
          nextSrcRef.current = '';
        },
      });
    },
    [selectedSurahData, surahNumber, currentReciter, getAyahAudioUrl]
  );

  const getNextIndexInPlaylist = useCallback((index, customPlaylistIndices) => {
    if (Array.isArray(customPlaylistIndices) && customPlaylistIndices.length > 0) {
      const pos = customPlaylistIndices.indexOf(index);
      return pos !== -1 && pos < customPlaylistIndices.length - 1
        ? customPlaylistIndices[pos + 1]
        : null;
    }
    return index + 1;
  }, []);

  const handleAyahClick = useCallback(
    async (index, customPlaylistIndices = null, isRetry = false) => {
      const bulkMode = Boolean(customPlaylistIndices && customPlaylistIndices.length > 0);
      setIsPlayingBulkMode(bulkMode);

      if (!Array.isArray(selectedSurahData) || index < 0 || index >= selectedSurahData.length) {
        stopAudio();
        return;
      }

      const ayah = selectedSurahData[index];
      const nextIndex = getNextIndexInPlaylist(index, customPlaylistIndices);

      if (!ayah || ayah.numberInSurah == null) {
        if (nextIndex !== null && nextIndex < selectedSurahData.length) {
          handleAyahClick(nextIndex, customPlaylistIndices);
        } else {
          stopAudio();
        }
        return;
      }

      if (!navigator.onLine) {
        toast({
          title: 'Network Disconnected',
          description: 'You are currently offline. Please reconnect to play audio.',
          status: 'error',
          duration: 5000,
          isClosable: true,
        });
        stopAudio();
        return;
      }

      const src = getAyahAudioUrl(surahNumber, ayah.numberInSurah, currentReciter);
      if (!src) {
        if (nextIndex !== null && nextIndex < selectedSurahData.length) {
          handleAyahClick(nextIndex, customPlaylistIndices);
        } else {
          stopAudio();
        }
        return;
      }

      clearRetryTimer();
      if (currentSoundRef.current) {
        currentSoundRef.current.stop();
        currentSoundRef.current.unload();
        currentSoundRef.current = null;
      }

      let sound;
      if (nextSoundRef.current && nextSrcRef.current === src) {
        sound = nextSoundRef.current;
        nextSoundRef.current = null;
        nextSrcRef.current = '';
      } else {
        if (bismillahSoundRef.current) {
      bismillahSoundRef.current.stop();
      bismillahSoundRef.current.unload();
      bismillahSoundRef.current = null;
    }
    setIsPlayingBismillah(false);
    if (nextSoundRef.current) {
          nextSoundRef.current.unload();
          nextSoundRef.current = null;
          nextSrcRef.current = '';
        }
        sound = new Howl({
          src: [src],
          html5: true,
        });
      }

      sound.off();
      sound.on('load', () => {
        if (ayah.number != null) {
          setCachedAyahAudio((prev) => {
            if (prev.has(ayah.number)) return prev;
            const updated = new Set(prev);
            updated.add(ayah.number);
            return updated;
          });
        }
      });

      sound.on('play', () => {
        recordListenedAyah({ surahNumber: Number(surahNumber), ayahNumber: Number(ayah.numberInSurah), reciter: currentReciter, completed: false });
        const nextPos = bulkMode ? customPlaylistIndices.indexOf(index) + 1 : index + 1;
        preloadNextAyah(nextPos, customPlaylistIndices);
      });

      sound.on('end', () => {
        recordListenedAyah({ surahNumber: Number(surahNumber), ayahNumber: Number(ayah.numberInSurah), reciter: currentReciter, completed: true });
        if (nextIndex !== null && nextIndex < selectedSurahData.length) {
          handleAyahClick(nextIndex, customPlaylistIndices);
        } else {
          stopAudio();
          onSurahComplete?.();
        }
      });

      sound.on('playerror', () => {
        stopAudio();
      });

      sound.on('loaderror', () => {
        stopAudio();
        if (!isRetry && navigator.onLine) {
          retryTimerRef.current = setTimeout(() => {
            handleAyahClick(index, customPlaylistIndices, true);
          }, 1000);
        } else if (!navigator.onLine) {
          toast({
            title: 'Network Disconnected',
            description: 'Please check your internet connection.',
            status: 'error',
            duration: 5000,
            isClosable: true,
          });
        }
      });

      const posSnapshot = {
        surahNumber: Number(surahNumber),
        ayahIndex: index,
        ayahNumberInSurah: ayah.numberInSurah,
        reciter: currentReciter,
        isPlayingBulkMode: bulkMode,
      };
      lastPositionRef.current = posSnapshot;
      persistPlaybackPosition(posSnapshot);

      currentSoundRef.current = sound;
      setCurrentlyPlayingAyahIndex(index);
      setIsPlaying(true);
      sound.play();

      if (!(jumpLockRef?.current && Date.now() < jumpLockRef.current.until)) {
        const ayahElement = ayahRefs?.current?.[ayah.numberInSurah];
        ayahElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      selectedSurahData,
      stopAudio,
      persistPlaybackPosition,
      getNextIndexInPlaylist,
      toast,
      getAyahAudioUrl,
      surahNumber,
      currentReciter,
      clearRetryTimer,
      preloadNextAyah,
      onSurahComplete,
      ayahRefs,
    ]
  );

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    activeAyahIndexRef.current = currentlyPlayingAyahIndex;
  }, [currentlyPlayingAyahIndex]);

  useEffect(() => {
    handleAyahClickRef.current = handleAyahClick;
  }, [handleAyahClick]);

  useEffect(() => {
    surahDataRef.current = selectedSurahData;
    ayahRefsRef.current = ayahRefs;
  }, [selectedSurahData, ayahRefs]);

  const prevReciterRef = useRef(currentReciter);
  const reciterSwitchTimerRef = useRef(null);
  const reciterSwitchIntentRef = useRef(null);
  const unloadSoundsRef = useRef(unloadSounds);

  useEffect(() => {
    unloadSoundsRef.current = unloadSounds;
  }, [unloadSounds]);

  useEffect(() => {
    if (prevReciterRef.current === currentReciter) return;
    prevReciterRef.current = currentReciter;

    if (reciterSwitchTimerRef.current) {
      clearTimeout(reciterSwitchTimerRef.current);
      reciterSwitchTimerRef.current = null;
    }

    const wasPlaying = isPlayingRef.current;
    const currentIdx = activeAyahIndexRef.current;
    const savedIdx = lastPositionRef.current?.ayahIndex;

    const targetIndex =
      typeof currentIdx === 'number' && currentIdx >= 0
        ? currentIdx
        : typeof savedIdx === 'number' && savedIdx >= 0
          ? savedIdx
          : null;

    const data = surahDataRef.current;
    const targetAyahObj =
      wasPlaying && targetIndex !== null && Array.isArray(data) ? data[targetIndex] : null;

    reciterSwitchIntentRef.current = targetAyahObj
      ? {
          ayahIndex: targetIndex,
          ayahNumber: targetAyahObj.numberInSurah,
        }
      : null;

    unloadSoundsRef.current?.();
    setIsPlaying(false);

    if (targetAyahObj) {
      reciterSwitchTimerRef.current = setTimeout(() => {
        reciterSwitchTimerRef.current = null;
        const intent = reciterSwitchIntentRef.current;
        reciterSwitchIntentRef.current = null;
        if (!intent) return;

        handleAyahClickRef.current?.(intent.ayahIndex);
        if (!(jumpLockRef?.current && Date.now() < jumpLockRef.current.until)) {
          const el = ayahRefsRef.current?.current?.[intent.ayahNumber];
          if (el && typeof el.scrollIntoView === 'function') {
          const isLongAyah = el.getBoundingClientRect().height > window.innerHeight * 0.65;
          el.scrollIntoView({
          behavior: 'auto',
          block: isLongAyah ? 'start' : 'center',
          });
          }
        }
      }, 120);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentReciter]);

  useEffect(() => {
    return () => {
      if (reciterSwitchTimerRef.current) {
        clearTimeout(reciterSwitchTimerRef.current);
        reciterSwitchTimerRef.current = null;
      }
    };
  }, []);

  const playSelectedAyahs = useCallback(() => {
    if (!Array.isArray(selectedAyahs) || selectedAyahs.length === 0) {
      toast({
        title: 'No ayahs selected',
        description: 'Please select ayahs to play',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const sortedSelected = [...selectedAyahs].sort((a, b) => a - b);
    const playlistIndices = sortedSelected
      .map((ayahNumber) => selectedSurahData?.findIndex((a) => a.numberInSurah === ayahNumber) ?? -1)
      .filter((idx) => idx !== -1);

    if (playlistIndices.length === 0) {
      toast({
        title: 'Error playing selected ayahs',
        description: 'No valid ayahs found to play.',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    handleAyahClick(playlistIndices[0], playlistIndices);
  }, [selectedAyahs, selectedSurahData, handleAyahClick, toast]);

  const playOrStopAyah = useCallback(
    (ayahNumberInSurah) => {
      const ayahNum = typeof ayahNumberInSurah === 'object' ? ayahNumberInSurah?.numberInSurah : ayahNumberInSurah;
      const shouldPrependBismillah =
        !skipBismillahRef.current &&
        Number(ayahNum) === 1 &&
        Number(surahNumber) > 0 &&
        Number(surahNumber) !== 1 &&
        Number(surahNumber) !== 9 &&
        !isPlaying &&
        !isPlayingBismillah;

      if (shouldPrependBismillah) {
        skipBismillahRef.current = true;
        pendingAfterBismillahRef.current = () => {
          skipBismillahRef.current = true;
          playOrStopAyah(ayahNumberInSurah);
        };
        playBismillah(currentReciter, () => {
          const next = pendingAfterBismillahRef.current;
          pendingAfterBismillahRef.current = null;
          if (typeof next === 'function') {
            queueMicrotask(next);
          }
        });
        return;
      }
      if (isPlayingBismillah) return;
      skipBismillahRef.current = false;
      if (!Array.isArray(selectedSurahData)) return;

      if (isPlaying && currentlyPlayingAyahIndex !== null) {
        const currentAyah = selectedSurahData[currentlyPlayingAyahIndex];
        if (currentAyah && currentAyah.numberInSurah === ayahNumberInSurah) {
          stopAudio();
          return;
        }
      }

      const clickedIndex = selectedSurahData.findIndex((a) => a.numberInSurah === ayahNumberInSurah);
      if (clickedIndex === -1) return;

      if (isPlayingBulkMode && selectedAyahs.length > 0) {
        const sortedSelected = [...selectedAyahs].sort((a, b) => a - b);
        const startPos = sortedSelected.indexOf(ayahNumberInSurah);
        if (startPos !== -1) {
          const playlistIndices = sortedSelected
            .map((num) => selectedSurahData.findIndex((a) => a.numberInSurah === num))
            .filter((idx) => idx !== -1);
          handleAyahClick(playlistIndices[startPos], playlistIndices);
          return;
        }
      }

      handleAyahClick(clickedIndex);
    },
    [
      selectedSurahData,
      isPlaying,
      currentlyPlayingAyahIndex,
      stopAudio,
      isPlayingBulkMode,
      selectedAyahs,
      handleAyahClick,
      currentReciter,
      isPlayingBismillah,
      playBismillah,
      surahNumber,
    ]
  );

  return {
    isPlaying,
    currentlyPlayingAyahIndex,
    stopAudio,
    handleAyahClick,
    playSelectedAyahs,
    playOrStopAyah,
    cachedAyahAudio,
    isPlayingBulkMode,
    isPlayingBismillah,
    getAyahAudioUrl,
    getBismillahAudioUrl,
    playBismillah,
  };
};

export default useQuranAudio;
