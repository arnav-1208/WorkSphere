
export type UserRole =
  | "PLATFORM_ADMIN"
  | "ORG_OWNER"
  | "PROJECT_MANAGER"
  | "TEAM_MEMBER"
  | "AUDITOR";

export type NavigationItem = {
  name: string;
  href: string;
};

const commonNavigation: NavigationItem[] = [
  { name: "Dashboard", href: "/" },
  { name: "Projects", href: "/projects" },
  { name: "Milestones", href: "/milestones" },
  { name: "My Tasks", href: "/tasks" },
  { name: "Notifications", href: "/notifications" },
  { name: "Subtasks", href: "/subtasks" },
];

const activityNavigation: NavigationItem = {
  name: "Activity Logs",
  href: "/activity-logs",
};

const roleNavigation: Record<UserRole, NavigationItem[]> = {
  PLATFORM_ADMIN: [
    ...commonNavigation,
    { name: "Organizations", href: "/organizations" },
    { name: "Team Members", href: "/team" },
    { name: "Analytics", href: "/analytics" },
    activityNavigation,
    { name: "Settings", href: "/settings" },
  ],

  ORG_OWNER: [
    ...commonNavigation,
    { name: "Team Members", href: "/team" },
    { name: "Invitations", href: "/invitations" },
    { name: "Analytics", href: "/analytics" },
    activityNavigation,
    { name: "Settings", href: "/settings" },
  ],

  PROJECT_MANAGER: [
    ...commonNavigation,
    { name: "Team Members", href: "/team" },
    { name: "Analytics", href: "/analytics" },
    activityNavigation,
  ],

  TEAM_MEMBER: [...commonNavigation],

  AUDITOR: [
    ...commonNavigation,
    { name: "Analytics", href: "/analytics" },
    activityNavigation,
  ],
};

export function getNavigationByRole(role: UserRole): NavigationItem[] {
  return roleNavigation[role] ?? [];
}
