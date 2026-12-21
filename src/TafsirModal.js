import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  Box,
  Flex,
  useColorModeValue,
  Spinner,
  Text,
  Heading,
  Button,
  ButtonGroup,
} from '@chakra-ui/react';
import ReactMarkdown from 'react-markdown';

const MARKDOWN_COMPONENTS = {
  h2: ({ node, color, ...props }) => (
    <Heading as="h2" size="md" color={color} mt={4} mb={2} fontWeight="bold" {...props} />
  ),
  p: ({ node, ...props }) => <Text mt={2} mb={2} lineHeight="1.8" {...props} />,
  ul: ({ node, ...props }) => <Box as="ul" mt={2} mb={2} pl={5} {...props} />,
  li: ({ node, ...props }) => <Text as="li" {...props} />,
  strong: ({ node, ...props }) => <Text as="span" fontWeight="bold" {...props} />,
  b: ({ node, ...props }) => <Text as="span" fontWeight="bold" {...props} />,
};

const TafsirSection = ({ ayah, surahInfo, selectedTafsirs = [], tafsirNames = {} }) => {
  const [tafsirData, setTafsirData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedTafsirAuthor, setSelectedTafsirAuthor] = useState(null);

  const modalBg = useColorModeValue('white', 'gray.700');
  const textColor = useColorModeValue('gray.800', 'white');
  const headingColor = useColorModeValue('darkGreen', 'gold');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const arabicColor = useColorModeValue('gray.600', 'gray.300');

  const fetchTafsir = useCallback(async (surahNumber, ayahNumber, authors, signal) => {
    setIsLoading(true);
    setError(null);
    try {
      const url = `https://quranapi.pages.dev/api/tafsir/${surahNumber}_${ayahNumber}.json`;
      const response = await axios.get(url, { signal });
      const allTafsirs = Array.isArray(response.data?.tafsirs) ? response.data.tafsirs : [];
      const filteredTafsirs = allTafsirs.filter((tafsir) => authors.includes(tafsir.author));
      setTafsirData(filteredTafsirs);
      setSelectedTafsirAuthor((prev) =>
        filteredTafsirs.some((t) => t.author === prev)
          ? prev
          : filteredTafsirs[0]?.author ?? null
      );
    } catch (err) {
      if (axios.isCancel?.(err) || err?.name === 'CanceledError') return;
      console.error(`Error fetching tafsir for surah ${surahNumber}, ayah ${ayahNumber}:`, err);
      setError('Failed to load tafsir. Please try again later.');
      setTafsirData([]);
      setSelectedTafsirAuthor(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!ayah || !surahInfo) return;
    const controller = new AbortController();
    fetchTafsir(surahInfo.number, ayah.numberInSurah, selectedTafsirs, controller.signal);
    return () => controller.abort();
  }, [ayah, surahInfo, selectedTafsirs, fetchTafsir]);

  if (!ayah || !surahInfo) {
    return null;
  }

  const currentTafsir = tafsirData.find((tafsir) => tafsir.author === selectedTafsirAuthor);

  return (
    <Box
      mt={4}
      p={4}
      borderWidth="1px"
      borderRadius="lg"
      bg={modalBg}
      borderColor={borderColor}
    >
      <Text as="h3" fontWeight="bold" fontSize="lg" mb={2}>
        Tafsir for Ayah {ayah.numberInSurah}
      </Text>

      {isLoading ? (
        <Flex justify="center" align="center" direction="column" py={5}>
          <Spinner size="md" color="green.500" mb={2} />
          <Text color={textColor}>Loading Tafsir...</Text>
        </Flex>
      ) : error ? (
        <Text color="red.500" textAlign="center">
          {error}
        </Text>
      ) : tafsirData.length > 0 ? (
        <>
          <Flex justifyContent={{ base: "flex-start", md: "center" }} mb={4} w="100%" maxW="100%" minW={0} overflowX="auto" data-tafsir-tabs="true">
            <ButtonGroup isAttached variant="outline" size="sm">
              {tafsirData.map((tafsir) => (
                <Button
                  key={tafsir.author}
                  onClick={() => setSelectedTafsirAuthor(tafsir.author)}
                  colorScheme={selectedTafsirAuthor === tafsir.author ? 'teal' : 'gray'}
                >
                  {tafsirNames[tafsir.author] || tafsir.author}
                </Button>
              ))}
            </ButtonGroup>
          </Flex>

          {currentTafsir && (
            <Box p={4} borderWidth="1px" borderRadius="lg" mb={4}>
              <Text fontWeight="bold" fontSize="lg" color={headingColor} mb={2}>
                {tafsirNames[currentTafsir.author] || currentTafsir.author}
              </Text>
              <Box
                fontSize="md"
                color={textColor}
                dir="auto"
                className="tafsir-content-wrapper"
              >
                <ReactMarkdown
                  components={{
                    ...MARKDOWN_COMPONENTS,
                    h2: ({ node, ...props }) => (
                      <Heading
                        as="h2"
                        size="md"
                        color={headingColor}
                        mt={4}
                        mb={2}
                        fontWeight="bold"
                        {...props}
                      />
                    ),
                    span: ({ node, lang, ...props }) =>
                      lang === 'ar' ? (
                        <Text
                          as="span"
                          fontFamily="'Amiri', serif"
                          fontSize="1.2rem"
                          lineHeight="2.5"
                          color={arabicColor}
                          {...props}
                        />
                      ) : (
                        <Text as="span" {...props} />
                      ),
                  }}
                >
                  {currentTafsir.content}
                </ReactMarkdown>
              </Box>
            </Box>
          )}
        </>
      ) : (
        <Text color="gray.500">
          No Tafsir available for the selected authors and ayah.
        </Text>
      )}
    </Box>
  );
};

export default TafsirSection;