import { forwardRef, useLayoutEffect, useRef } from "react";
import { SimpleGrid, useMergeRefs, usePrefersReducedMotion } from "@chakra-ui/react";
import { AnimatePresence, motion, useIsPresent } from "framer-motion";

// popLayout needs a direct ref to measure the departing grid cell.
const QueueCard = forwardRef(function QueueCard({ children, reduced }, ref) {
  const card = useRef(null);
  const mergedRef = useMergeRefs(card, ref);
  const present = useIsPresent();
  useLayoutEffect(() => {
    const node = card.current;
    const moveFocus = () => {
      if (node.contains(document.activeElement)) node.parentElement.focus({ preventScroll: true });
    };
    if (!present) moveFocus();
    node.toggleAttribute("inert", !present);
    return moveFocus;
  }, [present]);

  return (
    <motion.div
      ref={mergedRef}
      layout={reduced ? false : "position"}
      style={{ display: "grid", minWidth: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
});

export default function CopilotQueue({ children, empty, resetKey }) {
  const reduced = usePrefersReducedMotion({ ssr: false });
  const cards = children.map(card => (
    <QueueCard key={card.key} reduced={reduced}>{card}</QueueCard>
  ));
  return (
    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2.5} position="relative" tabIndex={-1}>
      {reduced ? cards : (
        <AnimatePresence key={resetKey} mode="popLayout" initial={false}>
          {cards}
        </AnimatePresence>
      )}
      {!children.length && <div style={{ gridColumn: "1 / -1" }}>{empty}</div>}
    </SimpleGrid>
  );
}
