import { useRef } from "react";
import { Box, Button, HStack, useColorModeValue } from "@chakra-ui/react";

const previewTiming = { duration: 400, easing: "cubic-bezier(.22,.74,.24,1)" };

function canAnimatePreview(node) {
  return node?.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function SessionTabs({ labels, selected, onSelect, panelRef }) {
  const activeBg = useColorModeValue("gray.900", "#2b3448");
  const inactiveBg = useColorModeValue("gray.100", "#233055");
  const inactiveColor = useColorModeValue("gray.800", "gray.100");
  const activeHover = useColorModeValue("gray.800", "#374151");
  const inactiveHover = useColorModeValue("gray.200", "#32406b");
  const motions = useRef([]);

  const choose = (button, index) => {
    if (selected === index) return;
    const group = button.parentElement;
    const current = group.querySelector('[aria-pressed="true"]');
    const panel = panelRef.current;
    motions.current.forEach(animation => animation.cancel());
    motions.current = [];
    if (current && canAnimatePreview(panel)) {
      const from = current.getBoundingClientRect();
      const to = button.getBoundingClientRect();
      // The same moving mask reveals the dark fill and contrasting label together.
      for (const layer of group.querySelectorAll("[data-session-fill]")) {
        const bounds = layer.getBoundingClientRect();
        const frames = [from, to].map(rect => ({
          clipPath: `inset(${rect.top - bounds.top}px ${bounds.right - rect.right}px ${bounds.bottom - rect.bottom}px ${rect.left - bounds.left}px round 999px)`,
        }));
        motions.current.push(layer.animate(frames, previewTiming));
      }
      const direction = Math.sign(index - selected) * (getComputedStyle(group).direction === "rtl" ? -1 : 1);
      const distance = Math.min(150, panel.offsetWidth * 0.28);
      motions.current.push(panel.animate([
        { transform: `translateX(${direction * distance}px)`, opacity: 0.2 },
        { transform: "none", opacity: 1 },
      ], previewTiming));
    }
    onSelect(index);
  };

  return (
    <HStack spacing={2} mb={4} wrap="wrap">
      {labels.map((label, index) => (
        <Button key={index} aria-pressed={selected === index} onClick={event => choose(event.currentTarget, index)}
          borderRadius="full" size="sm" px={4} minH="44px" h="auto" py={2} maxW="100%" whiteSpace="normal" overflowWrap="anywhere" fontWeight={600}
          bg={inactiveBg} color={inactiveColor} border="1px solid transparent"
          _hover={{ bg: inactiveHover, "& [data-session-fill]": { bg: activeHover } }}>
          {label}
          <Box as="span" aria-hidden="true" data-session-fill="" position="absolute" inset="-6px" zIndex={1}
            display="grid" placeItems="center" pointerEvents="none" px="calc(var(--chakra-space-4) + 6px)"
            bg={activeBg} color="white" clipPath={selected === index ? "inset(5px round 999px)" : "inset(50%)"}>
            {label}
          </Box>
        </Button>
      ))}
    </HStack>
  );
}
