import React, { useEffect, useId, useRef, useState } from 'react';
import { Box, Button, Input, Text, VisuallyHidden, Popover, PopoverTrigger, PopoverContent, PopoverArrow, PopoverBody, Portal } from '@chakra-ui/react';
import { tempoPhases, serializeTempoPhases, normalizeTempoPhase } from '../utils/builderTempo';
import { exerciseParameterLabel } from '../i18n/exerciseParameterCopy';
import { builderControlsCopy } from '../i18n/builderControlsCopy';

export default function TempoInput({ value, onChange, disabled, language, bg, borderColor }) {
 const copy = builderControlsCopy(language);
 const id = useId();
 const [parts, setParts] = useState(() => tempoPhases(value) || ['0','0','0','0']);
 const lastSent = useRef(value);
 useEffect(() => {
   if (value !== lastSent.current) setParts(tempoPhases(value) || ['0','0','0','0']);
   lastSent.current = value;
 }, [value]);
 const update = (index, text) => {
   if (!/^(?:\d*(?:[.,]\d*)?|x)$/i.test(text)) return;
   const next = parts.map((part, i) => i === index ? text : part);
   setParts(next);
   // Persist a usable value even while a decimal is being typed.
   const encoded = serializeTempoPhases(next.map(normalizeTempoPhase));
   if (encoded !== null && encoded !== lastSent.current) { lastSent.current = encoded; onChange(encoded); }
 };
 return <Box minW={0} role="group" aria-label={exerciseParameterLabel("Tempo", language)}>
   <VisuallyHidden id={`${id}-help`}>{copy.seconds}</VisuallyHidden>
   {!tempoPhases(value) && <Text fontSize="xs" mb={2}>{copy.current} : {String(value)}. {copy.legacyHelp}</Text>}
   <Box display="grid" gridTemplateColumns="repeat(4, minmax(0, 1fr))" gap={1} dir="ltr">
     {copy.phases.map((label,index) => <Box key={index} minW={0}>
       <VisuallyHidden as="label" htmlFor={`${id}-${index}`}>{label}</VisuallyHidden>
       <Input id={`${id}-${index}`} value={parts[index]} inputMode="decimal" dir="ltr" h="44px" minW={0} px={1} textAlign="center" borderRadius="12px" title={label}
         aria-describedby={`${id}-help`} isReadOnly={disabled} bg={bg} borderColor={borderColor}
         onChange={event => update(index,event.target.value)}
         onBlur={() => setParts(current => current.map((part, i) => i === index ? normalizeTempoPhase(part) : part))} />
     </Box>)}
   </Box>
   <Popover placement="bottom-start" isLazy>
     <PopoverTrigger><Button variant="link" fontSize="xs" fontWeight="normal" minH="44px">{copy.tempoHelp}</Button></PopoverTrigger>
     <Portal><PopoverContent className="builder-popup" maxW="calc(100vw - 32px)" w="280px">
       <PopoverArrow />
       <PopoverBody>
         <Text fontSize="sm" mb={2}>{copy.seconds}</Text>
         {copy.phases.map((label, index) => <Text key={index} fontSize="sm">{index + 1}. {label}</Text>)}
       </PopoverBody>
     </PopoverContent></Portal>
   </Popover>
 </Box>;
}
