
import DashboardLayout from "@/components/layout/DashboardLayout";

export default function SettingsPage() {
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl space-y-7">
        <div>
          <p className="text-sm font-medium text-indigo-600">Workspace</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Settings</h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage your organization and account preferences.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Organization Settings</h2>
          <p className="mt-1 text-sm text-slate-500">
            Basic workspace information
          </p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Organization Name
              </label>
              <input
                type="text"
                defaultValue="WorkSphere Organization"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Workspace URL
              </label>
              <input
                type="text"
                defaultValue="worksphere"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <button
            type="button"
            disabled
            className="mt-6 cursor-not-allowed rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white opacity-60"
          >
            Save Changes
          </button>
          <p className="mt-2 text-xs text-slate-400">
            Settings API integration will be added later.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Account Preferences</h2>
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-sm font-semibold text-slate-800">Email Notifications</p>
                <p className="mt-1 text-xs text-slate-500">Receive updates about your workspace.</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                Enabled
              </span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-800">Security</p>
                <p className="mt-1 text-xs text-slate-500">Account security and access management.</p>
              </div>
              <span className="text-xs font-medium text-slate-500">JWT Authentication</span>
            </div>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
