import React from "react";
import { Box, Flex, IconButton, Text } from "@chakra-ui/react";
import { ChevronDownIcon } from "@chakra-ui/icons";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "framer-motion";

export default function UpcomingExercises({ isMobile, exercises, translateExercise, shortInfos, getExerciseDisplayName, textMute, border }) {
  const { t } = useTranslation("common");
  const track = React.useRef(null);
  const [index, setIndex] = React.useState(0);
  const reduceMotion = useReducedMotion();
  const title = t("sessionPlayer.remainingExercises", "Exercices à venir");
  const multiple = exercises.length > 1;

  const [expanded, setExpanded] = React.useState(false);
  const listId = React.useId();
  const touchStart = React.useRef(null);
  const compact = multiple && !expanded;
  const nameOnly = isMobile && !expanded;
  const upNext = t("sessionPlayer.upNext", "À suivre");

  const move = (step) => {
    const node = track.current;
    const target = node.children[index + step];
    if (target) node.scrollTo({
      top: target.offsetTop,
      behavior: reduceMotion ? "instant" : "smooth",
    });
  };

  const handleKeyDown = (event) => {
    // Keep the player's workout shortcuts out of the preview.
    if (event.code === "Space" || event.key.startsWith("Arrow")) event.stopPropagation();
    if (!compact || !event.key.startsWith("Arrow")) return;
    event.preventDefault();
    move(event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1);
  };

  const handleTouchEnd = (event) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!compact || !start || event.touches.length) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(36, Math.abs(end.clientY - start.clientY))) {
      const rtl = getComputedStyle(track.current).direction === "rtl";
      move((dx < 0) !== rtl ? 1 : -1);
    }
  };

  return (
    <Box
      role="group" aria-label={title} onKeyDown={handleKeyDown}
      w="full" minW={0} display="grid" alignItems="center"
      gridTemplateColumns={isMobile ? "minmax(0, 1fr) auto 44px" : "minmax(0, 1fr)"}
      ps={{ base: 3, md: 4 }} pe={{ base: 1, md: 4 }}
      pt={{ base: 1, md: 3 }} pb={multiple || isMobile ? 1 : 3}
      border="1px dashed" borderColor={border} borderRadius="xl" textAlign="start"
    >
      <Flex gridColumn={nameOnly ? 2 : isMobile ? "1 / 3" : 1} gridRow="1" align="center" justify="space-between" gap={2} mb={nameOnly ? 0 : 1}>
        {!nameOnly && (
          <Text fontWeight="600" fontSize={{ base: "sm", md: "md" }}>
            {!expanded && index === 0 ? upNext : title}
          </Text>
        )}
        {multiple && (
          <Text fontSize={nameOnly ? "xs" : "sm"} color={textMute} flexShrink={0}
            aria-live="polite" aria-atomic="true" ms="auto">
            {compact ? `${index + 1} / ${exercises.length}` : exercises.length}
          </Text>
        )}
      </Flex>
      <Box
        id={listId} ref={track} position="relative"
        gridColumn={nameOnly ? 1 : "1 / -1"} gridRow={nameOnly ? 1 : 2}
        me={isMobile ? 2 : 0}
        h={compact ? (isMobile ? "2.75rem" : "6.25rem") : "auto"}
        overflowY={compact ? "auto" : "visible"}
        tabIndex={compact ? 0 : undefined}
        sx={{ scrollSnapType: "y mandatory", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}
        onTouchStart={(event) => {
          touchStart.current = event.touches.length === 1 ? event.touches[0] : null;
        }}
        onTouchEnd={handleTouchEnd}
        onScroll={({ currentTarget }) => {
          if (!compact) return;
          const middle = currentTarget.scrollTop + currentTarget.clientHeight / 2;
          const visible = Array.from(currentTarget.children).findIndex(
            (child) => child.offsetTop + child.offsetHeight > middle
          );
          if (visible >= 0) setIndex(visible);
        }}
      >
        {exercises.map((exercise, position) => {
          const item = translateExercise(exercise);
          return (
            <Box
              key={position} minH={compact ? "100%" : undefined} overflowWrap="anywhere"
              display="flex" flexDirection="column" justifyContent="center"
              sx={{ scrollSnapAlign: "start", scrollSnapStop: "always" }}
              aria-hidden={compact && position !== index}
              borderTop={expanded && position ? "1px solid" : undefined} borderColor={border}
              py={expanded ? 2 : 0}
            >
              <Text mb={nameOnly ? 0 : 1} fontSize={{ base: "sm", md: "md" }}>
                {nameOnly && position === 0 && <Text as="span" fontWeight="600">{upNext} : </Text>}
                {getExerciseDisplayName(item)}
              </Text>
              {!nameOnly && shortInfos(item).map((line, i) => (
                <Text key={i} fontSize="sm" color={textMute}>{line}</Text>
              ))}
            </Box>
          );
        })}
      </Box>
      {(multiple || isMobile) && (
        <IconButton
          type="button" variant="ghost" boxSize="44px" borderRadius="full"
          gridColumn={isMobile ? 3 : 1} gridRow={isMobile ? 1 : 3}
          justifySelf="center" color={textMute}
          aria-label={title} aria-expanded={expanded} aria-controls={listId}
          icon={<ChevronDownIcon boxSize={5} transform={expanded ? "rotate(180deg)" : undefined} />}
          onClick={() => {
            track.current.scrollTop = 0;
            setIndex(0);
            setExpanded(!expanded);
          }}
        />
      )}
    </Box>
  );
}
