import { useReveal } from "../hooks/motion.js";
import { revealStyle } from "./tokens.js";

// Fades an element in and lifts it 12 px, once, when it first scrolls into view. Elements already scrolled past (an anchor jump)
// count as seen, so nothing is ever left invisible. Reduced motion and Calm mode show the end state at once (styles.css).
//   delay  extra ms before it starts      index  position in a staggered group (60 ms per step, capped)
//   from   optional directional preset: "left" | "right" | "top" | "bottom" | "scale"
const FROM_CLASS = {
  left: "from-left",
  right: "from-right",
  top: "from-top",
  bottom: "from-bottom",
  scale: "from-scale",
};

export default function Reveal({ as: Tag = "div", className = "", delay = 0, index = 0, from, style, children, ...rest }) {
  const ref = useReveal();
  const fromClass = FROM_CLASS[from] ? ` ${FROM_CLASS[from]}` : "";
  return (
    <Tag ref={ref} className={`m-reveal${fromClass} ${className}`} style={{ ...revealStyle({ delay, index }), ...style }} {...rest}>
      {children}
    </Tag>
  );
}
