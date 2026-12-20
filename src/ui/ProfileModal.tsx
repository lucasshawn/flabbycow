import { useState, type FormEvent } from 'react';
import { Cloud, CloudOff, LogOut, Mail, RefreshCw, User, X } from 'lucide-react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { isCloudEnabled, supabase } from '../cloud/supabaseClient';
import type { PlayerCareerStats } from '../state/types';

export type CloudSyncStatus = 'local-only' | 'idle' | 'syncing' | 'synced' | 'error';

export interface ProfileModalProps {
  user: SupabaseUser | null;
  syncStatus: CloudSyncStatus;
  stats: PlayerCareerStats;
  onSyncNow: () => Promise<void>;
  onClose: () => void;
}

/**
 * Guest-first Profile & Cloud Save Sync modal.
 * Supports Google OAuth, Email Magic Link, Sign Out, Career Dairy Telemetry, and graceful local-only fallback.
 */
export function ProfileModal({
  user,
  syncStatus,
  stats,
  onSyncNow,
  onClose,
}: ProfileModalProps) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const cloudEnabled = isCloudEnabled();

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) {
        setFeedback({ kind: 'err', text: error.message });
      }
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to sign in with Google.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleMagicLink = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !email.trim()) {
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) {
        setFeedback({ kind: 'err', text: error.message });
      } else {
        setFeedback({
          kind: 'ok',
          text: 'Magic link sent! Check your email inbox to finish signing in.',
        });
      }
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to send magic link.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) {
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setFeedback({ kind: 'err', text: error.message });
      } else {
        setFeedback({ kind: 'ok', text: 'Signed out. Progress remains saved locally.' });
      }
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to sign out.',
      });
    } finally {
      setBusy(false);
    }
  };

  const syncLabel =
    syncStatus === 'syncing'
      ? 'Syncing...'
      : syncStatus === 'synced'
        ? 'Synced to cloud'
        : syncStatus === 'error'
          ? 'Offline / sync pending'
          : 'Ready to sync';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Player Profile">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            <User size={19} />
            <span>Player Profile</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost icon-btn"
            onClick={onClose}
            aria-label="Close Profile"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="nerd-stats-card">
            <div className="nerd-stats-title">Career Dairy Telemetry</div>
            <div className="nerd-stats-grid">
              <div className="nerd-stat">
                <span className="nerd-stat-label">Runs / Cleared</span>
                <span className="nerd-stat-val">
                  {stats.gamesPlayed} / {stats.gamesCleared}
                </span>
              </div>
              <div className="nerd-stat">
                <span className="nerd-stat-label">Career Accuracy</span>
                <span className="nerd-stat-val">
                  {stats.totalTaps > 0
                    ? `${Math.round((stats.totalHits / stats.totalTaps) * 100)}%`
                    : '—'}
                </span>
              </div>
              <div className="nerd-stat">
                <span className="nerd-stat-label">Best Clicks / Min</span>
                <span className="nerd-stat-val">{stats.bestClicksPerMin}</span>
              </div>
              <div className="nerd-stat">
                <span className="nerd-stat-label">100% Accuracy Runs</span>
                <span className="nerd-stat-val">{stats.perfectAccuracyRuns}</span>
              </div>
            </div>
          </div>

          {!cloudEnabled ? (
            <div className="profile-box">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
                <CloudOff size={18} />
                <span>Guest Mode (Local-Only)</span>
              </div>
              <p className="info-note" style={{ margin: 0 }}>
                Your stages, Milk Bank, upgrades, and badges are automatically saved on this device.
              </p>
              <p className="info-note" style={{ margin: 0 }}>
                Cloud Sync is currently disabled because <code>VITE_SUPABASE_URL</code> and{' '}
                <code>VITE_SUPABASE_ANON_KEY</code> are not configured.
              </p>
            </div>
          ) : user ? (
            <>
              <div className="profile-box">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
                  <Cloud size={18} color="#16a34a" />
                  <span>Signed In</span>
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                  {(user.user_metadata?.full_name as string | undefined) || user.email || 'Farmer'}
                </div>
                {user.email && (
                  <div className="info-note">{user.email}</div>
                )}
                <div className="info-note">
                  Cloud Sync Status: <strong>{syncLabel}</strong>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || syncStatus === 'syncing'}
                onClick={() => void onSyncNow()}
              >
                <RefreshCw size={16} />
                <span>{syncStatus === 'syncing' ? 'Syncing...' : 'Sync Now'}</span>
              </button>

              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void handleSignOut()}
              >
                <LogOut size={16} />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <div className="profile-box">
                <div style={{ fontWeight: 800 }}>Playing as Guest</div>
                <p className="info-note" style={{ margin: 0 }}>
                  Your progress is saved locally. Sign in anytime to merge and back up your save to the cloud.
                </p>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void handleGoogleSignIn()}
              >
                <span>Sign in with Google</span>
              </button>

              <form onSubmit={(e) => void handleMagicLink(e)} className="profile-box">
                <label htmlFor="magic-email" style={{ fontWeight: 800, fontSize: '0.86rem' }}>
                  Or sign in with Email Magic Link
                </label>
                <input
                  id="magic-email"
                  type="email"
                  required
                  placeholder="farmer@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="text-input"
                />
                <button type="submit" className="btn btn-wood" disabled={busy || !email.trim()}>
                  <Mail size={16} />
                  <span>Send Magic Link</span>
                </button>
              </form>
            </>
          )}

          {feedback && (
            <div className={`status-banner ${feedback.kind === 'err' ? 'error' : ''}`}>
              {feedback.text}
            </div>
          )}

          <div className="publisher-credit">
            Published by{' '}
            <a href="https://powerhousepnw.com/" target="_blank" rel="noopener noreferrer">
              powerhousepnw
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
