export const DESIGN_TOKENS = {
  colors: {
    brand: [
      { name: 'Primary Navy', token: '--brand-primary', hex: '#0F2942', usage: 'Primary buttons, brand accents, headers' },
      { name: 'Primary Hover', token: '--brand-primary-hover', hex: '#163A5C', usage: 'Interactive hover states' },
      { name: 'Primary Soft', token: '--brand-primary-soft', hex: '#E8EFF6', usage: 'Subtle highlights & active pills' },
      { name: 'Secondary Bronze', token: '--brand-secondary', hex: '#B47B38', usage: 'Accent highlights, premium indicators' },
      { name: 'Secondary Soft', token: '--brand-secondary-soft', hex: '#FDF6EC', usage: 'Warm subtle surfaces' },
    ],
    surfaces: [
      { name: 'Canvas Background', token: '--background', hex: '#F8FAFC', usage: 'Main page background' },
      { name: 'Surface / Card', token: '--surface', hex: '#FFFFFF', usage: 'Cards, tables, modals, top bar' },
      { name: 'Muted Surface', token: '--surface-muted', hex: '#F1F5F9', usage: 'Table headers, secondary panels' },
      { name: 'Sidebar Navy', token: '--sidebar-bg', hex: '#0C2136', usage: 'Dashboard navigation shell' },
      { name: 'Border Hairline', token: '--border', hex: '#E2E8F0', usage: 'Dividers, card and input borders' },
    ],
    semantic: [
      { name: 'Success', token: '--success', hex: '#059669', usage: 'Active, Approved, Completed' },
      { name: 'Warning', token: '--warning', hex: '#D97706', usage: 'Pending, Review, Expiring' },
      { name: 'Danger', token: '--destructive', hex: '#DC2626', usage: 'Error, Overdue, Rejected' },
      { name: 'Info', token: '--info', hex: '#0284C7', usage: 'Scheduled, In Progress, Draft' },
    ],
  },
  radii: [
    { name: 'sm', value: '6px (0.375rem)' },
    { name: 'md', value: '8px (0.5rem)' },
    { name: 'lg', value: '12px (0.75rem)' },
    { name: 'xl', value: '16px (1rem)' },
  ],
  spacing: ['4px (1)', '8px (2)', '12px (3)', '16px (4)', '24px (6)', '32px (8)', '48px (12)'],
} as const;
