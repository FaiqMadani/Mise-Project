import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Cloud, CloudOff, LogOut, RefreshCw, Upload, X } from 'lucide-react';

interface SyncPopoverProps {
  user: User | null;
  syncing: boolean;
  syncMessage: string;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onImportLocalToCloud: () => Promise<void>;
  onRefreshCloud: () => Promise<void>;
}

export function SyncPopover({
  user,
  syncing,
  syncMessage,
  onSignIn,
  onSignOut,
  onImportLocalToCloud,
  onRefreshCloud,
}: SyncPopoverProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={user ? 'Cloud sync account' : 'Sign in to sync'}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DFE4E0] hover:bg-[#EFF2EF] rounded-lg text-[#4A544E] hover:text-[#141816] transition-colors whitespace-nowrap cursor-pointer"
      >
        {user ? (
          <>
            <Cloud className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
            <span className="max-w-[110px] truncate">
              {user.displayName?.split(' ')[0] || 'Synced'}
            </span>
          </>
        ) : (
          <>
            <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sync</span>
          </>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 bg-white border border-[#DFE4E0] rounded-xl shadow-lg z-40 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#141816]">
                {user ? 'Cloud sync active' : 'Local workspace'}
              </h3>
              <p className="text-xs text-[#67726B] mt-0.5 leading-relaxed">
                {user
                  ? user.email || 'Signed in with Google'
                  : 'Changes are saved in this browser. Sign in with Google to sync across devices.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close sync panel"
              className="p-1 text-[#67726B] hover:text-[#141816] rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {syncMessage && (
            <p className="text-xs text-[#166534] bg-[#E8F1EB] rounded-lg px-3 py-2">
              {syncMessage}
            </p>
          )}

          {user ? (
            <div className="space-y-1.5 pt-1 border-t border-[#EFF2EF]">
              <button
                type="button"
                disabled={syncing}
                onClick={onImportLocalToCloud}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#141816] hover:bg-[#EFF2EF] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                Save starter recipes to cloud
              </button>
              <button
                type="button"
                disabled={syncing}
                onClick={onRefreshCloud}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#141816] hover:bg-[#EFF2EF] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                Refresh from cloud
              </button>
              <button
                type="button"
                disabled={syncing}
                onClick={async () => {
                  await onSignOut();
                  setOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2]/60 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={syncing}
              onClick={async () => {
                await onSignIn();
                setOpen(false);
              }}
              className="w-full h-9 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              Sign in with Google
            </button>
          )}
        </div>
      )}
    </div>
  );
}
