import { useEffect, useRef, useState } from "react";

// Expand in the app rather than the browser's top layer, so portaled menus
// remain usable and phones without the Fullscreen API behave the same way.
export function useMapFullscreen() {
  const [fullscreen, setFullscreen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!fullscreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setFullscreen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      buttonRef.current?.focus({ preventScroll: true });
    };
  }, [fullscreen]);

  return { fullscreen, buttonRef, toggle: () => setFullscreen((value) => !value) };
}