import React from 'react';

interface OwlLauncherIconProps {
  className?: string;
  size?: number;
  variant?: 'fab' | 'avatar';
}

/**
 * Custom Owl AI icon crafted directly from the official OwlPrep owl logo
 * (flat-top, square-right, quarter-circle bottom-left silhouette, V-brow, and
 * nestled owl eyes), adapted into a crisp dual-tone emerald/ivory mark.
 */
export default function OwlLauncherIcon({
  className = '',
  size = 28,
  variant = 'fab',
}: OwlLauncherIconProps) {
  const bodyFill = variant === 'fab' ? '#FFFFFF' : '#ECFDF5';
  const browFill = variant === 'fab' ? '#6EE7B7' : '#34D399';
  const cutoutStroke = variant === 'fab' ? '#083D39' : '#092622';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Signature OwlPrep Logo Silhouette: flat top, sharp right edge, sweeping bottom-left curve */}
      <path
        d="M7 4.5H25V26.5C25 27.05 24.55 27.5 24 27.5H17.5C11.7 27.5 7 22.8 7 17V4.5Z"
        fill={bodyFill}
      />

      {/* Left Owl Eye */}
      <circle
        cx="11.6"
        cy="10.8"
        r="3.4"
        fill={bodyFill}
        stroke={cutoutStroke}
        strokeWidth="1.65"
      />
      <circle cx="12.5" cy="10.3" r="1.45" fill={cutoutStroke} />

      {/* Right Owl Eye */}
      <circle
        cx="20.4"
        cy="10.8"
        r="3.4"
        fill={bodyFill}
        stroke={cutoutStroke}
        strokeWidth="1.65"
      />
      <circle cx="19.5" cy="10.3" r="1.45" fill={cutoutStroke} />

      {/* Signature V-Brow Crest overlaying the upper eye arcs just like the brand logo */}
      <path
        d="M7 4.5H25L16 12.6L7 4.5Z"
        fill={browFill}
      />
      <path
        d="M7.2 4.7L16 12.6L24.8 4.7"
        stroke={cutoutStroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
