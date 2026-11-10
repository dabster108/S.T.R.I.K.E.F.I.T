import { useEffect, useState } from "react";

/**
 * True once `ref` is near the viewport (keeps offscreen WebGL canvases unmounted).
 * Stays true after first hit so models don't remount/flicker while scrolling.
 */
export function useNearViewport(ref, { rootMargin = "280px 0px", once = true } = {}) {
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref?.current;
    if (!el || near) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNear(true);
        if (once) io.disconnect();
      },
      { rootMargin, threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin, once, near]);

  return near;
}
