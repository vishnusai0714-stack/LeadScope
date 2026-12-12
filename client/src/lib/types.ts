export type UserRole = 'ADMIN' | 'RESEARCHER';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, string[]>;
  requestId?: string;
}

export interface ApiResponse<T = unknown> {
  data: T;
}

export interface Paginated<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  researcherCount: number;
  adminCount: number;
  recentActivity: Array<{
    id: string;
    action: string;
    entity: string;
    createdAt: string;
    user: { id: string; email: string; role: UserRole } | null;
  }>;
}

export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user: { id: string; email: string; role: UserRole } | null;
}
