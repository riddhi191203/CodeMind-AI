import { useContext, useEffect, useState } from "react";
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

function Section({ title, description, children }) {
  return (
    <section className="panel grid gap-6 p-6 lg:grid-cols-[240px_1fr]">
      <div>
        <h2 className="font-semibold text-white">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-slate-400">{description}</p>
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
      <PageHeader title="Settings" subtitle="Manage your profile, password and account." />

      <div className="space-y-5">
        <Section title="Profile" description={`Signed in as ${email}`}>
          <form onSubmit={saveProfile} className="space-y-4">
            {profileFields.map(([key, label, limit]) => (
              <label key={key} className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-300">{label}</span>
                <input value={form[key]} maxLength={limit} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} className="field" />
              </label>
            ))}
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-300">Bio</span>
              <textarea rows={4} maxLength={500} value={form.bio} onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))} className="field resize-none" />
            </label>
            <button type="submit" disabled={busy === "profile"} className="btn btn-primary">
              {busy === "profile" ? "Saving..." : "Save changes"}
            </button>
          </form>
        </Section>

        <Section title="Usage" description="AI requests and code runs are per day and reset at midnight UTC.">
          <UsageSummary />
        </Section>

        <Section title="Code editor" description="How code looks in this browser.">
          <EditorSettings />
        </Section>

        <Section title="Password" description="Changing it signs you out on every other device.">
          <form onSubmit={changePassword} className="space-y-4">
            <PasswordInput label="Current password" autoComplete="current-password" value={passwords.currentPassword} onChange={update("currentPassword")} />
            <PasswordInput label="New password" autoComplete="new-password" value={passwords.newPassword} onChange={update("newPassword")} showRules />
            <button type="submit" disabled={busy === "password" || !isStrongPassword(passwords.newPassword)} className="btn btn-primary">
              {busy === "password" ? "Updating..." : "Update password"}
            </button>
          </form>
        </Section>

        <Section title="Delete account" description="Permanently removes your account, reports, snippets, projects and shared links. This cannot be undone.">
          <form onSubmit={deleteAccount} className="space-y-4">
            <PasswordInput label="Confirm with your password" autoComplete="current-password" value={deletePassword} onChange={setDeletePassword} />
            <button type="submit" disabled={busy === "delete" || !deletePassword} className="btn btn-danger">
              {busy === "delete" ? "Deleting..." : "Delete my account"}
            </button>
          </form>
        </Section>
      </div>
    </MainLayout>
  );
}

export default Profile;
