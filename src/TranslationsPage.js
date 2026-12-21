import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  Box,
  Heading,
  Text,
  Stack,
  Checkbox,
  CheckboxGroup,
  SimpleGrid,
  Spinner,
  Alert,
  AlertIcon,
  Input,
  FormControl,
  FormLabel,
  Badge,
  useColorModeValue,
} from '@chakra-ui/react';
import { FaLanguage } from 'react-icons/fa';

const TranslationsPage = ({ currentLanguages = [], setCurrentLanguages }) => {
  const [allTranslations, setAllTranslations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const headingColor = useColorModeValue('gray.800', 'gray.100');
  const textColor = useColorModeValue('gray.500', 'gray.400');
  const inputBg = useColorModeValue('white', 'gray.700');
  const inputBorderColor = useColorModeValue('gray.200', 'gray.600');

  useEffect(() => {
    let active = true;
    const fetchTranslations = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await axios.get('https://api.alquran.cloud/v1/edition');
        if (!active) return;
        const editions = Array.isArray(response.data?.data) ? response.data.data : [];
        const filteredTranslations = editions.filter(
          (edition) => edition.type === 'translation' && edition.format === 'text'
        );
        setAllTranslations(filteredTranslations);
      } catch (err) {
        if (!active) return;
        console.error('Error fetching translations:', err);
        setError('Failed to load translation options. Please try again later.');
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    fetchTranslations();
    return () => {
      active = false;
    };
  }, []);

  const handleLanguageToggle = (identifier) => {
    const updatedLanguages = currentLanguages.includes(identifier)
      ? currentLanguages.filter((lang) => lang !== identifier)
      : [...currentLanguages, identifier];

    setCurrentLanguages?.(updatedLanguages);
    try {
      localStorage.setItem('Qlangs', JSON.stringify(updatedLanguages));
    } catch (err) {
      console.error('Failed to save language preferences:', err);
    }
  };

  const filteredTranslations = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return allTranslations;
    return allTranslations.filter(
      (translation) =>
        translation.englishName?.toLowerCase().includes(term) ||
        translation.name?.toLowerCase().includes(term) ||
        translation.identifier?.toLowerCase().includes(term)
    );
  }, [allTranslations, searchTerm]);

  return (
    <Box>
      <Heading size="md" mb={4} display="flex" alignItems="center" color={headingColor}>
        <FaLanguage style={{ marginRight: '8px' }} />
        Select Translations
      </Heading>

      <FormControl mb={4}>
        <FormLabel htmlFor="translation-search">Search Translations</FormLabel>
        <Input
          id="translation-search"
          placeholder="Search by name or identifier..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          mb={2}
          bg={inputBg}
          borderColor={inputBorderColor}
        />
      </FormControl>

      {isLoading && (
        <Stack align="center" py={4}>
          <Spinner size="md" />
          <Text>Loading translations...</Text>
        </Stack>
      )}

      {error && (
        <Alert status="error" mt={4}>
          <AlertIcon />
          {error}
        </Alert>
      )}

      {!isLoading && !error && (
        <CheckboxGroup colorScheme="blue" value={currentLanguages}>
          <SimpleGrid columns={{ base: 1, sm: 2, md: 2 }} spacing={2}>
            {filteredTranslations.length === 0 ? (
              <Text color={textColor}>No matching translations found.</Text>
            ) : (
              filteredTranslations.map((translation) => (
                <Checkbox
                  key={translation.identifier}
                  value={translation.identifier}
                  isChecked={currentLanguages.includes(translation.identifier)}
                  onChange={() => handleLanguageToggle(translation.identifier)}
                >
                  <Text as="span" fontSize="sm">
                    {translation.englishName}
                    <Badge ml={1} colorScheme="purple" variant="outline">
                      {translation.language}
                    </Badge>
                    <Text as="span" fontSize="xs" color={textColor} ml={1}>
                      ({translation.identifier})
                    </Text>
                  </Text>
                </Checkbox>
              ))
            )}
          </SimpleGrid>
        </CheckboxGroup>
      )}
    </Box>
  );
};

export default TranslationsPage;