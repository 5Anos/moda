import React from 'react';

interface OliveSprigProps {
  className?: string;
}

/**
 * Delicate botanical olive sprig emblem echoing the Atelier Reverie brand identity.
 */
export const OliveSprigMark: React.FC<OliveSprigProps> = ({ className = 'w-10 h-6 text-[#6B7349]' }) => (
  <svg
    viewBox="0 0 64 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M6 31C18 24 34 15 56 6"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
    <path
      d="M22 22C21 15 26 11 32 13C30 18 26 21 22 22Z"
      stroke="currentColor"
      strokeWidth="1.15"
      strokeLinejoin="round"
    />
    <path
      d="M28 19C33 22 39 21 43 16C37 15 32 16 28 19Z"
      stroke="currentColor"
      strokeWidth="1.15"
      strokeLinejoin="round"
    />
    <path
      d="M36 14C36 8 41 5 46 7C44 11 40 13 36 14Z"
      stroke="currentColor"
      strokeWidth="1.15"
      strokeLinejoin="round"
    />
    <path
      d="M44 11C49 13 54 12 58 8C53 7 48 8 44 11Z"
      stroke="currentColor"
      strokeWidth="1.15"
      strokeLinejoin="round"
    />
    <path
      d="M15 26C19 29 24 29 28 25C23 23 19 24 15 26Z"
      stroke="currentColor"
      strokeWidth="1.15"
      strokeLinejoin="round"
    />
  </svg>
);

export const MonogramRMark: React.FC<{ className?: string }> = ({
  className = 'w-8 h-6 text-[#C9C1AD]',
}) => (
  <svg
    viewBox="0 0 48 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 26C15 17 18 9 20 5C25 4 33 5 32 11C31 15 24 17 17 17C22 18 26 22 31 26C33 27 36 26 38 24"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14 9C17 7 21 5 25 5"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
    />
  </svg>
);
