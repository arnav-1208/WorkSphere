
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { disconnectSocket } from "@/lib/socket";

export default function Topbar() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [userName, setUserName] = useState("Workspace User");

  useEffect(() => {
    try {
      const savedUser = sessionStorage.getItem("worksphere_user");

      if (savedUser) {
        const user = JSON.parse(savedUser);
        setUserName(user.fullName || "Workspace User");
      }
    } catch {
      setUserName("Workspace User");
    }
  }, []);

  function handleLogout() {
    // Disconnect real-time connection
    disconnectSocket();

    // Clear session data
    sessionStorage.removeItem("worksphere_token");
    sessionStorage.removeItem("worksphere_user");
    sessionStorage.removeItem("worksphere_organization");

    // Redirect to login
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-20 flex h-20 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-5 backdrop-blur md:px-8">
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold text-slate-900">Workspace</h2>
        <p className="hidden text-xs text-slate-500 sm:block">
          Manage your work in one place
        </p>
      </div>

      <div className="hidden max-w-md flex-1 md:block">
        <label htmlFor="workspace-search" className="sr-only">
          Search workspace
        </label>
        <input
          id="workspace-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search projects, tasks, members..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => router.push("/notifications")}
          aria-label="Notifications"
          className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-lg text-slate-600 transition hover:bg-slate-50"
        >
          â™§
        </button>

        <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
            {userName.charAt(0).toUpperCase()}
          </div>

          <div className="hidden sm:block">
            <p className="max-w-32 truncate text-sm font-semibold text-slate-800">
              {userName}
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="text-xs font-medium text-red-600 hover:text-red-700"
            >
              Sign Out
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 sm:hidden"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
