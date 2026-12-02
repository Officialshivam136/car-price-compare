// Inline line drawings, so there are no image files or downloads.

export function CarMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 21v-5l4-1 3-6h10l4 6 3 1v5z" />
      <circle cx="10" cy="22" r="3" fill="currentColor" />
      <circle cx="22" cy="22" r="3" fill="currentColor" />
    </svg>
  );
}

export function CarDrawing() {
  return (
    <svg viewBox="0 0 360 130" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 96V74c0-6 4-10 10-11l46-8 36-30c5-4 11-6 18-6h82c9 0 16 3 22 9l33 31 48 9c10 2 17 9 17 19v9h-28" />
      <path d="M62 96H22M254 96H122" />
      <path d="M99 55l27-22c3-2 6-3 9-3h37v25zM188 30h25c6 0 10 2 14 6l19 19h-58z" />
      <circle cx="92" cy="98" r="22" />
      <circle cx="92" cy="98" r="7" />
      <circle cx="284" cy="98" r="22" />
      <circle cx="284" cy="98" r="7" />
      <path d="M4 124h352" opacity="0.35" />
    </svg>
  );
}
