/**
 * Centralized API endpoint registry mapped 1:1 to the Django REST Framework backend (/api/v1/).
 */
export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login/',
    REFRESH: '/auth/token/refresh/',
    LOGOUT: '/auth/logout/',
    ME: '/auth/me/',
    CHANGE_PASSWORD: '/auth/change-password/',
    FORGOT_PASSWORD: '/auth/forgot-password/',
    RESET_PASSWORD: '/auth/reset-password/',
    REGISTER_CUSTOMER: '/auth/register/customer/',
    REGISTER_AGENT: '/auth/register/agent/',
  },
  USERS: '/users/',
  PERMISSIONS: '/permissions/',
  DIVISIONS: {
    MARKETPLACE: '/marketplace/',
    ASSETS: '/assets/',
    CRM: '/crm/',
    RENTALS: '/rentals/',
    FINANCE: '/finance/',
    MARKETING: '/marketing/',
    ADMINISTRATION: '/administration/',
  },
} as const;
