import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import {
  Badge,
  Box,
  Button,
  Divider,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  List,
  ListItem,
  Select,
  Text,
  useColorModeValue,
  useDisclosure,
} from '@chakra-ui/react';

function getSurahNum(s) {
  return Number(s?.number ?? s?.id ?? 0);
}

function parseReference(raw, surahs) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;

  // Match numeric pair: 38:4, 38 4, 38/4, 38-4
  const pairMatch = trimmed.match(/^(\d{1,3})\s*[:/\-\s]\s*(\d{1,3})$/);
  if (pairMatch) {
    return { surahNum: Number(pairMatch[1]), ayahNum: Number(pairMatch[2]) };
  }

  // Match name + ayah: "kahf 18", "saad 4"
  const namePair = trimmed.match(/^(.+?)\s+(\d{1,3})$/);
  if (namePair) {
    const q = namePair[1].toLowerCase();
    const found = surahs.find((s) => {
      const eng = String(s.englishName || s.name || '').toLowerCase();
      const translit = String(s.englishNameTranslation || '').toLowerCase();
      return eng.includes(q) || translit.includes(q);
    });
    if (found) {
      return { surahNum: getSurahNum(found), ayahNum: Number(namePair[2]) };
    }
  }

  return null;
}

export default function QuickJumpBar({
  surahs = [],
  currentSurahNumber = 1,
  currentSurahName = '',
  currentAyahNumber = 1,
  onSelectSurah,
  onJumpToAyah,
}) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [search, setSearch] = useState('');
  const searchInputRef = useRef(null);
  const drawerContentRef = useRef(null);
  const [draftSurah, setDraftSurah] = useState(Number(currentSurahNumber) || 1);
  const [draftAyah, setDraftAyah] = useState(Number(currentAyahNumber) || 1);

  const pillBg = useColorModeValue('gray.900', 'gray.800');
  const pillColor = useColorModeValue('white', 'gray.100');
  const drawerBg = useColorModeValue('white', '#0f141d');
  const panelBg = useColorModeValue('gray.50', '#151c28');
  const inputBg = useColorModeValue('white', '#1b2433');
  const borderColor = useColorModeValue('gray.200', 'whiteAlpha.160');
  const itemHoverBg = useColorModeValue('gray.100', 'whiteAlpha.100');
  const activeBg = useColorModeValue('teal.50', 'rgba(49, 151, 149, 0.22)');
  const activeBorder = useColorModeValue('teal.400', 'teal.300');
  const mutedColor = useColorModeValue('gray.600', 'gray.400');

  const draftSurahObj = useMemo(
    () => surahs.find((s) => getSurahNum(s) === Number(draftSurah)),
    [surahs, draftSurah]
  );

  const draftTotalAyahs = Math.max(Number(draftSurahObj?.numberOfAyahs) || 1, 1);
  const draftSurahName =
    draftSurahObj?.englishName ||
    draftSurahObj?.name ||
    (Number(draftSurah) === Number(currentSurahNumber) ? currentSurahName : '') ||
    `Surah ${draftSurah}`;

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setDraftSurah(Number(currentSurahNumber) || 1);
      setDraftAyah(Number(currentAyahNumber) || 1);
    }
  }, [isOpen, currentAyahNumber, currentSurahNumber]);

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return surahs;
    const parsed = parseReference(q, surahs);
    if (parsed) {
      return surahs.filter((s) => getSurahNum(s) === parsed.surahNum);
    }
    return surahs.filter((s) => {
      const num = String(getSurahNum(s));
      const eng = String(s.englishName || s.name || '').toLowerCase();
      const ar = String(s.name || '').toLowerCase();
      return num.includes(q) || eng.includes(q) || ar.includes(q);
    });
  }, [surahs, search]);

  const clampAyah = useCallback(
    (ayah, surahNum) => {
      const obj = surahs.find((s) => getSurahNum(s) === Number(surahNum));
      const maxAyah = Math.max(Number(obj?.numberOfAyahs) || 1, 1);
      const parsed = Number.isFinite(Number(ayah)) ? Number(ayah) : 1;
      return Math.min(Math.max(parsed, 1), maxAyah);
    },
    [surahs]
  );

  const commitJump = useCallback(
    (targetSurah, targetAyah) => {
      const sNum = Number(targetSurah) || 1;
      const aNum = clampAyah(targetAyah, sNum);
      const surahChanged = sNum !== Number(currentSurahNumber);

      if (surahChanged && typeof onSelectSurah === 'function') {
        onSelectSurah(sNum, aNum);
        if (typeof onJumpToAyah === 'function' && onSelectSurah.length <= 1) {
          setTimeout(() => onJumpToAyah(aNum), 0);
        }
      } else if (typeof onJumpToAyah === 'function') {
        onJumpToAyah(aNum);
      } else if (typeof onSelectSurah === 'function') {
        onSelectSurah(sNum, aNum);
      }
      onClose();
    },
    [clampAyah, currentSurahNumber, onJumpToAyah, onSelectSurah, onClose]
  );

  const handlePickSurah = (surahNum) => {
    const num = Number(surahNum);
    setDraftSurah(num);
    setDraftAyah((prev) => clampAyah(prev, num));
  };

  const handleSearchKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    const parsed = parseReference(search, surahs);
    if (parsed) {
      e.preventDefault();
      commitJump(parsed.surahNum, parsed.ayahNum);
    } else if (filteredSurahs.length === 1) {
      e.preventDefault();
      const onlyNum = getSurahNum(filteredSurahs[0]);
      commitJump(onlyNum, 1);
    }
  };

  const quickAyahs = useMemo(() => {
    const mid = Math.max(1, Math.round(draftTotalAyahs / 2));
    return [...new Set([1, mid, draftTotalAyahs])];
  }, [draftTotalAyahs]);

  return (
    <>
      <Box
        position="fixed"
        bottom="max(12px, env(safe-area-inset-bottom))"
        left="50%"
        transform="translateX(-50%)"
        zIndex={20}
      >
        <Button
          size="sm"
          borderRadius="full"
          bg={pillBg}
          color={pillColor}
          border="1px solid"
          borderColor={borderColor}
          backdropFilter="blur(10px)"
          boxShadow="lg"
          px={4}
          onClick={onOpen}
          _hover={{ transform: 'translateY(-1px)', borderColor: activeBorder }}
          transition="all 0.15s ease"
        >
          {currentSurahName || `Surah ${currentSurahNumber}`} • {currentSurahNumber}:{currentAyahNumber || 1}
        </Button>
      </Box>

      <Drawer trapFocus={false} zIndex={1500}
        isOpen={isOpen}
        placement="bottom"
        onClose={onClose}
        size="full"
        initialFocusRef={drawerContentRef}
        returnFocusOnClose={false}
      >
        <DrawerOverlay zIndex={1400} bg="rgba(5, 10, 18, 0.82)" />
        <DrawerContent
          ref={drawerContentRef}
          tabIndex={-1}
          bg={drawerBg}
          borderTopRadius={{ base: 'none', md: '2xl' }}
          borderTop={{ base: 'none', md: '1px solid' }}
          borderColor={borderColor}
          h={{ base: '100dvh', md: '86vh' }}
          maxH={{ base: '100dvh', md: '86vh' }}
          maxW="920px"
          mx="auto"
          zIndex={1501}
          pointerEvents="auto"
          display="flex"
          flexDirection="column"
        >
          <DrawerCloseButton top={4} right={4} />
          <DrawerHeader pb={3} borderBottom="1px solid" borderColor={borderColor}>
            <Flex align="center" justify="space-between" pr={8} gap={3} flexWrap="wrap">
              <Box>
                <Text fontSize="lg" fontWeight="semibold">
                  Jump to Surah / Ayah
                </Text>
                <Text fontSize="xs" color={mutedColor}>
                  Type a reference like <Text as="span" fontFamily="mono">38:4</Text> or{' '}
                  <Text as="span" fontFamily="mono">Kahf 18</Text>, or pair a Surah and Ayah below.
                </Text>
              </Box>
              <Badge colorScheme="teal" variant="subtle" borderRadius="full" px={3} py={1}>
                Target: {draftSurah}:{draftAyah}
              </Badge>
            </Flex>
          </DrawerHeader>

          <DrawerBody py={4} overflowY="auto">
            <Flex direction={{ base: 'column', md: 'row' }} gap={4} align="stretch">
              {/* Left: Surah Search & List */}
              <Box flex="1.25" minW={0}>
                <FormControl mb={3}>
                  <FormLabel fontSize="xs" textTransform="uppercase" letterSpacing="wider" color={mutedColor} mb={1.5}>
                    1. Choose Surah
                  </FormLabel>
                  <InputGroup size="md">
                    <InputLeftElement pointerEvents="none" color={mutedColor} fontSize="sm">
                      /
                    </InputLeftElement>
                    <Input
                      ref={searchInputRef}
                      placeholder="Search name, number, or 38:4..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={handleSearchKeyDown}
                      bg={inputBg}
                      borderColor={borderColor}
                      _focus={{ borderColor: activeBorder, boxShadow: '0 0 0 1px var(--chakra-colors-teal-300)' }}
                    />
                  </InputGroup>
                </FormControl>

                <List
                  spacing={1.5}
                  maxH={{ base: '42dvh', md: '46vh' }}
                  overflowY="auto"
                  bg={panelBg}
                  p={2}
                  borderRadius="xl"
                  border="1px solid"
                  borderColor={borderColor}
                >
                  {filteredSurahs.map((s) => {
                    const num = getSurahNum(s);
                    const isDraft = num === Number(draftSurah);
                    const isCurrent = num === Number(currentSurahNumber);
                    return (
                      <ListItem
                        key={num}
                        px={3}
                        py={2.5}
                        borderRadius="lg"
                        cursor="pointer"
                        bg={isDraft ? activeBg : 'transparent'}
                        border="1px solid"
                        borderColor={isDraft ? activeBorder : 'transparent'}
                        _hover={{ bg: isDraft ? activeBg : itemHoverBg }}
                        onClick={() => handlePickSurah(num)}
                        onDoubleClick={() => commitJump(num, 1)}
                        display="flex"
                        justifyContent="space-between"
                        alignItems="center"
                        gap={3}
                        transition="background 0.12s ease"
                      >
                        <HStack spacing={3} minW={0}>
                          <Badge
                            borderRadius="md"
                            px={2}
                            py={0.5}
                            fontSize="xs"
                            colorScheme={isDraft ? 'teal' : 'gray'}
                            variant={isDraft ? 'solid' : 'subtle'}
                          >
                            {num}
                          </Badge>
                          <Box minW={0}>
                            <Text fontSize="sm" fontWeight={isDraft ? 'semibold' : 'medium'} isTruncated>
                              {s.englishName || s.name}
                            </Text>
                            {isCurrent && (
                              <Text fontSize="10px" color="teal.300">
                                Currently reading
                              </Text>
                            )}
                          </Box>
                        </HStack>

                        <HStack spacing={3} flexShrink={0}>
                          {s.name && s.englishName && (
                            <Text fontSize="sm" opacity={0.85} fontFamily="serif">
                              {s.name}
                            </Text>
                          )}
                          {s.numberOfAyahs ? (
                            <Text fontSize="xs" color={mutedColor}>
                              {s.numberOfAyahs}v
                            </Text>
                          ) : null}
                        </HStack>
                      </ListItem>
                    );
                  })}
                  {filteredSurahs.length === 0 && (
                    <Text fontSize="sm" color={mutedColor} textAlign="center" py={6}>
                      No matching Surah found.
                    </Text>
                  )}
                </List>
              </Box>

              {/* Right: Paired Ayah Picker */}
              <Box
                flex="0.85"
                bg={panelBg}
                p={4}
                borderRadius="xl"
                border="1px solid"
                borderColor={borderColor}
                display="flex"
                flexDirection="column"
                justifyContent="space-between"
                gap={4}
              >
                <Box>
                  <FormLabel fontSize="xs" textTransform="uppercase" letterSpacing="wider" color={mutedColor} mb={1}>
                    2. Choose Ayah
                  </FormLabel>
                  <Text fontWeight="semibold" fontSize="md" mb={3}>
                    {draftSurah}. {draftSurahName}
                  </Text>

                  <Select
                    value={String(clampAyah(draftAyah, draftSurah))}
                    onChange={(e) => setDraftAyah(Number(e.target.value))}
                    bg={inputBg}
                    borderColor={borderColor}
                    mb={3}
                  >
                    {Array.from({ length: draftTotalAyahs }, (_, idx) => idx + 1).map((num) => (
                      <option
                        key={num}
                        value={String(num)}
                        style={{ backgroundColor: '#151c28', color: '#f7fafc' }}
                      >
                        Ayah {num} of {draftTotalAyahs}
                      </option>
                    ))}
                  </Select>

                  <Text fontSize="xs" color={mutedColor} mb={2}>
                    Quick positions
                  </Text>
                  <HStack spacing={2} wrap="wrap">
                    {quickAyahs.map((pos) => {
                      const label = pos === 1 ? 'Start (1)' : pos === draftTotalAyahs ? `End (${pos})` : `Mid (${pos})`;
                      const selected = clampAyah(draftAyah, draftSurah) === pos;
                      return (
                        <Button
                          key={pos}
                          size="xs"
                          variant={selected ? 'solid' : 'outline'}
                          colorScheme={selected ? 'teal' : 'gray'}
                          onClick={() => setDraftAyah(pos)}
                        >
                          {label}
                        </Button>
                      );
                    })}
                  </HStack>
                </Box>

                <Box>
                  <Divider mb={3} borderColor={borderColor} />
                  <Text fontSize="xs" color={mutedColor}>
                    Tip: Double-click a Surah row to open Ayah 1 immediately.
                  </Text>
                </Box>
              </Box>
            </Flex>
          </DrawerBody>

          <DrawerFooter
            borderTop="1px solid"
            borderColor={borderColor}
            gap={3}
            pt={3}
            pb="calc(12px + env(safe-area-inset-bottom))"
            bg={drawerBg}
            flexShrink={0}
          >
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              colorScheme="teal"
              onClick={() => commitJump(draftSurah, draftAyah)}
            >
              Jump to {draftSurah}:{clampAyah(draftAyah, draftSurah)}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}
