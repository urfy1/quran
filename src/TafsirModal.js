import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  Box, Flex, useColorModeValue,
  Spinner, Text, Heading, Button, ButtonGroup
} from '@chakra-ui/react';
import ReactMarkdown from 'react-markdown';

const TafsirSection = ({ ayah, surahInfo, selectedTafsirs, tafsirNames }) => {
  const [tafsirData, setTafsirData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  // ✅ New state to manage the selected tafsir's author name
  const [selectedTafsirAuthor, setSelectedTafsirAuthor] = useState(null);

  const modalBg = useColorModeValue('white', 'gray.700');
  const textColor = useColorModeValue('gray.800', 'white');
  const headingColor = useColorModeValue('darkGreen', 'gold');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const arabicColor = useColorModeValue('gray.600', 'gray.300');

  const fetchTafsir = useCallback(async (surahNumber, ayahNumber, selectedTafsirs) => {
    setIsLoading(true);
    setError(null);
    setTafsirData([]);
    try {
      const url = `https://quranapi.pages.dev/api/tafsir/${surahNumber}_${ayahNumber}.json`;
      const response = await axios.get(url);
      const allTafsirs = response.data.tafsirs;
      const filteredTafsirs = allTafsirs.filter(tafsir =>
        selectedTafsirs.includes(tafsir.author)
      );
      setTafsirData(filteredTafsirs);
    } catch (err) {
      console.error(`Error fetching tafsir for surah ${surahNumber}, ayah ${ayahNumber}:`, err);
      setError('Failed to load tafsir. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ayah && surahInfo) {
      fetchTafsir(surahInfo.number, ayah.numberInSurah, selectedTafsirs);
    }
  }, [ayah, surahInfo, selectedTafsirs, fetchTafsir]);

  // ✅ Set the initial selected tafsir when data is fetched
  useEffect(() => {
    if (tafsirData.length > 0 && !selectedTafsirAuthor) {
      setSelectedTafsirAuthor(tafsirData[0].author);
    }
  }, [tafsirData, selectedTafsirAuthor]);

  if (!ayah || !surahInfo) {
    return null;
  }

  const markdownComponents = {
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
    p: ({ node, ...props }) => (
      <Text
        mt={2}
        mb={2}
        lineHeight="1.8"
        {...props}
      />
    ),
    ul: ({ node, ...props }) => (
      <Box as="ul" mt={2} mb={2} pl={5} {...props} />
    ),
    li: ({ node, ...props }) => (
      <Text as="li" {...props} />
    ),
    strong: ({ node, ...props }) => (
      <Text as="span" fontWeight="bold" {...props} />
    ),
    b: ({ node, ...props }) => (
      <Text as="span" fontWeight="bold" {...props} />
    ),
  };

  // ✅ Find the currently selected tafsir data
  const currentTafsir = tafsirData.find(tafsir => tafsir.author === selectedTafsirAuthor);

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
        <Text color="red.500" textAlign="center">{error}</Text>
      ) : tafsirData.length > 0 ? (
        <>
          {/* ✅ New ButtonGroup for the tafsir toggle */}
          <Flex justifyContent="center" mb={4}>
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
                sx={{
                  "& *": {
                    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
                  },
                  "& :lang(ar)": {
                    fontFamily: "'Amiri', serif",
                    fontSize: "1.2rem",
                    lineHeight: "2.5",
                    color: arabicColor,
                  },
                  "& strong, & b": { fontWeight: "bold" },
                }}
              >
                <ReactMarkdown components={markdownComponents}>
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