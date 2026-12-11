import { useId } from 'react';

export const INSTAGRAM_URL = 'https://www.instagram.com/_bharatconnect/';
export const INSTAGRAM_HANDLE = '@_bharatconnect';

export function InstagramIcon({ className }) {
  const gradId = useId();

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1="3" y1="21" x2="21" y2="3">
          <stop offset="0%" stopColor="#FCAF45" />
          <stop offset="28%" stopColor="#F77737" />
          <stop offset="56%" stopColor="#E1306C" />
          <stop offset="82%" stopColor="#C13584" />
          <stop offset="100%" stopColor="#5851DB" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="18" height="18" rx="5" stroke={`url(#${gradId})`} />
      <circle cx="12" cy="12" r="4" stroke={`url(#${gradId})`} />
      <circle cx="17.5" cy="6.5" r="0.85" fill={`url(#${gradId})`} stroke="none" />
    </svg>
  );
}
