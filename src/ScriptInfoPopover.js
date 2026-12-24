import React from 'react';
import {
  Checkbox,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverCloseButton,
  PopoverContent,
  PopoverHeader,
  PopoverTrigger,
  IconButton,
  Text,
} from '@chakra-ui/react';
import { InfoOutlineIcon } from '@chakra-ui/icons';
import { SCRIPT_INFO, resolveScriptKey } from './scriptInfo';

export function ScriptInfoPopover({
  script,
  isOpen,
  onOpen,
  onClose,
  dontShowAgain = false,
  onToggleDontShowAgain,
}) {
  const key = resolveScriptKey(script);
  const info = key ? SCRIPT_INFO[key] : null;
  if (!info) return null;

  return (
    <Popover isOpen={isOpen} onOpen={onOpen} onClose={onClose} placement="bottom-start" isLazy>
      <PopoverTrigger>
        <IconButton
          aria-label={`About ${info.title}`}
          icon={<InfoOutlineIcon />}
          size="xs"
          variant="ghost"
          onClick={onOpen}
        />
      </PopoverTrigger>
      <PopoverContent maxW="320px" p={2}>
        <PopoverArrow />
        <PopoverCloseButton />
        <PopoverHeader fontWeight="semibold" pr={6}>
          {info.title}
        </PopoverHeader>
        <PopoverBody fontSize="sm">
          <Text mb={2}>{info.summary}</Text>
          <Text fontSize="xs" color="gray.400" mb={3}>
            {info.note}
          </Text>
          <Checkbox
            size="sm"
            isChecked={dontShowAgain}
            onChange={(e) => onToggleDontShowAgain?.(key, e.target.checked)}
          >
            Don&apos;t show again for {info.title}
          </Checkbox>
        </PopoverBody>
      </PopoverContent>
    </Popover>
  );
}