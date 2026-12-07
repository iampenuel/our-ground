// The existing 767px phone breakpoint also includes short, touch-first phones in landscape.
export const phoneQuery = '(max-width: 767px), (orientation: landscape) and (max-height: 500px) and (max-width: 932px) and (pointer: coarse)';
export const phoneLayout = () => window.matchMedia(phoneQuery);
