import { useEffect, useState } from 'react';
import { Award, Check, Download, X } from 'lucide-react';
import { isStandaloneBrowser } from '../services/api';
import type { DigitalIntelligenceSummary, UserProfile, UserRole } from '../types/nexora';

interface ProfileModalProps {
  open: boolean;
  user: UserProfile;
  intelligence: DigitalIntelligenceSummary;
  onClose: () => void;
  onSaveProfile: (nickname: string, role: UserRole) => Promise<void>;
}

export function ProfileModal({
  open,
  user,
  intelligence,
  onClose,
  onSaveProfile,
}: ProfileModalProps) {
  const [nickname, setNickname] = useState(user.nickname);
  const [role, setRole] = useState<UserRole>(user.role);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (open) {
      setNickname(user.nickname);
      setRole(user.role);
      setError(null);
      setSavedNotice(false);
    }
  }, [open, user.nickname, user.role]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    if (nickname.trim().length < 2) {
      setError('Nickname must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await onSaveProfile(nickname.trim(), role);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DCD2DC] dark:border-[#3B3245]">
          <div>
            <h2
              id="profile-modal-title"
              className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]"
            >
              Scholar Profile & Digital Intelligence
            </h2>
            <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
              Anonymous Session Identity · Private records stay isolated to this profile
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#766C79] hover:text-[#28212C] dark:text-[#ABA0B2] dark:hover:text-[#F2ECF3] border border-transparent hover:border-[#DCD2DC] dark:hover:border-[#3B3245] rounded-sm transition-colors"
            aria-label="Close profile dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#28212C] dark:text-[#E9DDE8] mb-1.5">
                  Display Nickname
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={28}
                  className="w-full px-3 py-2 text-sm bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#F2ECF3] focus:outline-none focus:border-[#72516F] dark:focus:border-[#D99AB5]"
                  placeholder="Enter your nickname"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#28212C] dark:text-[#E9DDE8] mb-1.5">
                  Workspace Role
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['student', 'educator'] as UserRole[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setRole(option)}
                      className={`px-3 py-2 text-xs font-medium border rounded-sm capitalize transition-colors whitespace-nowrap ${
                        role === option
                          ? 'bg-[#72516F] text-white border-[#72516F]'
                          : 'bg-[#F8F5F8] dark:bg-[#17141D] text-[#28212C] dark:text-[#E9DDE8] border-[#DCD2DC] dark:border-[#3B3245] hover:border-[#72516F]'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
            )}
            {savedNotice && (
              <p className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" /> Profile updated successfully.
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>

          <div className="border-t border-[#DCD2DC] dark:border-[#3B3245] pt-5 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Earned Score Breakdown
              </h3>
              <span className="font-mono text-xs text-[#766C79] dark:text-[#ABA0B2]">
                Baseline: {intelligence.baselinePoints} pts · Earned: {intelligence.earnedPoints} pts
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'CyberShield', pts: intelligence.breakdown.cybershield },
                { label: 'StudentHub', pts: intelligence.breakdown.studenthub },
                { label: 'Arena Matches', pts: intelligence.breakdown.arena },
                { label: 'Daily Challenge', pts: intelligence.breakdown.daily },
                { label: 'Achievements', pts: intelligence.breakdown.achievements },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-3 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
                >
                  <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">{item.label}</div>
                  <div className="font-mono text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3] mt-1">
                    {item.pts}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#DCD2DC] dark:border-[#3B3245] pt-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
              Achievement Catalog
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {intelligence.achievements.map((badge) => {
                const unlocked = Boolean(badge.unlockedAt);
                return (
                  <div
                    key={badge.badgeKey}
                    className={`p-3 border rounded-sm transition-colors ${
                      unlocked
                        ? 'bg-[#EFE9EF] dark:bg-[#1F1A26] border-[#72516F] dark:border-[#D99AB5]/50'
                        : 'bg-[#F8F5F8] dark:bg-[#17141D] border-[#DCD2DC] dark:border-[#3B3245] opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Award
                          className={`w-4 h-4 shrink-0 ${
                            unlocked
                              ? 'text-[#72516F] dark:text-[#D99AB5]'
                              : 'text-[#766C79] dark:text-[#ABA0B2]'
                          }`}
                        />
                        <span className="text-sm font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                          {badge.title}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-[#72516F] dark:text-[#D99AB5] shrink-0">
                        +{badge.points}
                      </span>
                    </div>
                    <p className="text-xs text-[#766C79] dark:text-[#ABA0B2] mt-1.5 leading-relaxed">
                      {badge.description}
                    </p>
                    <div className="text-[11px] font-mono text-[#766C79] dark:text-[#ABA0B2] mt-2">
                      {unlocked
                        ? `Unlocked ${new Date(badge.unlockedAt!).toLocaleDateString()}`
                        : 'Locked'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {!isStandaloneBrowser() && (
            <div className="border-t border-[#DCD2DC] dark:border-[#3B3245] pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                  Export Full Project (.zip)
                </div>
                <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                  Includes standalone open-in-browser HTML plus full source, SQLite + WebSocket server, and README.md.
                </p>
              </div>
              <a
                href="/api/export-project"
                download="nexora-project.zip"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#72516F] text-[#72516F] dark:text-[#D99AB5] dark:border-[#D99AB5] hover:bg-[#72516F] hover:text-white dark:hover:bg-[#D99AB5] dark:hover:text-[#17141D] rounded-sm transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .zip</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
