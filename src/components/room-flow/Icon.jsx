export default function Icon({ name, size = 19 }) {
  const paths = {
    arrow: <path d="M5 12h14M14 7l5 5-5 5" />,
    compare: <><path d="M8 5 4 9l4 4M4 9h8M16 19l4-4-4-4m4 4h-8" /></>,
    download: <><path d="M12 3v12m0 0 4-4m-4 4-4-4" /><path d="M5 19h14" /></>,
    share: <><circle cx="18" cy="5" r="2" /><circle cx="6" cy="12" r="2" /><circle cx="18" cy="19" r="2" /><path d="m8 11 8-5M8 13l8 5" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    points: <><path d="M6 6h12v12H6z" /><circle cx="6" cy="6" r="2" /><circle cx="18" cy="6" r="2" /><circle cx="18" cy="18" r="2" /><circle cx="6" cy="18" r="2" /></>,
    check: <path d="m4 12 5 5L20 6" />,
    checkFilled: <path d="m9.2 17.8-5.7-5.5 2.1-2.1 3.5 3.4 9.3-9.1 2.1 2.1-11.3 11.2Z" fill="currentColor" stroke="none" />,
    verifiedBadge: <><path d="m12 1.5 2.2 1 2.3-.2 1.4 1.9 2.2.9.2 2.4L22 9.2l-.7 2.3.7 2.3-1.7 1.7-.2 2.4-2.2.9-1.4 1.9-2.3-.2-2.2 1-2.2-1-2.3.2-1.4-1.9-2.2-.9-.2-2.4L2 13.8l.7-2.3L2 9.2l1.7-1.7.2-2.4 2.2-.9 1.4-1.9 2.3.2z" fill="currentColor" stroke="none" /><path d="m7.5 11.7 3 3 6-6" stroke="white" strokeWidth="2.4" /></>,
    products: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    wall: <><rect x="3" y="4" width="18" height="16" rx="1" /><path d="M3 10h18M9 4v6m6 0v10M3 15h12" /></>,
    ceiling: <><path d="M3 7h18M6 7l2.5 4h7L18 7" /><path d="M12 11v9M9 20h6" /></>,
    grid: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M12 4v16M4 12h16" /></>,
    adjust: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m16 16 5 5" /></>,
    zoomIn: <><circle cx="10.5" cy="10.5" r="7" /><path d="m16 16 5 5M7.5 10.5h6m-3-3v6" /></>,
    zoomOut: <><circle cx="10.5" cy="10.5" r="7" /><path d="m16 16 5 5M7.5 10.5h6" /></>,
    upload: <><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" /><path d="M5 14v5h14v-5" /></>,
    reset: <><path d="M4.5 8A8 8 0 1 1 4 13" /><path d="M4 4v4h4" /></>,
    grout: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    layout: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M9 10h12" /></>,
    applied: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M17.5 14v7M14 17.5h7" /></>,
    edit: <><path d="m4 20 4.2-1 10.6-10.6a2.1 2.1 0 0 0-3-3L5.2 16 4 20Z" /><path d="m14.5 6.7 3 3" /></>,
    trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13" /><path d="M10 11v5M14 11v5" /></>,
    grip: <><circle cx="8" cy="6" r="1" fill="currentColor" stroke="none" /><circle cx="16" cy="6" r="1" fill="currentColor" stroke="none" /><circle cx="8" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="16" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="8" cy="18" r="1" fill="currentColor" stroke="none" /><circle cx="16" cy="18" r="1" fill="currentColor" stroke="none" /></>,
    pointer: <>
      <rect x="2.7" y="1.2" width="5.1" height="2.15" rx="1.05" fill="currentColor" stroke="none" />
      <rect x="9.45" y="1.2" width="5.1" height="2.15" rx="1.05" fill="currentColor" stroke="none" />
      <rect x="16.2" y="1.2" width="5.1" height="2.15" rx="1.05" fill="currentColor" stroke="none" />
      <rect x="10.15" y="4.85" width="3.7" height="8.1" rx="1.85" fill="currentColor" stroke="none" />
      <path fill="currentColor" stroke="none" d="M7.5 13.1c0-.7 1.1-1.3 2.6-1.3h6.1c2.3 0 4.2 1.4 4 3.4-.3 2.6-1.7 4.6-3.6 5.7-1.6.9-3.4 1.3-5.1 1.1-2.5-.2-4.6-1.7-5.5-3.9-.5-1.2-.7-2.5-.3-3.6.3-.8.9-1.4 1.8-1.4z" />
      <path fill="currentColor" stroke="none" d="M9.2 12.7c-.4.5-1.8 1.2-3.4 1.5-1.8.35-3.3 1.25-3.4 2.5-.15 1.35.9 2.4 2.6 2.2 1.7-.15 3.2-.95 4-2.15.55-.8.7-1.9.35-2.9-.25-.7-.55-1.15-1.15-1.15z" />
    </>,
  }

  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
