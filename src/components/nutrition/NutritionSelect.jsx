import { forwardRef } from "react";
import { Select } from "@chakra-ui/react";

// Keep the marker on the field itself, including when a modal uses a portal.
export default forwardRef(function NutritionSelect({ className = "", onMouseDown, onKeyDown, ...props }, ref) {
  function makeRoom(field) {
    if (window.innerHeight - field.getBoundingClientRect().bottom < 160) {
      field.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }
  }
  return <Select ref={ref} {...props} className={`nutrition-select ${className}`}
    onMouseDown={event => {
      onMouseDown?.(event);
      if (!event.defaultPrevented && event.button === 0) makeRoom(event.currentTarget);
    }}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (!event.defaultPrevented && [" ", "Enter", "ArrowDown", "ArrowUp"].includes(event.key)) makeRoom(event.currentTarget);
    }}
  />;
});
