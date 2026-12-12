import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-8 h-8 rounded-lg shrink-0' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      role="img"
      aria-label="Apex Private Ledger"
      className={`print-exact-color ${className}`}
    >
      <rect width="512" height="512" rx="112" fill="#0F172A" />
      <rect x="40" y="40" width="432" height="432" rx="84" stroke="#1E293B" strokeWidth="6" />
      <path d="M256 108L382 376H326L256 222L186 376H130L256 108Z" fill="#FFFFFF" />
      <path d="M204 316H308L286 364H226L204 316Z" fill="#0284C7" />
      <rect x="148" y="404" width="216" height="12" rx="6" fill="#0284C7" fillOpacity="0.9" />
    </svg>
  );
};
