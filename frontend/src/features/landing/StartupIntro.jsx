import { useEffect, useState } from "react";
import "./StartupIntro.css";

export default function StartupIntro() {
  const [visible, setVisible] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    if (!visible) return undefined;
    const timer = window.setTimeout(() => setVisible(false), 1850);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="auron-intro" aria-hidden="true">
      <div className="auron-intro-grid" />
      <div className="auron-intro-glow" />
      <div className="auron-intro-center">
        <div className="auron-intro-ring">
          <img
            src="/auron-dragon-logo.png"
            alt=""
            className="auron-intro-logo"
          />
        </div>
        <div className="auron-intro-title">
          <b>AURON</b>
          <span>CFO COPILOT</span>
        </div>
        <p className="auron-intro-tag">
          KNOW YOUR NUMBERS · FORECAST YOUR FUTURE
        </p>
        <div className="auron-intro-bar">
          <span />
        </div>
      </div>
    </div>
  );
}
