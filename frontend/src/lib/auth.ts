
export type UserRole =
  | "PLATFORM_ADMIN"
  | "ORG_OWNER"
  | "PROJECT_MANAGER"
  | "TEAM_MEMBER"
  | "AUDITOR";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
}

export interface AuthOrganization {
  id: string;
  name: string;
  slug: string;
  role: UserRole;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  token: string;
  user: AuthUser;
  organization: AuthOrganization;
}

export interface OrganizationOption {
  name: string;
  slug: string;
  role: UserRole;
}

export interface OrganizationSelectionResponse {
  success: false;
  message: string;
  organizations: OrganizationOption[];
}
