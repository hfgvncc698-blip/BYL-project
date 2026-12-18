import React from "react";
import { usePresence } from "framer-motion";
import {
  Box, Button, Flex, Menu, MenuButton, MenuList, MenuItemOption, MenuOptionGroup, ModalContent,
  Portal, Text, Tooltip, usePrefersReducedMotion,
} from "@chakra-ui/react";
import { ChevronDownIcon } from "@chakra-ui/icons";
import { useBuilderTabMotion } from "./useBuilderSessionMotion";

export function GoalMenu({ value, options, onChange, disabled, bg, border }) {
  const reduced = usePrefersReducedMotion();
  const transition = duration => ({ duration: reduced ? 0 : duration, ease: [.32, .12, .24, 1] });
  return (
    <Menu id="builder-program-goal" matchWidth placement="bottom-start" isLazy>
      {({ isOpen }) => (
        <>
          <MenuButton as={Button} variant="outline" bg={bg} borderColor={border}
            isDisabled={disabled} w="full" h="44px" borderRadius="full" textAlign="start"
            fontWeight="normal" rightIcon={<ChevronDownIcon boxSize={5} />}>
            <Text as="span" display="block" isTruncated>
              {options.find(option => option.value === value)?.label ?? options[0].label}
            </Text>
          </MenuButton>
          <Portal>
            <MenuList bg={bg} borderColor={border} borderRadius="xl" minW={0}
              maxH="min(45dvh, 360px)" overflowY="auto" overscrollBehavior="contain"
              pointerEvents={isOpen ? "auto" : "none"}
              motionProps={{ variants: {
                enter: { visibility: "visible", clipPath: "inset(0 0 0% 0 round 12px)", opacity: 1, transition: transition(.42) },
                exit: { clipPath: "inset(0 0 100% 0 round 12px)", opacity: 0,
                  transition: transition(.32), transitionEnd: { visibility: "hidden" } },
              } }}>
              <MenuOptionGroup type="radio" value={value} onChange={onChange}>
                {options.map(option => (
                  <MenuItemOption key={option.value} value={option.value} minH="44px" isDisabled={disabled}>
                    {option.label}
                  </MenuItemOption>
                ))}
              </MenuOptionGroup>
            </MenuList>
          </Portal>
        </>
      )}
    </Menu>
  );
}

export function SlidingChoices({ options, value, onChange, disabled, children, ...props }) {
  const { strip, prepare } = useBuilderTabMotion(options.findIndex(option => option.key === value));
  return (
    <Flex ref={strip} isolation="isolate" align="center" {...props}>
      {options.map(({ key, label, detail }, index) => {
        const selected = key === value;
        const button = (
          <Button key={key} size="sm" minH="44px" minW="44px" px={3} borderRadius="full"
            variant={detail ? "outline" : "ghost"} colorScheme="gray" isDisabled={disabled}
            aria-pressed={selected} onClick={() => {
              if (selected) return;
              prepare(index);
              onChange(key);
            }}>
            {selected && (
              <Box as="span" data-session-pill="" aria-hidden="true" pointerEvents="none"
                position="absolute" inset={0} transformOrigin="left center" zIndex={1}
                borderRadius="full" border="1px solid" borderColor="blue.400" bg="actionTint" />
            )}
            <Box as="span" position="relative" zIndex={2}>{label}</Box>
          </Button>
        );
        return detail ? <Tooltip key={key} label={detail}>{button}</Tooltip> : button;
      })}
      {children}
    </Flex>
  );
}

// Keep the portal mounted for the return trip, regardless of which close
// control Chakra used. The opening animation already recorded the trigger.
export function BuilderModalContent(props) {
  const ref = React.useRef(null);
  const [present, finish] = usePresence();
  React.useLayoutEffect(() => {
    if (present) return;
    const dialog = ref.current;
    const origin = dialog?.style.getPropertyValue("--byl-origin");
    if (!origin || !dialog.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    const { transform, opacity } = getComputedStyle(dialog);
    const exit = dialog.animate([
      { transform, opacity },
      { transform: origin, opacity: 0 },
    ], { duration: 480, easing: "cubic-bezier(.42,0,.32,1)", fill: "forwards" });
    exit.onfinish = finish;
    return () => {
      exit.onfinish = null;
      exit.cancel();
    };
  }, [present, finish]);
  return <ModalContent {...props} ref={ref} pointerEvents={present ? undefined : "none"} />;
}
