import { useContext, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CodeXml, Gauge, Palette, ShieldCheck, TriangleAlert, UserRound } from "lucide-react";
import toast from "react-hot-toast";

import api from "../api/api";
import PageHeader from "../components/ui/PageHeader";
import UsageSummary from "../components/UsageSummary";
import EditorSettings from "../components/EditorSettings";
import PasswordInput from "../components/ui/PasswordInput";
import { AuthContext } from "../context/auth-context";
import MainLayout from "../layouts/MainLayout";
import { isStrongPassword } from "../utils/password";

const profileFields = [
  ["name", "Name", 80],
  ["role", "Role", 80],
];

const categories = [
  ["profile", "Profile", UserRound],
  ["appearance", "Appearance", Palette],
  ["editor", "Code editor", CodeXml],
  ["usage", "Usage and limits", Gauge],
  ["security", "Security", ShieldCheck],
  ["account", "Account", TriangleAlert],
];

function Section({ title, description, children }) {
  return (
    <section className="panel p-5">
      <div className="mb-5 border-b border-line pb-4">
        <h2 className="font-semibold text-fg">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
      </div>
      <div className="max-w-md">{children}</div>
    </section>
  );
}

const report = (error, fallback) => toast.error(error.response?.data?.message || fallback);

function Profile() {
  const { user, login, logout } = useContext(AuthContext);

  const [form, setForm] = useState({ name: "", role: "", bio: "" });
  const [email, setEmail] = useState(user?.email || "");
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [deletePassword, setDeletePassword] = useState("");
  const [busy, setBusy] = useState("");
  const [params, setParams] = useSearchParams();
  const tab = categories.some(([key]) => key === params.get("tab")) ? params.get("tab") : "profile";

  useEffect(() => {
    api
      .get("/api/auth/profile")
      .then(({ data }) => {
        setForm({ name: data.user.name || "", role: data.user.role || "", bio: data.user.bio || "" });
        setEmail(data.user.email);
      })
      .catch((error) => report(error, "Failed to load profile"));
  }, []);

  const run = (name, action, fallback) => async (event) => {
    event.preventDefault();
    setBusy(name);
    try {
      await action();
    } catch (error) {
      report(error, fallback);
    } finally {
      setBusy("");
    }
  };

  const saveProfile = run("profile", async () => {
    const { data } = await api.put("/api/auth/profile", form);
    login(data.user, localStorage.getItem("codemind-token"));
    toast.success("Profile updated");
  }, "Profile update failed");

  const changePassword = run("password", async () => {
    const { data } = await api.put("/api/auth/password", passwords);
    login(user, data.token);
    setPasswords({ currentPassword: "", newPassword: "" });
    toast.success("Password changed. Other devices were signed out.");
  }, "Could not change the password");

  const deleteAccount = run("delete", async () => {
    await api.delete("/api/auth/account", { data: { password: deletePassword } });
    logout();
  }, "Could not delete the account");

  const update = (key) => (value) => setPasswords((current) => ({ ...current, [key]: value }));

  return (
    <MainLayout>
      <PageHeader title="Settings" subtitle="Your profile, preferences and account." />

      <div className="md:flex md:items-start md:gap-4">
        <nav aria-label="Settings sections" className="mb-3 flex gap-1 overflow-x-auto md:mb-0 md:w-52 md:shrink-0 md:flex-col">
          {categories.map(([key, label, Icon]) => (
            <button key={key} type="button" onClick={() => setParams({ tab: key }, { replace: true })} aria-current={tab === key ? "page" : undefined} className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-left text-sm ${tab === key ? "bg-accent-strong/15 text-fg" : "text-muted hover:bg-hover hover:text-fg"}`}>
              <Icon size={15} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        <div className="min-w-0 max-w-3xl flex-1">
        {tab === "profile" && (
        <Section title="Profile" description={`Signed in as ${email}`}>
          <div className="mb-5 flex items-center gap-3">
            <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-fill text-lg font-semibold text-white">{(form.name || email || "?").charAt(0).toUpperCase()}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg">{form.name}</p>
              <p className="truncate text-sm text-muted">{email}</p>
            </div>
          </div>
          <form onSubmit={saveProfile} className="space-y-4">
            {profileFields.map(([key, label, limit]) => (
              <label key={key} className="block">
                <span className="mb-1.5 block text-sm font-medium text-fg">{label}</span>
                <input value={form[key]} maxLength={limit} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} className="field" />
              </label>
            ))}
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-fg">Bio</span>
              <textarea rows={4} maxLength={500} value={form.bio} onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))} className="field resize-none" />
            </label>
            <button type="submit" disabled={busy === "profile"} className="btn btn-primary">
              {busy === "profile" ? "Saving..." : "Save changes"}
            </button>
          </form>
        </Section>
        )}

        {tab === "appearance" && (
        <Section title="Appearance" description="CodeMind uses a dark theme.">
          <p className="text-sm text-muted">The code editors can use a light or dark theme of their own. Choose it under Code editor.</p>
        </Section>
        )}

        {tab === "usage" && (
        <Section title="Usage and limits" description="AI requests and code runs are per day and reset at midnight UTC.">
          <UsageSummary />
          <p className="mt-4 text-sm text-muted">You can also keep up to 50 saved snippets.</p>
        </Section>
        )}

        {tab === "editor" && (
        <Section title="Code editor" description="How code looks in this browser.">
          <EditorSettings />
        </Section>
        )}

        {tab === "security" && (
        <Section title="Password" description="Changing it signs you out on every other device.">
          <form onSubmit={changePassword} className="space-y-4">
            <PasswordInput label="Current password" autoComplete="current-password" value={passwords.currentPassword} onChange={update("currentPassword")} />
            <PasswordInput label="New password" autoComplete="new-password" value={passwords.newPassword} onChange={update("newPassword")} showRules />
            <button type="submit" disabled={busy === "password" || !isStrongPassword(passwords.newPassword)} className="btn btn-primary">
              {busy === "password" ? "Updating..." : "Update password"}
            </button>
          </form>
        </Section>
        )}

        {tab === "account" && (
        <Section title="Delete account" description="Permanently removes your account, reports, snippets, projects and shared links. This cannot be undone.">
          <form onSubmit={deleteAccount} className="space-y-4">
            <PasswordInput label="Confirm with your password" autoComplete="current-password" value={deletePassword} onChange={setDeletePassword} />
            <button type="submit" disabled={busy === "delete" || !deletePassword} className="btn btn-danger">
              {busy === "delete" ? "Deleting..." : "Delete my account"}
            </button>
          </form>
        </Section>
        )}
        </div>
      </div>
    </MainLayout>
  );
}

export default Profile;
