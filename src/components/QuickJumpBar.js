import React, { useMemo, useState, useEffect } from 'react';
import {
  Box,
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  FormControl,
  FormLabel,
  Input,
  List,
  ListItem,
  Select,
  Text,
  useColorModeValue,
  useDisclosure,
} from '@chakra-ui/react';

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
  const [selectedAyah, setSelectedAyah] = useState(String(currentAyahNumber || 1));

  const pillBg = useColorModeValue('gray.800', 'whiteAlpha.200');
  const pillColor = useColorModeValue('white', 'gray.100');
  const drawerBg = useColorModeValue('white', 'gray.900');
  const itemHoverBg = useColorModeValue('gray.100', 'whiteAlpha.100');
  const activeBg = useColorModeValue('gray.200', 'whiteAlpha.200');

  const currentSurahObj = useMemo(
    () => surahs.find((s) => Number(s.number || s.id) === Number(currentSurahNumber)),
    [surahs, currentSurahNumber]
  );

  const totalAyahs = Number(currentSurahObj?.numberOfAyahs) || 0;

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setSelectedAyah(String(currentAyahNumber || 1));
    }
  }, [isOpen, currentAyahNumber, currentSurahNumber]);

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter((s) => {
      const num = String(s.number || s.id || '');
      const eng = (s.englishName || s.name || '').toLowerCase();
      const ar = (s.name || '').toLowerCase();
      return num.includes(q) || eng.includes(q) || ar.includes(q);
    });
  }, [surahs, search]);

  const handleSelectAyah = (e) => {
    const val = e.target.value;
    setSelectedAyah(val);
    const num = parseInt(val, 10);
    if (!Number.isNaN(num) && num > 0 && typeof onJumpToAyah === 'function') {
      onJumpToAyah(num);
      onClose();
    }
  };

  const handlePickSurah = (surahNum) => {
    if (typeof onSelectSurah === 'function') {
      onSelectSurah(surahNum);
    }
    onClose();
  };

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
          backdropFilter="blur(8px)"
          boxShadow="md"
          px={4}
          onClick={onOpen}
          _hover={{ opacity: 0.92 }}
        >
          {currentSurahName || `Surah ${currentSurahNumber}`} • {currentSurahNumber}:{currentAyahNumber || 1}
        </Button>
      </Box>

      <Drawer isOpen={isOpen} placement="bottom" onClose={onClose} size="md">
        <DrawerOverlay />
        <DrawerContent bg={drawerBg} borderTopRadius="xl" maxH="80vh">
          <DrawerCloseButton />
          <DrawerHeader pb={2}>Jump to Surah / Ayah</DrawerHeader>
          <DrawerBody pb={6}>
            <FormControl mb={4}>
              <FormLabel fontSize="sm" mb={1}>
                Ayah in {currentSurahName || `Surah ${currentSurahNumber}`}
                {totalAyahs > 0 ? ` (1–${totalAyahs})` : ''}
              </FormLabel>
              <Select
                value={selectedAyah}
                onChange={handleSelectAyah}
                bg={useColorModeValue('white', 'gray.800')}
              >
                {Array.from({ length: Math.max(totalAyahs, 1) }, (_, idx) => idx + 1).map((num) => (
                  <option
                    key={num}
                    value={String(num)}
                    style={{ backgroundColor: '#1a202c', color: '#f7fafc' }}
                  >
                    Ayah {num}
                  </option>
                ))}
              </Select>
            </FormControl>

            <FormControl mb={2}>
              <FormLabel fontSize="sm" mb={1}>
                Switch Surah
              </FormLabel>
              <Input
                placeholder="Search by name or number (e.g. 36, Kahf)"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </FormControl>

            <List spacing={1} maxH="40vh" overflowY="auto" mt={2}>
              {filteredSurahs.map((s) => {
                const num = s.number || s.id;
                const isActive = Number(num) === Number(currentSurahNumber);
                return (
                  <ListItem
                    key={num}
                    px={3}
                    py={2}
                    borderRadius="md"
                    cursor="pointer"
                    bg={isActive ? activeBg : 'transparent'}
                    _hover={{ bg: itemHoverBg }}
                    onClick={() => handlePickSurah(num)}
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                  >
                    <Text fontWeight={isActive ? 'semibold' : 'normal'}>
                      {num}. {s.englishName || s.name}
                    </Text>
                    {s.numberOfAyahs ? (
                      <Text fontSize="xs" opacity={0.65}>
                        {s.numberOfAyahs} ayahs
                      </Text>
                    ) : null}
                  </ListItem>
                );
              })}
            </List>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
}