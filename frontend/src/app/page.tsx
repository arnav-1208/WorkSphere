
import Link from "next/link";

const stats = [
  { title: "Total Projects", value: "24", change: "+12%", icon: "📁" },
  { title: "Active Tasks", value: "86", change: "+8%", icon: "📋" },
  { title: "Team Members", value: "32", change: "+4%", icon: "👥" },
  { title: "Completed", value: "64", change: "+18%", icon: "✅" },
];

const tasks = [
  { name: "Design Dashboard UI", project: "WorkSphere", status: "In Progress", priority: "High" },
  { name: "Build Authentication API", project: "Backend", status: "Pending", priority: "High" },
  { name: "Database Architecture", project: "Infrastructure", status: "Completed", priority: "Medium" },
  { name: "Prepare Analytics Module", project: "Analytics", status: "In Progress", priority: "Medium" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 md:flex">
      <aside className="w-full bg-slate-950 p-6 text-white md:min-h-screen md:w-64">
        <h1 className="text-2xl font-bold tracking-wide">
          Work<span className="text-blue-400">Sphere</span>
        </h1>
        <p className="mt-2 text-xs text-slate-400">WORKSPACE MANAGEMENT</p>

        <nav className="mt-10 space-y-3">
          {["Dashboard", "Projects", "My Tasks", "Team Members", "Analytics", "Settings"].map((item, index) => (
            <Link
              href="#"
              key={item}
              className={`block rounded-lg px-4 py-3 text-sm transition ${
                index === 0
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              {["▦", "📁", "✓", "♙", "▥", "⚙"][index]} {item}
            </Link>
          ))}
        </nav>

        <div className="mt-12 rounded-xl bg-slate-800 p-4">
          <p className="text-sm font-semibold">Need help?</p>
          <p className="mt-2 text-xs text-slate-400">
            Manage your projects efficiently with WorkSphere.
          </p>
        </div>
      </aside>

      <section className="min-w-0 flex-1 p-5 md:p-9">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">Workspace / Overview</p>
            <h2 className="mt-2 text-3xl font-bold">Dashboard</h2>
            <p className="mt-1 text-sm text-slate-500">
              Welcome back! Here is your workspace overview.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button className="rounded-lg border border-slate-200 bg-white px-4 py-2">
              🔔 Notifications
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 font-bold text-white">
              S
            </div>
          </div>
        </header>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex justify-between">
                <p className="text-sm text-slate-500">{stat.title}</p>
                <span className="text-xl">{stat.icon}</span>
              </div>
              <h3 className="mt-4 text-3xl font-bold">{stat.value}</h3>
              <p className="mt-2 text-xs font-medium text-green-600">
                {stat.change} from last month
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-2">
            <h3 className="text-lg font-bold">Recent Tasks</h3>
            <p className="mt-1 text-sm text-slate-500">
              Track your team's latest work.
            </p>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="pb-4">Task</th>
                    <th className="pb-4">Project</th>
                    <th className="pb-4">Status</th>
                    <th className="pb-4">Priority</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => (
                    <tr key={task.name} className="border-b border-slate-100">
                      <td className="py-4 font-medium">{task.name}</td>
                      <td className="py-4 text-slate-500">{task.project}</td>
                      <td className="py-4">{task.status}</td>
                      <td className="py-4">{task.priority}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-lg font-bold">Project Progress</h3>
            <p className="mt-1 text-sm text-slate-500">Overall completion</p>

            <div className="mt-8">
              <div className="flex justify-between text-sm">
                <span>Development</span>
                <strong>75%</strong>
              </div>
              <div className="mt-3 h-3 rounded-full bg-slate-100">
                <div className="h-3 w-3/4 rounded-full bg-blue-600" />
              </div>
            </div>

            <div className="mt-8">
              <div className="flex justify-between text-sm">
                <span>Design</span>
                <strong>60%</strong>
              </div>
              <div className="mt-3 h-3 rounded-full bg-slate-100">
                <div className="h-3 w-3/5 rounded-full bg-purple-600" />
              </div>
            </div>

            <div className="mt-8">
              <div className="flex justify-between text-sm">
                <span>Testing</span>
                <strong>40%</strong>
              </div>
              <div className="mt-3 h-3 rounded-full bg-slate-100">
                <div className="h-3 w-2/5 rounded-full bg-green-600" />
              </div>
            </div>
          </div>
        </div>

        <footer className="mt-8 text-center text-xs text-slate-400">
          © 2026 WorkSphere. All rights reserved.
        </footer>
      </section>
    </main>
  );
}
