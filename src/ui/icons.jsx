const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

export const Check = () => <svg width="14" height="14" viewBox="0 0 14 14" {...line} stroke="#fff" strokeWidth="2.4"><path d="M2.5 7.5l3 3 6-7" /></svg>
export const Cross = () => <svg width="20" height="20" viewBox="0 0 20 20" {...line}><path d="M5 5l10 10M15 5L5 15" /></svg>
export const Back = () => <svg width="20" height="20" viewBox="0 0 20 20" {...line}><path d="M12 4l-6 6 6 6" /></svg>
export const Chevron = () => <svg width="16" height="16" viewBox="0 0 16 16" {...line}><path d="M3 6l5 5 5-5" /></svg>
export const Dots = () => <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4" cy="10" r="1.8" /><circle cx="10" cy="10" r="1.8" /><circle cx="16" cy="10" r="1.8" /></svg>
