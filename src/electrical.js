import React from 'react';
import { Select, FormControl, FormLabel } from '@chakra-ui/react';
import people from './data';

const RECITER_STORAGE_KEY = 'RecitorSet';

const Electrical = ({ currentReciter = '', setCurrentReciter }) => {
  const handleChange = (event) => {
    const newReciterValue = event.target.value;
    try {
      localStorage.setItem(RECITER_STORAGE_KEY, JSON.stringify(newReciterValue));
    } catch (err) {
      console.error('Failed to persist reciter selection:', err);
    }
    setCurrentReciter?.(newReciterValue);
  };

  return (
    <FormControl>
      <FormLabel htmlFor="reciter-select">Select an Audio Reciter</FormLabel>
      <Select
        id="reciter-select"
        value={currentReciter}
        onChange={handleChange}
        placeholder="Select a Reciter"
        mb={4}
      >
        {people.map((person) => (
          <option key={person} value={person}>
            {person}
          </option>
        ))}
      </Select>
    </FormControl>
  );
};

export default Electrical;