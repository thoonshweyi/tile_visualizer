export default function Icon({ name, size = 19 }) {
  const paths = {
    arrow: <path d="M5 12h14M14 7l5 5-5 5" />,
    compare: <><path d="M8 5 4 9l4 4M4 9h8M16 19l4-4-4-4m4 4h-8" /></>,
    download: <><path d="M12 3v12m0 0 4-4m-4 4-4-4" /><path d="M5 19h14" /></>,
    share: <><circle cx="18" cy="5" r="2" /><circle cx="6" cy="12" r="2" /><circle cx="18" cy="19" r="2" /><path d="m8 11 8-5M8 13l8 5" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    surfaceRoom: <><path d="m12 2.5 8 4.5v10l-8 4.5L4 17V7l8-4.5Z" /><path d="m4 7 8 4.5L20 7M12 11.5v10" /></>,
    areaAdd: <path d="M1.11572 7.82083V6.74399H2.19256V7.82083H1.11572ZM7.83122 14.8272C7.58667 14.8272 7.35389 14.7814 7.13289 14.69C6.912 14.5985 6.714 14.4656 6.53889 14.2912L3.38739 11.135L3.85189 10.6592C3.98322 10.5285 4.13867 10.4418 4.31822 10.399C4.49767 10.3563 4.67928 10.3585 4.86306 10.4055L6.11556 10.726V5.33366C6.11556 5.19199 6.1635 5.07327 6.25939 4.97749C6.35528 4.8816 6.47411 4.83366 6.61589 4.83366C6.75756 4.83366 6.87628 4.8816 6.97206 4.97749C7.06772 5.07327 7.11556 5.19199 7.11556 5.33366V9.93616H8.03872V7.67982C8.03872 7.53816 8.08667 7.41938 8.18256 7.32349C8.27845 7.22771 8.39722 7.17983 8.53889 7.17983C8.68067 7.17983 8.79939 7.22771 8.89506 7.32349C8.99083 7.41938 9.03872 7.53816 9.03872 7.67982V9.93616H9.96172V8.47466C9.96172 8.33299 10.0097 8.21427 10.1056 8.11849C10.2014 8.0226 10.3202 7.97466 10.4619 7.97466C10.6037 7.97466 10.7224 8.0226 10.8182 8.11849C10.9139 8.21427 10.9617 8.33299 10.9617 8.47466V9.93616H11.8849C11.8849 9.79449 11.9328 9.67577 12.0287 9.57999C12.1245 9.4841 12.2433 9.43616 12.3851 9.43616C12.5267 9.43616 12.6454 9.4841 12.7412 9.57999C12.8369 9.67577 12.8847 9.79449 12.8847 9.93616V12.3272C12.8847 13.0178 12.6407 13.6072 12.1527 14.0952C11.6647 14.5832 11.0754 14.8272 10.3849 14.8272H7.83122ZM1.11572 5.28233V4.20549H2.19256V5.28233H1.11572ZM3.65406 7.82083V6.74399H4.73106V7.82083H3.65406ZM11.2694 7.82083V6.74399H12.3464V7.82083H11.2694ZM13.8079 7.82083V6.74399H14.8847V7.82083H13.8079ZM1.11572 2.74399V1.66699H2.19256V2.74399H1.11572ZM3.65406 2.74399V1.66699H4.73106V2.74399H3.65406ZM6.19256 2.74399V1.66699H7.26939V2.74399H6.19256ZM8.73106 2.74399V1.66699H9.80789V2.74399H8.73106ZM11.2694 2.74399V1.66699H12.3464V2.74399H11.2694ZM13.8079 5.28233V4.20549H14.8847V5.28233H13.8079ZM13.8079 2.74399V1.66699H14.8847V2.74399H13.8079Z" fill="currentColor" stroke="none" />,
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

  return <svg width={size} height={size} viewBox={name === 'areaAdd' ? '0 0 16 16' : '0 0 24 24'} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
