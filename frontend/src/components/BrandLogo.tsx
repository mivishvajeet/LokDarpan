import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

/** Minimal Swiss-editorial SVG emblem for लोकदर्पण (LokDarpan — Mirror of the People). */
export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 32, className = '' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 64 64"
    width={size}
    height={size}
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    <rect width="64" height="64" rx="8" fill="#171916" />
    <rect
      x="4.5"
      y="4.5"
      width="55"
      height="55"
      rx="5"
      fill="none"
      stroke="#FAF9F6"
      strokeOpacity="0.18"
      strokeWidth="1"
    />
    <path
      d="M13 35 A19 19 0 0 1 51 35"
      fill="none"
      stroke="#FAF9F6"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <path
      d="M20.5 35 A11.5 11.5 0 0 1 43.5 35"
      fill="none"
      stroke="#FAF9F6"
      strokeOpacity="0.82"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <circle cx="24" cy="22.5" r="1.45" fill="#FAF9F6" fillOpacity="0.9" />
    <circle cx="40" cy="22.5" r="1.45" fill="#FAF9F6" fillOpacity="0.9" />
    <circle cx="32" cy="14" r="3" fill="#A94332" />
    <line
      x1="10"
      y1="36.5"
      x2="54"
      y2="36.5"
      stroke="#FAF9F6"
      strokeOpacity="0.45"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path
      d="M17 39 A15 12 0 0 0 47 39"
      fill="none"
      stroke="#FAF9F6"
      strokeOpacity="0.34"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M24 39 A8 6.5 0 0 0 40 39"
      fill="none"
      stroke="#A94332"
      strokeOpacity="0.7"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="32" cy="51.5" r="1.8" fill="#FAF9F6" fillOpacity="0.35" />
  </svg>
);
