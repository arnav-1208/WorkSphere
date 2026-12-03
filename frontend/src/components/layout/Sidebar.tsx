
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  getNavigationByRole,
  type UserRole,
} from "@/lib/navigation";

const roleMapping: Record<string, UserRole> = {
  OWNER: "ORG_OWNER",
  ADMIN: "PLATFORM_ADMIN",
  PROJECT_MANAGER: "PROJECT_MANAGER",
  MEMBER: "TEAM_MEMBER",
  AUDITOR: "AUDITOR",

  PLATFORM_ADMIN: "PLATFORM_ADMIN",
  ORG_OWNER: "ORG_OWNER",
  TEAM_MEMBER: "TEAM_MEMBER",
};

export default function Sidebar() {
  const pathname = usePathname();

  const [role, setRole] = useState<UserRole>("TEAM_MEMBER");
  const [userName, setUserName] = useState("Workspace User");
  const [roleLoaded, setRoleLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedUser = sessionStorage.getItem("worksphere_user");
      const savedOrganization = sessionStorage.getItem(
        "worksphere_organization"
      );

      if (savedUser) {
        const user = JSON.parse(savedUser);
        setUserName(user.fullName || "Workspace User");
      }

      if (savedOrganization) {
        const organization = JSON.parse(savedOrganization);

        const mappedRole = roleMapping[organization.role];

        if (mappedRole) {
          setRole(mappedRole);
         }
      }
    } catch {
      setRole("TEAM_MEMBER");
    } finally {
      setRoleLoaded(true);
    }
  }, []);

  const navigation = getNavigationByRole(role);

  const icons: Record<string, string> = {
    Dashboard: "▦",
    Projects: "▣",
    "My Tasks": "☑",
    Invitations: "✉",
    Organizations: "▤",
    "Team Members": "♙",
    Analytics: "▥",
    Settings: "⚙",
    Subtasks: "☷",
    Milestones: "◆",
    "Activity Logs": "◷",
  };

  return (
    <aside className="flex min-h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex h-20 items-center gap-3 border-b border-slate-100 px-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-xl font-bold text-white">
          W
        </div>

        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            WorkSphere
          </h1>
          <p className="text-xs text-slate-500">Work smarter together</p>
        </div>
      </div>

      <div className="px-4 pt-7">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Workspace
        </p>

        <nav className="space-y-1" aria-label="Main navigation">
          {roleLoaded &&
            navigation.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition ${
                    active
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <span className="w-6 text-center text-lg" aria-hidden="true">
                    {icons[item.name] ?? "•"}
                  </span>
                  {item.name}
                </Link>
              );
            })}
        </nav>
      </div>

      <div className="mt-auto border-t border-slate-100 p-4">
        <div className="rounded-xl bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-800">Need help?</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Manage your projects and collaborate with your team.
          </p>
        </div>

        <div className="mt-4 flex items-center gap-3 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
            {userName.charAt(0).toUpperCase()}
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">
              {userName}
            </p>
            <p className="text-xs text-slate-500">
              {role.replaceAll("_", " ")}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
