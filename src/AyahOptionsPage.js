import React from 'react';
import { Box, Heading, Button, VStack, useToast } from '@chakra-ui/react';
import { useNavigate, useLocation } from 'react-router-dom';

const AyahOptionsPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const ayahText = location.state?.ayahText || '';

  const handleCopy = async () => {
    if (!ayahText) {
      toast({
        title: 'Nothing to copy',
        description: 'No ayah text was provided.',
        status: 'info',
        duration: 2500,
        isClosable: true,
      });
      return;
    }

    try {
      await navigator.clipboard.writeText(ayahText);
      toast({
        title: 'Copied',
        description: 'Ayah copied to clipboard.',
        status: 'success',
        duration: 2500,
        isClosable: true,
      });
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Could not access clipboard.',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleShare = async () => {
    if (navigator.share && ayahText) {
      try {
        await navigator.share({ text: ayahText });
        return;
      } catch {
        // User cancelled or share failed
      }
    }
    toast({
      title: 'Share',
      description: 'Sharing is not supported on this device.',
      status: 'info',
      duration: 2500,
      isClosable: true,
    });
  };

  const handleTafsir = () => {
    navigate('/tafsirs', { state: location.state });
  };

  const handleBack = () => {
    navigate(-1);
  };

  return (
    <Box
      p={4}
      maxW="md"
      mx="auto"
      mt={8}
      borderWidth="1px"
      borderRadius="lg"
      overflow="hidden"
      boxShadow="md"
    >
      <Heading mb={4} size="lg">
        Options for Ayah
      </Heading>
      <VStack spacing={4}>
        <Button colorScheme="blue" width="full" onClick={handleCopy}>
          Copy Ayah
        </Button>
        <Button colorScheme="teal" width="full" onClick={handleShare}>
          Share Ayah
        </Button>
        <Button colorScheme="green" width="full" onClick={handleTafsir}>
          View Tafsir
        </Button>
        <Button colorScheme="gray" width="full" onClick={handleBack}>
          Go Back
        </Button>
      </VStack>
    </Box>
  );
};

export default AyahOptionsPage;