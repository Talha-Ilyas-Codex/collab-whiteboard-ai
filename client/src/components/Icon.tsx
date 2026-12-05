const PATHS: Record<string, string> = {
  select: "M5 3l14 7-6 2-2 6z",
  hand: "M8 12V6a1.5 1.5 0 013 0v5m0-6.5a1.5 1.5 0 013 0V11m0-4.5a1.5 1.5 0 013 0V13c0 4-2.5 7-6.5 7S6 17.5 5 14.5l-1.3-3a1.4 1.4 0 012.3-1.4L8 12",
  pen: "M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z M14.5 6.5l3 3",
  eraser: "M7 21h10M5.5 13.5l8-8a2.1 2.1 0 013 0l2 2a2.1 2.1 0 010 3l-8 8H5.5z",
  rect: "M4 6h16v12H4z",
  ellipse: "M12 5c4.4 0 8 3.1 8 7s-3.6 7-8 7-8-3.1-8-7 3.6-7 8-7z",
  arrow: "M5 19L19 5M9 5h10v10",
  text: "M5 6V4h14v2M12 4v16M9 20h6",
  sticky: "M5 4h14v10l-5 6H5z M14 20v-6h5",
  undo: "M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3",
  redo: "M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  fit: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  share: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6",
  copy: "M9 9h11v11H9zM5 15V4h11",
  front: "M8 8h12v12H8z M4 4h8v4",
  back: "M4 4h12v12H4z M12 20h8v-4",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  panel: "M4 5h16v14H4zM15 5v14",
  leave: "M10 5H5v14h5M14 8l4 4-4 4M18 12H9",
  check: "M5 12l5 5 9-10",
};

export function Icon({ name, size = 20 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] ?? ""} />
    </svg>
  );
}
