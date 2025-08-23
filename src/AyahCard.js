import React, { useRef, useEffect, forwardRef } from 'react';
import {
  Box, Card, CardBody, Text, Flex, IconButton, Tooltip, Stack,
  Tag, TagLeftIcon, TagLabel, useColorModeValue, Center, Heading,
  Button,
} from '@chakra-ui/react';
import { FaPlay, FaStop, FaRegFileAudio, FaRegCirclePlay, FaBookOpen } from 'react-icons/fa6';
import { FaLanguage } from 'react-icons/fa';
import { MdBookmark, MdBookmarkBorder } from 'react-icons/md';
import TafsirSection from './TafsirModal';

// AyahCard Component
const AyahCard = React.memo(forwardRef(({
  ayah,
  index,
  currentlyPlayingAyahIndex,
  isSelected,
  toggleAyahSelection,
  handleAyahClick,
  currentLanguages,
  translationNames,
  ayahRefs,
  highlightColor,
  arabicFontSize,
  translationFontSize,
  grayTextColor,
  arabicTextColor,
  cachedAyahAudio,
  arabicScript,
  fontFamily,
  stopAudio,
  surahName, // You can keep this prop, but it's no longer rendered as a Heading
  onViewTafsir,
  isTafsirVisible,
  surahInfo,
  selectedTafsirs,
  tafsirNames,
}, ref) => {
  const isPlaying = currentlyPlayingAyahIndex === index;
  const isAyahSelected = isSelected;

  const ayahCardBg = useColorModeValue(
    isAyahSelected ? 'brand.100' : 'white',
    isAyahSelected ? 'brand.900' : 'gray.800'
  );
  const ayahNumberColor = useColorModeValue('brand.600', 'brand.300');
  const tafsirColor = useColorModeValue('brand.800', 'brand.100');
  const audioColor = useColorModeValue('brand.500', 'brand.200');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  useEffect(() => {
    if (ref && ref.current) {
        ayahRefs.current[ayah.numberInSurah] = ref.current;
    }
  }, [ayah.numberInSurah, ayahRefs, ref]);

  return (
    <Card
      key={ayah.number}
      borderWidth="1px"
      borderRadius="lg"
      overflow="hidden"
      bg={isPlaying ? highlightColor : ayahCardBg}
      ref={ref}
      id={`ayah-${ayah.numberInSurah}`}
    >
      <CardBody>
        <Flex justify="space-between" align="center" mb={2}>
          <Flex alignItems="center" gap={2}>
            <Tooltip label={`${surahName}: Ayah ${ayah.numberInSurah}`} placement="top">
              <Flex alignItems="center" gap={2}>
                <Button
                  bg="green.500"
                  color="white"
                  _hover={{ bg: "green.600" }}
                  size="sm"
                  aria-label="Ayah Number"
                >
                  Ayah {ayah.numberInSurah}
                </Button>
                {/* ❌ Removed the redundant Surah name heading */}
              </Flex>
            </Tooltip>
          </Flex>
          {/* UPDATED: Play button is now here at the top right */}
          <Flex gap={1}>
            <Tooltip label={isPlaying ? "Stop Audio" : "Play Audio"} placement="top">
              <IconButton
                icon={isPlaying ? <FaStop /> : <FaRegCirclePlay />}
                onClick={() => isPlaying ? stopAudio() : handleAyahClick(index)}
                bg="green.500"
                color="white"
                _hover={{ bg: "green.600" }}
                aria-label="Play Ayah Audio"
              />
            </Tooltip>
          </Flex>
        </Flex>

        <Box
          mt={4}
          fontSize={`${arabicFontSize}px`}
          fontFamily={fontFamily}
          textAlign="center"
          dir="rtl"
          color={arabicTextColor}
          style={{ lineHeight: 2.2, whiteSpace: 'pre-wrap' }}
          dangerouslySetInnerHTML={{ __html: ayah.text.replace(/(\u06DD)/g, '<span style="color:red">$1</span>') }}
        />

        <Stack spacing={4} mt={4}>
          {currentLanguages.map((lang, langIndex) => (
            <Box key={langIndex} pt={2} borderTop="1px" borderColor={borderColor}>
              <Flex align="center" gap={2} mb={2}>
                <Tag size="sm" colorScheme="blue" borderRadius="full">
                  <TagLeftIcon as={FaLanguage} />
                  <TagLabel>{translationNames[lang] || lang}</TagLabel>
                </Tag>
              </Flex>
              <Text fontSize={`${translationFontSize}px`} color={grayTextColor}>
                {ayah.translations.find(t => t.lang === lang)?.text || 'Translation not available.'}
              </Text>
            </Box>
          ))}
        </Stack>

        {/* NEW: Tafsir Button is now here at the bottom left */}
        <Flex justify="flex-start" mt={4}>
          <Tooltip label="View Tafsir" placement="top">
            <Button
              leftIcon={<FaBookOpen />}
              onClick={() => onViewTafsir(ayah.numberInSurah)}
              bg="green.500"
              color="white"
              _hover={{ bg: "green.600" }}
              size="sm"
              aria-label="View Tafsir"
            >
              Tafsir
            </Button>
          </Tooltip>
        </Flex>

        {/* CONDITIONAL RENDERING: Display Tafsir section if the state is true */}
        {isTafsirVisible && (
          <TafsirSection
            ayah={ayah}
            surahInfo={surahInfo}
            selectedTafsirs={selectedTafsirs}
            tafsirNames={tafsirNames}
          />
        )}
      </CardBody>
    </Card>
  );
}));

AyahCard.displayName = 'AyahCard';

export default AyahCard;