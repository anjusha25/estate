import type { StatusTone } from '@/types/common';

export interface ActivityRow {
  id: string;
  title: string;
  category: string;
  actor: string;
  date: string;
  status: string;
  tone: StatusTone;
  path?: string;
}

export interface MonthlyMetricPoint {
  month: string;
  revenue: number;
  expenses: number;
  deals: number;
  leads: number;
  rentals: number;
}

export interface CategoryBreakdownPoint {
  name: string;
  value: number;
  color: string;
}

export interface ProjectProgressItem {
  id: string;
  name: string;
  location: string;
  progress: number;
  phase: string;
  budget: string;
}

export interface CompanyDashboardDataset {
  companyId: string;
  companyName: string;
  headquarters: string;
  kpis: {
    totalProperties: number;
    activeListings: number;
    totalCustomers: number;
    totalLeads: number;
    salesVolume: number;
    activeRentals: number;
    activeProjects: number;
    totalEmployees: number;
    monthlyIncome: number;
    monthlyExpenses: number;
  };
  monthlyFinancials: MonthlyMetricPoint[];
  categoryBreakdown: CategoryBreakdownPoint[];
  projects: ProjectProgressItem[];
  recentActivities: ActivityRow[];
  summaryCards: {
    salesClosed: number;
    rentalOccupancy: string;
    activeCampaigns: number;
    partnerAgents: number;
  };
}

export const PLATFORM_OWNER_DATA = {
  kpis: {
    totalRegisteredCompanies: 48,
    activeCompanies: 42,
    pendingCompanyApprovals: 6,
    totalPlatformEmployees: 18,
    totalRegisteredUsers: 3420,
    totalPropertyListings: 1284,
    activePropertyListings: 1096,
    totalAgentsBrokers: 312,
    totalTransactions: 846,
    platformRevenue: 486500,
  },
  monthlyRevenue: [
    { month: 'Jul', revenue: 64200, expenses: 24800, deals: 112, leads: 480, rentals: 68 },
    { month: 'Aug', revenue: 71500, expenses: 26100, deals: 128, leads: 530, rentals: 74 },
    { month: 'Sep', revenue: 76800, expenses: 27400, deals: 136, leads: 590, rentals: 81 },
    { month: 'Oct', revenue: 83400, expenses: 28900, deals: 149, leads: 625, rentals: 88 },
    { month: 'Nov', revenue: 91200, expenses: 30200, deals: 158, leads: 670, rentals: 95 },
    { month: 'Dec', revenue: 99400, expenses: 31500, deals: 163, leads: 712, rentals: 102 },
  ] as MonthlyMetricPoint[],
  marketplaceCategories: [
    { name: 'Residential', value: 542, color: '#0F2942' },
    { name: 'Commercial', value: 268, color: '#B47B38' },
    { name: 'Land & Plots', value: 194, color: '#0284C7' },
    { name: 'Industrial', value: 162, color: '#059669' },
    { name: 'Agricultural', value: 118, color: '#64748B' },
  ] as CategoryBreakdownPoint[],
  subscriptions: [
    { plan: 'Enterprise Tier', companies: 14, mrr: '$42,000', status: 'Active' },
    { plan: 'Professional Tier', companies: 21, mrr: '$31,500', status: 'Active' },
    { plan: 'Starter Tier', companies: 7, mrr: '$5,600', status: 'Active' },
  ],
  recentActivities: [
    {
      id: 'pa-1',
      title: 'Summit Skyline Realty LLC submitted registration',
      category: 'Company Approval',
      actor: 'Victor Alvarez',
      date: '2026-12-21',
      status: 'Pending Review',
      tone: 'warning',
      path: '/divisions/companies',
    },
    {
      id: 'pa-2',
      title: 'Liam Carter submitted Independent Agent license',
      category: 'Agent Verification',
      actor: 'Liam Carter',
      date: '2026-12-21',
      status: 'Pending Review',
      tone: 'warning',
      path: '/divisions/agents',
    },
    {
      id: 'pa-3',
      title: 'Meridian Urban Realty renewed Enterprise subscription',
      category: 'Subscription',
      actor: 'Billing System',
      date: '2026-12-20',
      status: 'Completed',
      tone: 'success',
      path: '/divisions/finance',
    },
    {
      id: 'pa-4',
      title: '14 new marketplace listings approved for public search',
      category: 'Marketplace',
      actor: 'Devon Brooks',
      date: '2026-12-19',
      status: 'Approved',
      tone: 'info',
      path: '/divisions/properties',
    },
  ] as ActivityRow[],
};

export const COMPANY_DASHBOARD_DATA: Record<string, CompanyDashboardDataset> = {
  'comp-meridian': {
    companyId: 'comp-meridian',
    companyName: 'Meridian Urban Realty',
    headquarters: 'Austin, TX',
    kpis: {
      totalProperties: 146,
      activeListings: 118,
      totalCustomers: 642,
      totalLeads: 184,
      salesVolume: 18450000,
      activeRentals: 74,
      activeProjects: 4,
      totalEmployees: 36,
      monthlyIncome: 284000,
      monthlyExpenses: 142500,
    },
    monthlyFinancials: [
      { month: 'Jul', revenue: 215000, expenses: 121000, deals: 14, leads: 95, rentals: 62 },
      { month: 'Aug', revenue: 232000, expenses: 126000, deals: 16, leads: 112, rentals: 65 },
      { month: 'Sep', revenue: 248000, expenses: 130000, deals: 18, leads: 128, rentals: 68 },
      { month: 'Oct', revenue: 259000, expenses: 135000, deals: 19, leads: 141, rentals: 70 },
      { month: 'Nov', revenue: 271000, expenses: 138000, deals: 21, leads: 162, rentals: 72 },
      { month: 'Dec', revenue: 284000, expenses: 142500, deals: 23, leads: 184, rentals: 74 },
    ],
    categoryBreakdown: [
      { name: 'Residential', value: 84, color: '#0F2942' },
      { name: 'Commercial', value: 32, color: '#B47B38' },
      { name: 'Land & Plots', value: 18, color: '#0284C7' },
      { name: 'Industrial', value: 12, color: '#059669' },
    ],
    projects: [
      { id: 'prj-m1', name: 'Lady Bird Residences Phase II', location: 'Austin, TX', progress: 78, phase: 'Interior Fit-Out', budget: '$14.2M' },
      { id: 'prj-m2', name: 'Eastside Lofts & Retail', location: 'Austin, TX', progress: 54, phase: 'Structural Framing', budget: '$9.8M' },
      { id: 'prj-m3', name: 'Waterfront Promenade Suites', location: 'Seattle, WA', progress: 91, phase: 'Final Inspection', budget: '$18.5M' },
    ],
    summaryCards: {
      salesClosed: 23,
      rentalOccupancy: '94.6%',
      activeCampaigns: 8,
      partnerAgents: 14,
    },
    recentActivities: [
      {
        id: 'ma-1',
        title: 'Lease renewal signed for Unit 14B (Skyline Terrace)',
        category: 'Rentals',
        actor: 'Maya Lin',
        date: '2026-12-21',
        status: 'Completed',
        tone: 'success',
        path: '/divisions/rentals',
      },
      {
        id: 'ma-2',
        title: 'Q4 Agent Commission Payout Batch #2026-12 prepared',
        category: 'Finance',
        actor: 'Owen Gallagher',
        date: '2026-12-20',
        status: 'Pending Approval',
        tone: 'warning',
        path: '/divisions/finance',
      },
      {
        id: 'ma-3',
        title: 'Winter Urban Living Campaign reached 12,400 impressions',
        category: 'Marketing',
        actor: 'Carlos Mendez',
        date: '2026-12-19',
        status: 'Active',
        tone: 'info',
        path: '/divisions/marketing',
      },
      {
        id: 'ma-4',
        title: '2 new Leasing Coordinators onboarded in Austin branch',
        category: 'HR & Admin',
        actor: 'Rachel Kim',
        date: '2026-12-18',
        status: 'Completed',
        tone: 'success',
        path: '/divisions/operations',
      },
    ],
  },

  'comp-harborstone': {
    companyId: 'comp-harborstone',
    companyName: 'Harborstone Commercial Group',
    headquarters: 'Boston, MA',
    kpis: {
      totalProperties: 82,
      activeListings: 67,
      totalCustomers: 295,
      totalLeads: 92,
      salesVolume: 34200000,
      activeRentals: 41,
      activeProjects: 6,
      totalEmployees: 24,
      monthlyIncome: 412000,
      monthlyExpenses: 198000,
    },
    monthlyFinancials: [
      { month: 'Jul', revenue: 345000, expenses: 175000, deals: 6, leads: 48, rentals: 35 },
      { month: 'Aug', revenue: 358000, expenses: 180000, deals: 7, leads: 54, rentals: 36 },
      { month: 'Sep', revenue: 374000, expenses: 184000, deals: 8, leads: 63, rentals: 38 },
      { month: 'Oct', revenue: 388000, expenses: 189000, deals: 9, leads: 71, rentals: 39 },
      { month: 'Nov', revenue: 399000, expenses: 194000, deals: 10, leads: 84, rentals: 40 },
      { month: 'Dec', revenue: 412000, expenses: 198000, deals: 11, leads: 92, rentals: 41 },
    ],
    categoryBreakdown: [
      { name: 'Commercial', value: 46, color: '#0F2942' },
      { name: 'Industrial', value: 28, color: '#B47B38' },
      { name: 'Land & Plots', value: 8, color: '#0284C7' },
    ],
    projects: [
      { id: 'prj-h1', name: 'Seaport Innovation Tower', location: 'Boston, MA', progress: 64, phase: 'Curtain Wall Glazing', budget: '$42.0M' },
      { id: 'prj-h2', name: 'Midwest Logistics Park Bldg 5', location: 'Chicago, IL', progress: 86, phase: 'MEP Commissioning', budget: '$21.4M' },
    ],
    summaryCards: {
      salesClosed: 11,
      rentalOccupancy: '96.2%',
      activeCampaigns: 5,
      partnerAgents: 9,
    },
    recentActivities: [
      {
        id: 'ha-1',
        title: 'Clarendon Tower Floor 11 commercial lease LOI received',
        category: 'Transactions',
        actor: 'Trevor Walsh',
        date: '2026-12-21',
        status: 'In Review',
        tone: 'info',
        path: '/divisions/transactions',
      },
      {
        id: 'ha-2',
        title: 'Seaport Innovation Tower Milestone #4 certified',
        category: 'Construction',
        actor: 'Trevor Walsh',
        date: '2026-12-19',
        status: 'Completed',
        tone: 'success',
        path: '/divisions/construction',
      },
    ],
  },
};

export const AGENT_DASHBOARD_DATA = {
  'usr-agent-01': {
    verificationStatus: 'Verified Broker',
    associatedCompanies: [
      { id: 'comp-meridian', name: 'Meridian Urban Realty', relationship: 'Authorized Co-Listing Partner' },
    ],
    assignedPropertyIds: ['prop-101', 'prop-110'],
    sharedPropertyIds: ['prop-107', 'prop-109'],
    kpis: {
      assignedProperties: 6,
      sharedListings: 9,
      activeLeads: 14,
      scheduledVisits: 5,
      earnedCommission: 68400,
      pendingPayout: 14200,
    },
    commissionTrend: [
      { month: 'Jul', revenue: 8400, expenses: 0, deals: 2, leads: 11, rentals: 1 },
      { month: 'Aug', revenue: 11200, expenses: 0, deals: 3, leads: 14, rentals: 2 },
      { month: 'Sep', revenue: 9600, expenses: 0, deals: 2, leads: 12, rentals: 1 },
      { month: 'Oct', revenue: 13800, expenses: 0, deals: 3, leads: 16, rentals: 2 },
      { month: 'Nov', revenue: 11200, expenses: 0, deals: 2, leads: 13, rentals: 2 },
      { month: 'Dec', revenue: 14200, expenses: 0, deals: 3, leads: 14, rentals: 2 },
    ] as MonthlyMetricPoint[],
    visits: [
      { id: 'v-1', property: 'Skyline Terrace Modern Residence', client: 'Alex Morgan', date: '2026-12-23 10:30 AM', status: 'Confirmed', tone: 'success' as StatusTone },
      { id: 'v-2', property: 'South Congress Executive Loft', client: 'Samira Khan', date: '2026-12-24 02:00 PM', status: 'Scheduled', tone: 'info' as StatusTone },
    ],
    enquiries: [
      { id: 'ae-1', title: 'Buyer enquiry on Skyline Terrace Modern Residence', category: 'Enquiry', actor: 'Alex Morgan', date: '2026-12-21', status: 'New', tone: 'info' as StatusTone },
      { id: 'ae-2', title: 'Commission payout #COM-441 approved by Meridian', category: 'Commission', actor: 'Meridian Finance', date: '2026-12-19', status: 'Paid', tone: 'success' as StatusTone },
    ] as ActivityRow[],
  },
  'usr-broker-02': {
    verificationStatus: 'Verified Commercial Broker',
    associatedCompanies: [
      { id: 'comp-harborstone', name: 'Harborstone Commercial Group', relationship: 'Commercial Leasing Partner' },
      { id: 'comp-meridian', name: 'Meridian Urban Realty', relationship: 'Referral Partner' },
    ],
    assignedPropertyIds: ['prop-103', 'prop-105'],
    sharedPropertyIds: ['prop-111'],
    kpis: {
      assignedProperties: 8,
      sharedListings: 5,
      activeLeads: 19,
      scheduledVisits: 4,
      earnedCommission: 124500,
      pendingPayout: 28000,
    },
    commissionTrend: [
      { month: 'Jul', revenue: 16000, expenses: 0, deals: 1, leads: 9, rentals: 1 },
      { month: 'Aug', revenue: 21500, expenses: 0, deals: 2, leads: 12, rentals: 1 },
      { month: 'Sep', revenue: 18500, expenses: 0, deals: 1, leads: 10, rentals: 2 },
      { month: 'Oct', revenue: 24000, expenses: 0, deals: 2, leads: 15, rentals: 2 },
      { month: 'Nov', revenue: 16500, expenses: 0, deals: 1, leads: 14, rentals: 1 },
      { month: 'Dec', revenue: 28000, expenses: 0, deals: 2, leads: 19, rentals: 2 },
    ] as MonthlyMetricPoint[],
    visits: [
      { id: 'v-3', property: 'Clarendon Tower Class-A Office Suite', client: 'Northstar FinTech', date: '2026-12-23 11:00 AM', status: 'Confirmed', tone: 'success' as StatusTone },
      { id: 'v-4', property: 'Midwest Logistics & Distribution Hub', client: 'Vanguard Freight', date: '2026-12-26 01:00 PM', status: 'Pending', tone: 'warning' as StatusTone },
    ],
    enquiries: [
      { id: 'be-1', title: 'Enterprise 5-year lease inquiry — Clarendon Tower', category: 'Commercial Lead', actor: 'Northstar FinTech', date: '2026-12-21', status: 'In Negotiation', tone: 'warning' as StatusTone },
      { id: 'be-2', title: 'Warehouse tour completed — Midwest Logistics Hub', category: 'Site Visit', actor: 'Vanguard Freight', date: '2026-12-18', status: 'Completed', tone: 'success' as StatusTone },
    ] as ActivityRow[],
  },
};

export const CUSTOMER_MOCK_RECORDS = {
  bookings: [
    { id: 'BK-2026-114', property: 'South Congress Executive Loft', type: 'Rental Application', date: '2026-12-19', amount: '$2,850 / mo', status: 'Under Review', tone: 'warning' as StatusTone },
    { id: 'BK-2026-098', property: 'Skyline Terrace Modern Residence', type: 'Purchase Reservation', date: '2026-12-10', amount: '$15,000 Deposit', status: 'Confirmed', tone: 'success' as StatusTone },
  ],
  transactions: [
    { id: 'TX-2026-410', property: 'Skyline Terrace Modern Residence', type: 'Earnest Deposit', date: '2026-12-10', amount: '$15,000', status: 'Cleared', tone: 'success' as StatusTone },
  ],
  rentals: [
    { id: 'LS-2026-082', property: 'Brickell Bay Waterfront Apartment', role: 'Tenant', rent: '$4,600 / mo', leaseEnd: '2027-08-31', status: 'Active Lease', tone: 'success' as StatusTone },
  ],
  ownedPropertyIds: ['prop-107'],
  listingRequests: [
    { id: 'LR-2026-021', title: 'Queen Anne Contemporary Townhome', purpose: 'For Sale', submittedAt: '2026-12-19', status: 'Approved & Live', tone: 'success' as StatusTone },
  ],
};
