import {Cloud, CloudOff, LogIn, LogOut, RefreshCw} from 'lucide-react';
import {User} from 'firebase/auth';

export type CloudSyncState =
  | 'signed_out'
  | 'connecting'
  | 'synced'
  | 'pending_offline'
  | 'error';

interface CloudSyncCardProps {
  user: User | null;
  authReady: boolean;
  syncState: CloudSyncState;
  lastSyncedAt: string | null;
  errorMessage: string;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  isSigningIn: boolean;
  isCatalogAdmin?: boolean;
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'Not synced yet';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not synced yet';
  return d.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function CloudSyncCard({
  user,
  authReady,
  syncState,
  lastSyncedAt,
  errorMessage,
  onSignIn,
  onSignOut,
  onSyncNow,
  isSigningIn,
  isCatalogAdmin = false,
}: CloudSyncCardProps) {
  const statusLabel = (() => {
    if (!authReady) return 'Checking account...';
    switch (syncState) {
      case 'signed_out':
        return 'Local only — Sign in to enable automatic cloud sync';
      case 'connecting':
        return 'Syncing with cloud...';
      case 'pending_offline':
        return 'Saved offline — Will auto-sync when online';
      case 'error':
        return errorMessage || 'Sync issue — Tap Sync Now to retry';
      case 'synced':
      default:
        return `Synced · ${formatSyncTime(lastSyncedAt)}`;
    }
  })();

  const isOfflinePending = syncState === 'pending_offline';

  return (
    <div className="rounded-2xl border border-[#E2E6DC] bg-white p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            {isOfflinePending ? (
              <CloudOff className="h-5 w-5 shrink-0 text-amber-700" />
            ) : (
              <Cloud className="h-5 w-5 shrink-0 text-[#1F5E3B]" />
            )}
            <h2 className="font-display text-lg font-bold text-[#18221B]">Automatic Cloud Sync</h2>
          </div>
          <p className="text-xs text-[#5B685E]">
            Keep prices, receipts, and customer balances synced across your phone and tablet—still works offline.
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1 text-xs text-[#5B685E]">
            {user && (
              <>
                <span className="break-all font-semibold text-[#18221B]">{user.email || user.displayName || 'Signed in'}</span>
                <span aria-hidden="true">·</span>
                <span className={isCatalogAdmin ? 'font-semibold text-[#1F5E3B]' : 'text-[#5B685E]'}>
                  {isCatalogAdmin ? 'Admin · can edit shared prices' : 'View-only · shared store prices'}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span
              className={
                syncState === 'error'
                  ? 'font-medium text-red-700'
                  : syncState === 'pending_offline'
                    ? 'font-medium text-amber-800'
                    : syncState === 'synced'
                      ? 'font-medium text-[#1F5E3B]'
                      : 'text-[#5B685E]'
              }
            >
              {statusLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!user ? (
            <button
              type="button"
              disabled={!authReady || isSigningIn}
              onClick={onSignIn}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1F5E3B] px-4 py-2 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#17472C] disabled:cursor-not-allowed disabled:bg-[#B8C4BA]"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" />
              <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={syncState === 'connecting'}
                onClick={onSyncNow}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DCE2D7] bg-white px-4 py-2 text-xs font-semibold whitespace-nowrap text-[#18221B] transition-colors hover:bg-[#EFF2EC] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 text-[#1F5E3B] ${syncState === 'connecting' ? 'animate-spin' : ''}`}
                />
                <span>Sync Now</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DCE2D7] bg-white px-4 py-2 text-xs font-semibold whitespace-nowrap text-[#5B685E] transition-colors hover:bg-[#EFF2EC] hover:text-[#18221B]"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span>Sign Out</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
