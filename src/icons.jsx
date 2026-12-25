import React from 'react'
const P = {
  dashboard: 'M3 11l9-8 9 8M5 10v10h14V10', explore: 'M12 3a9 9 0 100 18 9 9 0 000-18zM15.5 8.5l-2 5-5 2 2-5z',
  learning: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14', progress: 'M4 20V11M10 20V4M16 20v-7M22 20H2',
  achievements: 'M8 4h8v5a4 4 0 01-8 0zM8 6H4c0 3 2 4 4 4M16 6h4c0 3-2 4-4 4M12 13v4M8 20h8', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  Mathematics: 'M18 5H6l7 7-7 7h12', English: 'M4 20L9 5l5 15M6 15h6M16 12h5M18.500 12v8', Science: 'M9 3h6M10 3v6l-6 11h16L14 9V3M7 15h10',
  Spanish: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', mark: 'M6 3h12v18l-6-4-6 4z',
}
export const Icon = ({ n }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n] || P.learning} /></svg>
export const Ring = ({ value, max = 100, text, label }) => <svg className="ring" viewBox="0 0 40 40" role="img" aria-label={label}><circle cx="20" cy="20" r="16" /><circle className="on" cx="20" cy="20" r="16" pathLength="100" strokeDasharray={`${Math.min(100, (value / max) * 100)} 100`} /><text x="20" y="23.500">{text ?? `${value}%`}</text></svg>
