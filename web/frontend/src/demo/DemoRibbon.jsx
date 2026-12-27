import { setDemo } from "./mode.js";

// The always-visible "Demo data" ribbon: bottom left, above everything but the browser. Says what is going on and offers the way out.
export default function DemoRibbon() {
  return (
    <div role="status" className="demo-ribbon">
      <p>
        Demo data<span>, scripted, no server needed</span>
      </p>
      <button type="button" onClick={() => setDemo(false)}>
        Exit demo
      </button>
    </div>
  );
}
