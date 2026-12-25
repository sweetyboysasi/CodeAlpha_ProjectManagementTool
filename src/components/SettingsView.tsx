import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../lib/api';
import type { User } from '../types';
import { Avatar } from './Avatar';

interface SettingsViewProps {
  currentUser: User;
  onUserUpdated: (user: User) => void;
  onToast: (tone: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const COLOR_SWATCHES = ['#1D4ED8', '#0F766E', '#4338CA', '#B45309', '#BE123C', '#334155'];

export function SettingsView({ currentUser, onUserUpdated, onToast }: SettingsViewProps) {
  const [name, setName] = useState(currentUser.name);
  const [title, setTitle] = useState(currentUser.title);
  const [department, setDepartment] = useState(currentUser.department);
  const [bio, setBio] = useState(currentUser.bio);
  const [avatarColor, setAvatarColor] = useState(currentUser.avatarColor);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setName(currentUser.name);
    setTitle(currentUser.title);
    setDepartment(currentUser.department);
    setBio(currentUser.bio);
    setAvatarColor(currentUser.avatarColor);
  }, [currentUser]);

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      onToast('error', 'Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        title: title.trim(),
        department: department.trim(),
        bio: bio.trim(),
        avatarColor,
      });
      onUserUpdated(res.user);
      onToast('success', 'Profile updated');
    } catch (err) {
      onToast(
        'error',
        'Could not update profile',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      onToast('error', 'New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onToast('success', 'Password changed successfully');
    } catch (err) {
      onToast(
        'error',
        'Could not change password',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your profile details and account security preferences.
        </p>
      </div>

      {/* Profile section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
          <Avatar
            name={name || currentUser.name}
            avatarUrl={currentUser.avatarUrl}
            color={avatarColor}
            size="lg"
          />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Profile Information
            </h2>
            <p className="font-mono text-xs text-slate-500">{currentUser.email}</p>
          </div>
        </div>

        <form onSubmit={handleProfileSave} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                Full Name
              </label>
              <input
                id="set-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="set-title" className="mb-1.5 block text-sm font-medium text-slate-700">
                Job Title
              </label>
              <input
                id="set-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-dept" className="mb-1.5 block text-sm font-medium text-slate-700">
                Department
              </label>
              <input
                id="set-dept"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-slate-700">
                Fallback Avatar Color
              </span>
              <div className="flex h-10 items-center gap-2">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Set avatar color ${hex}`}
                    onClick={() => setAvatarColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`h-6 w-6 rounded-full transition-transform ${
                      avatarColor === hex ? 'scale-110 ring-2 ring-slate-900 ring-offset-2' : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="set-bio" className="mb-1.5 block text-sm font-medium text-slate-700">
              Bio
            </label>
            <textarea
              id="set-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share a brief note about your focus areas..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Password section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Change Password</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Use at least 8 characters with a mix of letters and numbers.
          </p>
        </div>

        <form onSubmit={handlePasswordSave} className="mt-5 space-y-4">
          <div>
            <label htmlFor="pw-current" className="mb-1.5 block text-sm font-medium text-slate-700">
              Current Password
            </label>
            <input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pw-new" className="mb-1.5 block text-sm font-medium text-slate-700">
                New Password
              </label>
              <input
                id="pw-new"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pw-confirm" className="mb-1.5 block text-sm font-medium text-slate-700">
                Confirm New Password
              </label>
              <input
                id="pw-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingPassword}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
