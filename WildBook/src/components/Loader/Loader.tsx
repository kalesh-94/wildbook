import { useEffect, useState } from 'react';
import './Loader.css';
import Brand from '../Brand/Brand';

export default function Loader({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setFadeOut(true);
          setTimeout(onComplete, 800);
          return 100;
        }
        return prev + 2;
      });
    }, 30);

    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <div className={`loader ${fadeOut ? 'loader--fade-out' : ''}`}>
      <div className="loader__content">
        <div className="loader__shutter">
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="loader__blade"
              style={{
                transform: `rotate(${i * 45}deg)`,
                animationDelay: `${i * 0.1}s`,
              }}
            />
          ))}
        </div>
        <div className="loader__text">
          <span className="loader__title">Welcome to <Brand /></span>
          <div className="loader__bar">
            <div className="loader__bar-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
