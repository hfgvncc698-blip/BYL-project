import { Box, Button, HStack, useColorModeValue } from "@chakra-ui/react";
import { useAppTheme } from "../styles/appTheme";
import { useBuilderTabMotion } from "./useBuilderSessionMotion";

export default function SessionTabs({ labels, selected, onSelect, panelRef }) {
  const { surfaceSoft } = useAppTheme();
  const hoverRow = useColorModeValue("rgba(15,23,42,0.05)", "rgba(255,255,255,0.07)");
  const motion = useBuilderTabMotion(selected, panelRef);

  return (
    <HStack ref={motion.strip} spacing={2} mb={4} wrap="wrap" isolation="isolate">
      {labels.map((label, index) => (
        <Button
          key={index}
          aria-pressed={selected === index}
          onClick={() => {
            if (selected === index) return;
            motion.prepare(index);
            onSelect(index);
          }}
          variant="ghost"
          colorScheme="gray"
          bg="transparent"
          borderRadius="full"
          size="sm"
          px={4}
          minH="44px"
          h="auto"
          py={2}
          maxW="100%"
          whiteSpace="normal"
          overflowWrap="anywhere"
          _hover={{ bg: hoverRow }}
        >
          {selected === index && (
            <Box as="span" data-session-pill="" aria-hidden="true" pointerEvents="none"
              position="absolute" inset={0} transformOrigin="left center" zIndex={1}
              borderRadius="full" border="1px solid" borderColor="controlBorder" bg={surfaceSoft} />
          )}
          <Box as="span" position="relative" zIndex={2}>{label}</Box>
        </Button>
      ))}
    </HStack>
  );
}
