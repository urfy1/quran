import React, { useEffect, useMemo, forwardRef } from 'react';

import { useInView } from './useInView';
import {

  Box,

  Card,

  CardBody,

  Text,

  Flex,

  IconButton,

  Tooltip,

  Stack,

  Tag,

  TagLeftIcon,

  TagLabel,

  useColorModeValue,

  Button,

  Menu,

  MenuButton,

  MenuList,

  MenuItem,

} from '@chakra-ui/react';

import { FaStop, FaRegCirclePlay, FaBookOpen, FaDownload, FaShareNodes, FaEllipsisVertical } from 'react-icons/fa6';

import { FaLanguage } from 'react-icons/fa';

import TafsirSection from './TafsirModal';



const formatArabicWithEndMarker = (text = '', fontName = '') => {
  const normalizedFont = String(fontName).toLowerCase();
  const isIndoPak =
    normalizedFont.includes('indopak') ||
    normalizedFont.includes('indo-pak') ||
    normalizedFont.includes('nastaleeq');

  const cleanedText = String(text)
    .replace(
      /[\u200C-\u200F\u202A-\u202E\u2066-\u2069]*[\u06DD\u06DE\u06E9\u0600-\u0605][\u0660-\u0669\u06F0-\u06F9\u200C-\u200F\u202A-\u202E\u2066-\u2069]*/g,
      ''
    )
    .replace(isIndoPak ? /[\u06DD\u06DE\u06E9]/g : /(?!)/g, '');

  return cleanedText;
};



const AyahCard = React.memo(

  forwardRef(

    (

      {

        ayah,

        index,

        currentlyPlayingAyahIndex,

        isSelected,

        onAudioAction,

        currentLanguages = [],

        translationNames = {},

        ayahRefs,

        highlightColor,

        arabicFontSize,

        translationFontSize,

        grayTextColor,

        arabicTextColor,

        fontFamily,

        surahName,

        onViewTafsir,

        isTafsirVisible,

        surahInfo,

        selectedTafsirs,

        tafsirNames,

        isLastResumed = false,

        isPlayed = false,

        onShareAyah,

        onJumpToAyah,

        onDownloadAyah,

        onOpenSettings,

      },

      ref

    ) => {

      const isPlaying = currentlyPlayingAyahIndex === index || (typeof ayah?.numberInSurah === 'number' && currentlyPlayingAyahIndex === ayah.numberInSurah - 1);

  const cardRef = React.useRef(null);
  const isInView = useInView(cardRef, { rootMargin: '0px', threshold: 0.35 });
      const isHighlighted = isPlaying || Boolean(isLastResumed);



      const ayahCardBg = useColorModeValue(

        isSelected ? 'brand.100' : 'white',

        isSelected ? 'brand.900' : 'gray.800'

      );

      const borderColor = useColorModeValue('gray.200', 'gray.600');

      const playedColor = useColorModeValue('green.600', 'green.300');

      const playBtnBg = useColorModeValue('teal.50', 'teal.900');

      const playBtnColor = useColorModeValue('teal.600', 'teal.300');



      useEffect(() => {

        if (ref && typeof ref === 'object' && ref.current && ayahRefs?.current) {

          ayahRefs.current[ayah.numberInSurah] = ref.current;

        }

      }, [ayah?.numberInSurah, ayahRefs, ref]);



      const translationMap = useMemo(() => {

        const map = new Map();

        if (Array.isArray(ayah?.translations)) {

          for (const item of ayah.translations) {

            if (item?.lang && !map.has(item.lang)) {

              map.set(item.lang, item.text);

            }

          }

        }

        return map;

      }, [ayah?.translations]);



      /* MOBILE_HAFS_FONT_FALLBACK */
    const isMobileViewport =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 768px)').matches;
    const isHafsFont = String(fontFamily || '').toLowerCase().includes('hafs');
    const isIndoPakFont = /indopak|indo-pak|nastaleeq/i.test(String(fontFamily || ''));
    const effectiveFontFamily =
      isMobileViewport && isHafsFont
        ? "'Scheherazade New', 'Noto Naskh Arabic', serif"
        : fontFamily;

    const formattedArabic = useMemo(

        () => formatArabicWithEndMarker(ayah?.text, effectiveFontFamily),

        [ayah?.text, effectiveFontFamily]

      );



      if (!ayah) return null;



      return (

        <Card ref={(node) => { cardRef.current = node; if (typeof ref === "function") ref(node); else if (ref) ref.current = node; }} role="group"

          borderRadius="lg"

          overflow="hidden"

          bg={isHighlighted ? highlightColor : ayahCardBg}

          borderColor={isPlaying ? 'blue.400' : (isLastResumed ? 'teal.400' : (isPlayed ? 'green.300' : borderColor))}

          borderWidth={isHighlighted ? '2px' : '1px'}

          borderLeftWidth={isPlaying ? '6px' : (isLastResumed ? '4px' : undefined)}

          borderLeftColor={isPlaying ? 'blue.500' : (isLastResumed ? 'teal.400' : undefined)}

          boxShadow={isPlaying ? '0 0 0 1px rgba(66, 153, 225, 0.45), md' : undefined}

          transition="background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease"

          data-playing={isPlaying ? 'true' : 'false'}

          data-ayah={ayah.numberInSurah}


          id={`ayah-${ayah.numberInSurah}`}

          scrollMarginTop={{ base: '120px', md: '100px' }}

        >

          <CardBody>

            <Flex justify="space-between" align="center" mb={2}>

              <Flex alignItems="center" gap={2}>

                <Tooltip label={`${surahName ?? ''}: Ayah ${ayah.numberInSurah}`} placement="top">

                  <Button

                    bg={isPlaying ? 'teal.500' : playBtnBg}

                    color={isPlaying ? 'white' : (isPlayed ? playedColor : playBtnColor)}

                    _hover={{ bg: isPlaying ? 'teal.600' : 'teal.100' }}

                    size="sm"

                    aria-label="Ayah Number"

                  >

                    Ayah {ayah.numberInSurah}

                  </Button>

                </Tooltip>

              </Flex>

              <Flex gap={2} align="center">

                {isHighlighted && typeof onOpenSettings === 'function' && (

                  <Button

                    size="sm"

                    variant="outline"

                    onClick={onOpenSettings}

                  >

                    Settings

                  </Button>

                )}

                <Tooltip label={isPlaying ? 'Stop Audio' : 'Play Audio'} placement="top">

                  <IconButton

                    icon={isPlaying ? <FaStop /> : <FaRegCirclePlay />}

                    onClick={onAudioAction}

                    bg="green.500"

                    color="white"

                    _hover={{ bg: 'green.600' }}

                    aria-label={isPlaying ? 'Stop Ayah Audio' : 'Play Ayah Audio'}

                  
                      opacity={isInView || isPlaying ? 1 : 0}
                      pointerEvents={isInView || isPlaying ? 'auto' : 'none'}
                      transition="opacity 0.15s ease"/>

                </Tooltip>

                {(onShareAyah || onDownloadAyah || typeof onJumpToAyah === 'function') && (

                  <Menu placement="bottom-end" isLazy>

                    <Tooltip label="Share & Download" placement="top">

                      <MenuButton

                        as={IconButton}

                        icon={<FaEllipsisVertical />}

                        size="sm"

                        variant="ghost" opacity={0.75} _hover={{ opacity: 1 }}

                        color={grayTextColor}

                        aria-label="Share and download options"

                      />

                    </Tooltip>

                    <MenuList minW="175px" fontSize="sm">

                      {typeof onShareAyah === 'function' && (

                        <MenuItem icon={<FaShareNodes />} onClick={() => onShareAyah(ayah)}>

                          Share Ayah

                        </MenuItem>

                      )}

                      {typeof onJumpToAyah === 'function' && (

                        <MenuItem

                          icon={<FaBookOpen />}

                          onClick={() => onJumpToAyah(ayah.numberInSurah)}

                        >

                          Jump to Ayah...

                        </MenuItem>

                      )}

                      {typeof onDownloadAyah === 'function' && (

                        <MenuItem icon={<FaDownload />} onClick={() => onDownloadAyah(ayah)}>

                          Download Ayah

                        </MenuItem>

                      )}

                    </MenuList>

                  </Menu>

                )}

              </Flex>

            </Flex>



            <Box

              mt={4}

              fontSize={arabicFontSize ? `${arabicFontSize}px` : undefined}

              fontFamily={effectiveFontFamily}

              data-script={isIndoPakFont ? 'indopak' : isHafsFont ? 'hafs' : undefined}

              textAlign="center"

              dir="rtl"

              color={arabicTextColor}

              style={{ lineHeight: 2.2, whiteSpace: 'pre-wrap' }}

            >

              {formattedArabic}

            </Box>



            <Stack spacing={4} mt={4}>

              {currentLanguages.map((lang) => (

                <Box key={lang} pt={2} borderTop="1px" borderColor={borderColor}>

                  <Flex align="center" gap={2} mb={2}>

                    <Tag size="sm" colorScheme="blue" borderRadius="full">

                      <TagLeftIcon as={FaLanguage} />

                      <TagLabel>{translationNames[lang] || lang}</TagLabel>

                    </Tag>

                  </Flex>

                  <Text

                    fontSize={translationFontSize ? `${translationFontSize}px` : undefined}

                    color={grayTextColor}

                  >

                    {translationMap.get(lang) || 'Translation not available.'}

                  </Text>

                </Box>

              ))}

            </Stack>



            <Flex justify="flex-start" mt={4}>

              <Tooltip label="View Tafsir" placement="top">

                <Button

                  leftIcon={<FaBookOpen />}

                  onClick={() => onViewTafsir?.(ayah.numberInSurah)}

                  opacity={isPlaying ? 1 : 0}

                  pointerEvents={isPlaying ? 'auto' : 'none'}

                  _groupHover={{ opacity: 1, pointerEvents: 'auto' }}

                  _focusWithin={{ opacity: 1, pointerEvents: 'auto' }}

                  transition="opacity 0.15s ease"

                  bg="green.500"

                  color="white"

                  _hover={{ bg: 'green.600' }}

                  size="sm"

                  aria-label="View Tafsir"

                >

                  Tafsir

                </Button>

              </Tooltip>

            </Flex>



            {isTafsirVisible && (

              <Box w="100%" maxW="100%" minW={0} overflow="hidden" data-tafsir-card="true" mt={3}><TafsirSection

                ayah={ayah}

                surahInfo={surahInfo}

                selectedTafsirs={selectedTafsirs}

                tafsirNames={tafsirNames}

              />

            </Box>)}

          </CardBody>

        </Card>

      );

    }

  )

);



AyahCard.displayName = 'AyahCard';



export default AyahCard;
