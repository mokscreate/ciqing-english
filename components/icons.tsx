const P = {
  today: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  progress: <path d="M5 20V11M12 20V4M19 20v-6" />,
  words: <><path d="M5 4h13a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5z" /><path d="M9 4v16M12 9h4" /></>,
  studio: <path d="M4 5h16v11H9l-5 4z" />,
  review: <><rect x="3" y="8" width="14" height="12" rx="2" /><path d="M7 8V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" /></>,
  me: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  sync: <><path d="M20 11a8 8 0 0 0-14.6-4M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.6 4M20 20v-4h-4" /></>,
  mic: <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  speaker: <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
};
export type IconName = keyof typeof P;

export function Icon({ name, size = 22, sw = 2 }: { name: IconName; size?: number; sw?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[name]}
    </svg>
  );
}
