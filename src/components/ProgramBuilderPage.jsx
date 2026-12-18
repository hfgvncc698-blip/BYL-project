// src/pages/ProgramBuilderPage.jsx
import React, { useCallback, useLayoutEffect, useState } from "react";
import { Box, Flex, useColorModeValue } from "@chakra-ui/react";
import ExerciseBank from "./ExerciseBank";
import ProgramBuilder from "./ProgramBuilder";
import { captureBankCard } from "./builderCardMotion";

const MemoExerciseBank = React.memo(ExerciseBank);

const SIDEBAR_W = 360;   // largeur fixe de la banque
const SIDEBAR_MIN = 320;

function useHeaderHeight() {
  const [height, setHeight] = useState(56);

  useLayoutEffect(() => {
    const measure = () => {
      const header = document.querySelector("header, nav");
      setHeight(header ? Math.max(48, Math.round(header.getBoundingClientRect().height)) : 56);
    };

    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
    };
  }, []);

  return height;
}

export default function ProgramBuilderPage() {
  const divider = useColorModeValue("gray.200", "gray.600");
  const headerH = useHeaderHeight();

  // passerelle banque -> builder
  const bankSource = React.useRef(null);
  const [selectedExercises, setSelectedExercises] = useState([]);
  const [replaceIndex, setReplaceIndex] = useState(null);

  const addExercise = useCallback(ex => setSelectedExercises(prev => [...prev, ex]), []);
  const replaceExercise = useCallback(ex => setSelectedExercises([ex]), []);
  const cancelReplace = useCallback(() => setReplaceIndex(null), []);

  return (
    <Flex
      data-tour-page="program-builder"
      w="100%"
      h={`calc(100dvh - ${headerH}px)`}
      overflow="hidden"
    >
      {/* Banque d'exercices, largeur fixe */}
      <Box
        as="aside"
        onClickCapture={event => {
          // React capture also reaches the bank drawer rendered in a portal.
          bankSource.current = captureBankCard(event.target.closest?.("[data-bank-pick]"));
        }}
        flex="0 0 auto"
        w={{ base: 0, lg: `${SIDEBAR_W}px` }}
        minW={{ base: 0, lg: `${SIDEBAR_MIN}px` }}
        h="100%"
        overflow="hidden"
        borderRight={{ base: 'none', lg: '1px solid' }}
        borderColor={divider}
      >
        <Box h="100%" minH={0} overflow="hidden">
          <MemoExerciseBank
            onAdd={addExercise}
            onReplace={replaceExercise}
            replaceMode={replaceIndex !== null}
            onCancelReplace={cancelReplace}
          />
        </Box>
      </Box>

      {/* Builder prend tout l’espace restant */}
      <Box
        data-builder-scroll-container="true"
        flex="1 1 0"
        minW={0}
        minH={0}
        h="100%"
        overflowY="auto"
        overflowX="hidden"
      >
        <ProgramBuilder
          bankSource={bankSource}
          selectedExercises={selectedExercises}
          setSelectedExercises={setSelectedExercises}
          replaceIndex={replaceIndex}
          setReplaceIndex={setReplaceIndex}
        />
      </Box>
    </Flex>
  );
}
