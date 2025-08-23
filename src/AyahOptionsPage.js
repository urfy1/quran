// src/AyahOptionsPage.js

import React from 'react';
import { Box, Heading, Button, VStack } from '@chakra-ui/react';
import { useNavigate } from 'react-router-dom';

const AyahOptionsPage = () => {
    const navigate = useNavigate();

    // You would pass the Ayah data here, e.g., via a prop or context
    const ayahText = "Example Ayah Text...";

    const handleCopy = () => {
        navigator.clipboard.writeText(ayahText);
        alert("Ayah copied to clipboard!");
    };

    const handleShare = () => {
        // Implement share functionality
        alert("Share functionality triggered!");
    };

    const handleTafsir = () => {
        // Navigate to the tafsir page for this Ayah
        navigate('/tafsirs');
    };

    return (
        <Box p={4}>
            <Heading mb={4}>Options for Ayah</Heading>
            <VStack spacing={4}>
                <Button colorScheme="blue" onClick={handleCopy}>Copy Ayah</Button>
                <Button colorScheme="teal" onClick={handleShare}>Share Ayah</Button>
                <Button colorScheme="green" onClick={handleTafsir}>View Tafsir</Button>
            </VStack>
        </Box>
    );
};

export default AyahOptionsPage;