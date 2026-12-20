import React, { useEffect, useRef, useState } from 'react';

const SKIP_SPLASH_KEY = 'qalamquran_skip_splash';

const SplashScreen = ({ onFinish }) => {
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [closing, setClosing] = useState(false);
  const dontShowRef = useRef(false);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    dontShowRef.current = dontShowAgain;
  }, [dontShowAgain]);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const completeSplash = () => {
    try {
      if (dontShowRef.current) {
        window.localStorage.setItem(SKIP_SPLASH_KEY, 'true');
      }
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
    onFinishRef.current?.();
  };

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setClosing(true), 1900);
    const doneTimer = window.setTimeout(completeSplash, 2350);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  return (
    <div className={`qq-splash ${closing ? 'is-closing' : ''}`}>
      <style>{`
        .qq-splash {
          position: fixed;
          inset: 0;
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          background:
            radial-gradient(circle at 50% 18%, rgba(16, 185, 129, 0.18), transparent 55%),
            #060b12;
          color: #f1f5f9;
          font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          opacity: 1;
          transition: opacity 0.35s ease;
        }
        .qq-splash.is-closing {
          opacity: 0;
          pointer-events: none;
        }
        .qq-splash-card {
          width: 100%;
          max-width: 380px;
          padding: 32px 28px;
          border-radius: 20px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: rgba(15, 23, 42, 0.92);
          box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
          text-align: center;
        }
        .qq-splash-icon {
          width: 52px;
          height: 52px;
          margin: 0 auto 16px;
          border-radius: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(16, 185, 129, 0.14);
          border: 1px solid rgba(52, 211, 153, 0.3);
          color: #6ee7b7;
        }
        .qq-splash-kicker {
          margin: 0;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: #6ee7b7;
        }
        .qq-splash-title {
          margin: 6px 0 0;
          font-size: 28px;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: #ffffff;
        }
        .qq-splash-subtitle {
          margin: 10px 0 0;
          font-size: 14px;
          line-height: 1.5;
          color: #94a3b8;
        }
        .qq-splash-btn {
          margin-top: 24px;
          width: 100%;
          padding: 12px 16px;
          border: 0;
          border-radius: 12px;
          background: #10b981;
          color: #04130e;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.15s ease;
        }
        .qq-splash-btn:hover {
          background: #34d399;
        }
        .qq-splash-check {
          margin-top: 16px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          font-size: 12px;
          color: #94a3b8;
          cursor: pointer;
          user-select: none;
        }
        .qq-splash-check input {
          width: 15px;
          height: 15px;
          margin: 0;
          accent-color: #10b981;
          cursor: pointer;
        }
      `}</style>

      <div className="qq-splash-card">
        <div className="qq-splash-icon">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M12 19l7-7 2 2-7 7-3 1 1-3z" />
            <path d="M18 13l-5-5" />
            <path d="M4 20h6" />
          </svg>
        </div>

        <p className="qq-splash-kicker">Bismillah</p>
        <h1 className="qq-splash-title">QalamQuran</h1>
        <p className="qq-splash-subtitle">
          Focused recitation, tafsir, and picking up right where you left off.
        </p>

        <button type="button" className="qq-splash-btn" onClick={completeSplash}>
          Continue to Reader
        </button>

        <label className="qq-splash-check">
          <input
            type="checkbox"
            checked={dontShowAgain}
            onChange={(e) => setDontShowAgain(e.target.checked)}
          />
          <span>Don&apos;t show splash screen on startup</span>
        </label>
      </div>
    </div>
  );
};

export default SplashScreen;
