// App.js

import React, { useState } from 'react';
import {
  ChakraProvider,
  Container,
  Box,
  useColorMode,
  useColorModeValue,
  extendTheme,
  Heading,
  Button,
  VStack,
} from '@chakra-ui/react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import QuranReaderPage from './QuranReaderPage';
import TranslationsPage from './TranslationsPage';
import TafsirsPage from './TafsirsPage';
import Electrical from './electrical';
import SplashScreen from './SplashScreen';

// Extend the Chakra UI theme without font definitions
const customTheme = extendTheme({
  config: {
    initialColorMode: 'light',
    useSystemColorMode: false,
  },
  colors: {
    light: {
      background: '#f8f8f8',
      text: '#333333',
      cardBg: '#ffffff',
      inputBg: 'white',
      inputBorder: 'gray.200',
      optionBg: 'white',
      optionColor: 'gray.800',
    },
    dark: {
      background: '#1a202c',
      text: '#e2e8f0',
      cardBg: '#2d3748',
      inputBg: '#2d3748',
      inputBorder: '#718096',
      optionBg: '#4a5568',
      optionColor: '#e2e8f0',
    },
    brand: {
      primary: '#1a73e8',
      secondary: '#0F4C81',
    },
  },
});

const AyahOptionsPage = () => {
    const navigate = useNavigate();
    const handleCopy = () => { alert("Ayah copied to clipboard!"); };
    const handleShare = () => { alert("Share functionality triggered!"); };
    const handleTafsir = () => { navigate('/tafsirs'); };
    const handleBack = () => { navigate(-1); };

    return (
        <Box p={4} maxW="md" mx="auto" mt={8} borderWidth="1px" borderRadius="lg" overflow="hidden" boxShadow="md">
            <Heading mb={4} size="lg">Options for Ayah</Heading>
            <VStack spacing={4}>
                <Button colorScheme="blue" width="full" onClick={handleCopy}>Copy Ayah</Button>
                <Button colorScheme="teal" width="full" onClick={handleShare}>Share Ayah</Button>
                <Button colorScheme="green" width="full" onClick={handleTafsir}>View Tafsir</Button>
                <Button colorScheme="gray" width="full" onClick={handleBack}>Go Back</Button>
            </VStack>
        </Box>
    );
};

const MainAppContent = () => {
  const { colorMode, toggleColorMode } = useColorMode();
  const bgColor = useColorModeValue('light.background', 'dark.background');
  const textColor = useColorModeValue('light.text', 'dark.text');

  return (
    <Box bg={bgColor} color={textColor} minH="100vh">
      <Container maxW="container.lg" py={2} px={4}>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<QuranReaderPage colorMode={colorMode} toggleColorMode={toggleColorMode} />} />
            <Route path="/quran-reader" element={<QuranReaderPage colorMode={colorMode} toggleColorMode={toggleColorMode} />} />
            <Route path="/translations" element={<TranslationsPage />} />
            <Route path="/tafsirs" element={<TafsirsPage />} />
            <Route path="/electrical" element={<Electrical />} />
            <Route path="/ayah-options" element={<AyahOptionsPage />} />
          </Routes>
        </BrowserRouter>
      </Container>
    </Box>
  );
};

const App = () => {
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashFinish = () => { setShowSplash(false); };

  return (
    <ChakraProvider theme={customTheme}>
      {showSplash ? (
        <SplashScreen onFinish={handleSplashFinish} />
      ) : (
        <MainAppContent />
      )}
    </ChakraProvider>
  );
};

export default App;