import React from 'react';
import {
  Drawer,
  DrawerBody,
  DrawerHeader,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  DrawerFooter,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  Button,
  IconButton,
  Stack,
  Flex,
  Box,
  Text,
  FormControl,
  FormLabel,
  Checkbox,
  Select,
  Slider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
  useColorModeValue,
  Tooltip,
  Grid,
  GridItem,
} from '@chakra-ui/react';
import { FaMoon, FaSun, FaShare } from 'react-icons/fa';
import { MdDelete } from 'react-icons/md';

const EVERY_AYAH_RECITER_MAP = {
  'ar.alafasy': 'Mishary Rashid Alafasy',
  'ar.abdulbasit': 'Abdul Baset Abdul Samad',
  'ar.husary': 'Mahmoud Khalil Al-Husary',
  'ar.ayyoub': 'Muhammad Ayyoub',
  'ar.qatami': 'Nasser Al Qatami',
  'ar.dussary': 'Yasser Al-Dossari',
  'ar.hani': 'Hani Ar-Rifai',
  'ar.tunaiji': 'Khalifa Al Tunaiji',
  'ar.juhany': 'Abdullah Awad Al-Juhaynee',
  'ar.shuraym': 'Saud Al-Shuraim',
  'ar.sudais': 'Abdul Rahman Al-Sudais',
  'ar.jaber': 'Ali Jaber',
  'ar.ajmi': 'Ahmed Al-Ajmi',
  'ibrahim_aldosary': '(Warsh) Ibrahim Al-Dosary',
  'ar.ghamadi': 'Al Ghamadi',
  'ar.maher': 'Maher Al Muaiqly',
  'ar.minshawy': 'Minshawy Murattal',
  'en.walk': 'English - Ibrahim Walk',
  'ur.khan': 'Urdu - Shamshad ali khan',
  'bosnian': 'Bosnian - Besim Korkut',
  'persian': 'Persian - Translated by Makarem Recited by Kabiri',
};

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

export const SettingsDrawer = ({
  isOpen,
  onClose,
  btnRef,
  colorMode,
  toggleColorMode,
  currentReciter,
  setCurrentReciter,
  selectedFont,
  setSelectedFont,
  setArabicScript,
  currentLanguages,
  setCurrentLanguages,
  selectedTafsirs,
  setSelectedTafsirs,
  tempArabicFontSize,
  setTempArabicFontSize,
  debouncedSetArabicFontSize,
  tempTranslationFontSize,
  setTempTranslationFontSize,
  debouncedSetTranslationFontSize,
  toast,
  stopAudio,
}) => {
  const modalBg = useColorModeValue('white', 'gray.700');
  const modalHeaderBorderColor = useColorModeValue('gray.200', 'gray.600');
  const modalBodyTextColor = useColorModeValue('gray.500', 'gray.400');
  const inputBg = useColorModeValue('white', 'dark.inputBg');
  const inputBorder = useColorModeValue('gray.200', 'gray.600');
  const optionBg = useColorModeValue('white', 'dark.optionBg');
  const optionColor = useColorModeValue('gray.800', 'dark.optionColor');
  const closeBtnColor = useColorModeValue('black', 'white');

  const handleModalClose = () => {
    onClose();
  };

  return (
    <Drawer
      isOpen={isOpen}
      placement="right"
      onClose={handleModalClose}
      finalFocusRef={btnRef}
      returnFocusOnClose={false}
      size={{ base: 'full', md: 'md' }}
    >
      <DrawerOverlay />
      <DrawerContent bg={modalBg}>
        <DrawerCloseButton />
        <DrawerHeader borderBottomWidth="1px" borderColor={modalHeaderBorderColor}>
          App Settings
        </DrawerHeader>
        <DrawerBody>
          <Stack spacing={4}>
            <FormControl display="flex" alignItems="center" justifyContent="space-between">
              <FormLabel htmlFor="color-mode-toggle" mb="0" color={modalBodyTextColor}>
                Toggle Dark Mode
              </FormLabel>
              <IconButton
                id="color-mode-toggle"
                aria-label="Toggle theme"
                icon={colorMode === 'light' ? <FaMoon /> : <FaSun />}
                onClick={toggleColorMode}
                variant="ghost"
                color={colorMode === 'dark' ? 'yellow.400' : 'gray.500'}
                size="md"
              />
            </FormControl>

            <FormControl>
              <FormLabel htmlFor="reciter-select" color={modalBodyTextColor}>
                Select Reciter
              </FormLabel>
              <Select
                id="reciter-select"
                value={currentReciter}
                onChange={(e) => {
                  setCurrentReciter(e.target.value);
                  toast?.({
                    title: 'Reciter updated',
                    status: 'success',
                    duration: 1500,
                    isClosable: true,
                  });
                }}
                bg={inputBg}
                borderColor={inputBorder}
                color={optionColor}
              >
                {Object.keys(EVERY_AYAH_RECITER_MAP).map((key) => (
                  <option
                    value={key}
                    key={key}
                    style={{ backgroundColor: optionBg, color: optionColor }}
                  >
                    {EVERY_AYAH_RECITER_MAP[key]}
                  </option>
                ))}
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel color={modalBodyTextColor}>Arabic Script</FormLabel>
              <Select
                value={selectedFont}
                onChange={(e) => {
                  const newFont = e.target.value;
                  setSelectedFont(newFont);
                  if (newFont === 'IndoPak Nastaleeq' || newFont === 'KFGQPC Nastaleeq') {
                    setArabicScript('quran-indopak');
                  } else if (newFont === 'Me Quran Volt') {
                    setArabicScript('me-quran');
                  } else {
                    setArabicScript('quran-uthmani');
                  }
                  toast?.({
                    title: 'Font updated',
                    status: 'success',
                    duration: 1500,
                    isClosable: true,
                  });
                }}
                bg={inputBg}
                borderColor={inputBorder}
                color={optionColor}
              >
                <option value="KFGQPC HAFS Uthmanic Script Regular">Hafs Uthmanic Script</option>
                <option value="KFGQPC Uthman Taha Naskh">Uthman Taha Naskh</option>
                <option value="IndoPak Nastaleeq">IndoPak Nastaleeq</option>
                <option value="Me Quran Volt">Simple Madani</option>
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel color={modalBodyTextColor}>Select Translations</FormLabel>
              <Grid templateColumns="repeat(auto-fit, minmax(150px, 1fr))" gap={3}>
                {Object.keys(TRANSLATION_NAMES).map((lang) => (
                  <GridItem key={lang}>
                    <Checkbox
                      isChecked={currentLanguages.includes(lang)}
                      onChange={(e) => {
                        const isChecked = e.target.checked;
                        setCurrentLanguages((prev) => {
                          if (isChecked && prev.length >= 5) {
                            toast?.({
                              title: 'Maximum of 5 translations allowed',
                              status: 'warning',
                              duration: 3000,
                              isClosable: true,
                            });
                            return prev;
                          }
                          return isChecked ? [...prev, lang] : prev.filter((l) => l !== lang);
                        });
                      }}
                    >
                      <Text color={modalBodyTextColor}>{TRANSLATION_NAMES[lang]}</Text>
                    </Checkbox>
                  </GridItem>
                ))}
              </Grid>
            </FormControl>

            <FormControl mt={4}>
              <FormLabel color={modalBodyTextColor}>Select Tafsirs</FormLabel>
              <Grid templateColumns="repeat(auto-fit, minmax(150px, 1fr))" gap={3}>
                {Object.keys(TAFSIR_NAMES).map((key) => (
                  <GridItem key={key}>
                    <Checkbox
                      isChecked={selectedTafsirs.includes(key)}
                      onChange={(e) => {
                        const isChecked = e.target.checked;
                        setSelectedTafsirs((prev) =>
                          isChecked ? [...prev, key] : prev.filter((tafsir) => tafsir !== key)
                        );
                      }}
                    >
                      <Text color={modalBodyTextColor}>{TAFSIR_NAMES[key]}</Text>
                    </Checkbox>
                  </GridItem>
                ))}
              </Grid>
            </FormControl>

            <FormControl>
              <FormLabel color={modalBodyTextColor}>
                Arabic Font Size: {tempArabicFontSize}px
              </FormLabel>
              <Slider
                value={tempArabicFontSize}
                min={20}
                max={60}
                step={1}
                onChange={(val) => setTempArabicFontSize(val)}
                onChangeEnd={debouncedSetArabicFontSize}
              >
                <SliderTrack bg={inputBorder}>
                  <SliderFilledTrack bg="brand.500" />
                </SliderTrack>
                <SliderThumb borderColor="brand.500" />
              </Slider>
            </FormControl>

            <FormControl>
              <FormLabel color={modalBodyTextColor}>
                Translation Font Size: {tempTranslationFontSize}px
              </FormLabel>
              <Slider
                value={tempTranslationFontSize}
                min={12}
                max={30}
                step={1}
                onChange={(val) => setTempTranslationFontSize(val)}
                onChangeEnd={debouncedSetTranslationFontSize}
              >
                <SliderTrack bg={inputBorder}>
                  <SliderFilledTrack bg="brand.500" />
                </SliderTrack>
                <SliderThumb borderColor="brand.500" />
              </Slider>
            </FormControl>

            <Box mt={4} p={4} borderWidth="1px" borderRadius="md">
              <Text fontSize="md" fontWeight="bold">
                Font Size Preview:
              </Text>
              <Text
                fontSize={`${tempArabicFontSize}px`}
                fontFamily="arabic-font"
                mt={2}
                textAlign="right"
                dir="rtl"
              >
                {'\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u0651\u064E\u0647\u0650 \u0627\u0644\u0631\u0651\u064E\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650'}
              </Text>
              <Text fontSize={`${tempTranslationFontSize}px`} mt={2} textAlign="left">
                In the name of Allah, the Most Gracious, the Most Merciful.
              </Text>
            </Box>
          </Stack>
        </DrawerBody>
        <DrawerFooter borderTopWidth="1px" borderColor={modalHeaderBorderColor}>
          <Button
            onClick={handleModalClose}
            bg="transparent"
            border="1px"
            borderColor={closeBtnColor}
            color={closeBtnColor}
            _hover={{
              bg: closeBtnColor === 'white' ? 'whiteAlpha.200' : 'blackAlpha.200',
            }}
            mr={3}
          >
            Cancel
          </Button>
          <Button
            onClick={handleModalClose}
            bg="transparent"
            border="1px"
            borderColor={closeBtnColor}
            color={closeBtnColor}
            _hover={{
              bg: closeBtnColor === 'white' ? 'whiteAlpha.200' : 'blackAlpha.200',
            }}
          >
            Close Settings
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
};

export const FavoritesModal = ({
  isOpen,
  onClose,
  favorites = [],
  setFavorites,
  loadFavoriteSurah,
}) => {
  const modalBg = useColorModeValue('white', 'gray.700');
  const modalHeaderBorderColor = useColorModeValue('gray.200', 'gray.600');
  const modalBodyTextColor = useColorModeValue('gray.500', 'gray.400');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const optionColor = useColorModeValue('gray.800', 'dark.optionColor');

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <ModalOverlay />
      <ModalContent bg={modalBg}>
        <ModalHeader borderBottomWidth="1px" borderColor={modalHeaderBorderColor} color={optionColor}>
          Your Favorite Surahs
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {favorites.length === 0 ? (
            <Text color={modalBodyTextColor}>No favorites added yet.</Text>
          ) : (
            <Stack spacing={3}>
              {favorites.map((fav) => (
                <Flex
                  key={fav.surahNumber}
                  p={3}
                  borderWidth="1px"
                  borderRadius="md"
                  alignItems="center"
                  justifyContent="space-between"
                  borderColor={borderColor}
                >
                  <Box>
                    <Text fontWeight="bold" color={optionColor}>
                      {fav.surahNumber}. {fav.englishName} ({fav.name})
                    </Text>
                    <Text fontSize="sm" color={modalBodyTextColor}>
                      Ayahs: {fav.numberOfAyahs}
                    </Text>
                    {fav.timestamp && (
                      <Text fontSize="xs" color={modalBodyTextColor}>
                        Added: {new Date(fav.timestamp).toLocaleDateString()}
                      </Text>
                    )}
                  </Box>
                  <Flex>
                    <Button size="sm" colorScheme="blue" mr={2} onClick={() => loadFavoriteSurah(fav)}>
                      Load
                    </Button>
                    <IconButton
                      icon={<MdDelete />}
                      size="sm"
                      colorScheme="red"
                      onClick={() =>
                        setFavorites(favorites.filter((f) => f.surahNumber !== fav.surahNumber))
                      }
                      aria-label="Delete favorite"
                    />
                  </Flex>
                </Flex>
              ))}
            </Stack>
          )}
        </ModalBody>
        <ModalFooter borderTopWidth="1px" borderColor={modalHeaderBorderColor}>
          <Button onClick={onClose}>Close</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export const MemorizationSetsModal = ({
  isOpen,
  onClose,
  memorizationSets = [],
  setMemorizationSets,
  loadSavedSet,
  handleShareSet,
}) => {
  const modalBg = useColorModeValue('white', 'gray.700');
  const modalHeaderBorderColor = useColorModeValue('gray.200', 'gray.600');
  const modalBodyTextColor = useColorModeValue('gray.500', 'gray.400');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const optionColor = useColorModeValue('gray.800', 'dark.optionColor');

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <ModalOverlay />
      <ModalContent bg={modalBg}>
        <ModalHeader borderBottomWidth="1px" borderColor={modalHeaderBorderColor} color={optionColor}>
          Saved Memorization Sets
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {memorizationSets.length === 0 ? (
            <Text color={modalBodyTextColor}>No memorization sets saved yet.</Text>
          ) : (
            <Stack spacing={3}>
              {memorizationSets.map((set) => {
                const ayahCount = set.numberOfAyahs ?? set.ayahs?.length ?? 0;
                const savedDate = set.timestamp || set.createdAt;
                return (
                  <Flex
                    key={set.id}
                    p={3}
                    borderWidth="1px"
                    borderRadius="md"
                    alignItems="center"
                    justifyContent="space-between"
                    borderColor={borderColor}
                  >
                    <Box>
                      <Text fontWeight="bold" color={optionColor}>
                        {set.surahName}: Ayahs {set.rangeStart}-{set.rangeEnd} ({ayahCount} Ayahs)
                      </Text>
                      {savedDate && (
                        <Text fontSize="sm" color={modalBodyTextColor}>
                          Saved: {new Date(savedDate).toLocaleDateString()}
                        </Text>
                      )}
                    </Box>
                    <Flex>
                      <Button size="sm" colorScheme="blue" mr={2} onClick={() => loadSavedSet(set)}>
                        Load
                      </Button>
                      <Tooltip label="Share memorization set">
                        <IconButton
                          icon={<FaShare />}
                          size="sm"
                          colorScheme="green"
                          mr={2}
                          onClick={() => handleShareSet(set)}
                          aria-label="Share memorization set"
                        />
                      </Tooltip>
                      <IconButton
                        icon={<MdDelete />}
                        size="sm"
                        colorScheme="red"
                        onClick={() =>
                          setMemorizationSets(memorizationSets.filter((s) => s.id !== set.id))
                        }
                        aria-label="Delete memorization set"
                      />
                    </Flex>
                  </Flex>
                );
              })}
            </Stack>
          )}
        </ModalBody>
        <ModalFooter borderTopWidth="1px" borderColor={modalHeaderBorderColor}>
          <Button onClick={onClose}>Close</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export const SurahCompleteModal = ({
  isOpen,
  onClose,
  repeatSurah,
  playNextSurah,
  currentSurahName,
  nextSurahName,
  currentSurahArabic = '',
  nextSurahArabic = '',
  playbackMode = 'manual',
}) => {
  const modalBg = useColorModeValue('white', 'gray.800');
  const modalHeaderBorderColor = useColorModeValue('gray.200', 'gray.700');
  const subtleBg = useColorModeValue('gray.100', 'whiteAlpha.100');

  const currentEng = currentSurahName || 'Surah';
  const hasNext = Boolean(nextSurahName && nextSurahName !== 'End of Quran');
  const nextEng = hasNext ? nextSurahName : '';

  const modeSummary =
    playbackMode === 'repeat'
      ? 'Surah Mode is set to repeat this Surah.'
      : playbackMode === 'next' && hasNext
      ? 'Surah Mode is set to advance to the next Surah.'
      : 'Choose whether to repeat this Surah or move to the next Surah.';

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size="md">
      <ModalOverlay />
      <ModalContent bg={modalBg} mx={3}>
        <ModalHeader borderBottomWidth="1px" borderColor={modalHeaderBorderColor} pr={10}>
          <Box>
            <Text fontSize="lg" fontWeight="semibold" noOfLines={1}>
              {currentEng} Completed
            </Text>
            {currentSurahArabic ? (
              <Text fontSize="md" dir="rtl" textAlign="left" opacity={0.85} mt={0.5} noOfLines={1}>
                {currentSurahArabic}
              </Text>
            ) : null}
          </Box>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody py={4}>
          <Text fontSize="sm" mb={3}>
            {modeSummary}
          </Text>
          <Box fontSize="xs" px={3} py={2} borderRadius="md" bg={subtleBg}>
            <Text noOfLines={1}>
              <strong>Current:</strong> {currentEng}
              {currentSurahArabic ? ` Â· ${currentSurahArabic}` : ''}
            </Text>
            {hasNext ? (
              <Text noOfLines={1} mt={1}>
                <strong>Next:</strong> {nextEng}
                {nextSurahArabic ? ` Â· ${nextSurahArabic}` : ''}
              </Text>
            ) : (
              <Text opacity={0.75} mt={1}>
                End of Quran
              </Text>
            )}
          </Box>
        </ModalBody>
        <ModalFooter flexDirection="column" alignItems="stretch" gap={2} pt={0}>
          <Button
            colorScheme="blue"
            w="100%"
            justifyContent="space-between"
            onClick={() => {
              repeatSurah?.();
              onClose();
            }}
          >
            <Text as="span" noOfLines={1}>Repeat {currentEng}</Text>
            {currentSurahArabic ? (
              <Text as="span" dir="rtl" fontSize="sm" opacity={0.9} ml={2}>
                {currentSurahArabic}
              </Text>
            ) : null}
          </Button>
          {hasNext && (
            <Button
              colorScheme="green"
              w="100%"
              justifyContent="space-between"
              onClick={() => {
                playNextSurah?.();
                onClose();
              }}
            >
              <Text as="span" noOfLines={1}>Next: {nextEng}</Text>
              {nextSurahArabic ? (
                <Text as="span" dir="rtl" fontSize="sm" opacity={0.9} ml={2}>
                  {nextSurahArabic}
                </Text>
              ) : null}
            </Button>
          )}
          <Button variant="ghost" w="100%" onClick={onClose}>
            Close
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export { default as TafsirModal } from './TafsirModal';