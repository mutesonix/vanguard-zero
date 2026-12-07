import React, { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Radio,
  ShieldCheck,
  Terminal,
  User,
  X,
} from 'lucide-react';

export interface TacticalTerminalAuthProps {
  mode?: 'fullscreen' | 'bindModal';
  loading?: boolean;
  error?: string | null;
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (username: string, password: string) => Promise<void>;
  onGuestContinue?: () => void;
  onClose?: () => void;
}

type AuthTab = 'login' | 'register';

export const TacticalTerminalAuth: React.FC<TacticalTerminalAuthProps> = ({
  mode = 'fullscreen',
  loading = false,
  error = null,
  onLogin,
  onRegister,
  onGuestContinue,
  onClose,
}) => {
  const [tab, setTab] = useState<AuthTab>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const displayedError = localError || error;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const trimmedUser = username.trim();
    if (trimmedUser.length < 3 || trimmedUser.length > 24) {
      setLocalError('CALLSIGN MUST BE 3–24 CHARACTERS (LETTERS, NUMBERS, _ OR -).');
      return;
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(trimmedUser)) {
      setLocalError('CALLSIGN MAY ONLY CONTAIN A-Z, 0-9, UNDERSCORE OR HYPHEN.');
      return;
    }
    if (password.length < 6) {
      setLocalError('ACCESS PASSPHRASE MUST BE AT LEAST 6 CHARACTERS.');
      return;
    }

    try {
      if (tab === 'login') {
        await onLogin(trimmedUser, password);
      } else {
        await onRegister(trimmedUser, password);
      }
    } catch {
      // Parent handles API error state via `error` prop
    }
  };

  const terminalCard = (
    <div className="w-full max-w-[410px] tac-panel tac-corner rounded-[2px] border border-[#3e484c] overflow-hidden shadow-2xl">
      {/* Terminal Top Header */}
      <div className="px-4 py-3.5 bg-[#15191b] border-b border-[#2f383b] tac-grid-bg relative">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#6ea86e]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span className="font-mono-tac text-[9.5px] font-bold tracking-[0.2em] uppercase">
              SEC-LINK // ENCRYPTED
            </span>
          </div>

          {mode === 'bindModal' && onClose ? (
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              aria-label="Close uplink terminal"
              className="p-1 bg-[#22282b] hover:bg-[#2c3438] border border-[#3f494d] text-[#d6d3c9] rounded-[2px] cursor-pointer disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <span className="font-mono-tac text-[9px] text-[#7c8581] tracking-widest">
              BUILD 0.9.4
            </span>
          )}
        </div>

        <div className="mt-2 flex items-center gap-2.5">
          <div className="w-9 h-9 bg-[#22291d] border border-[#647547] rounded-[2px] flex items-center justify-center shrink-0">
            <Terminal className="w-5 h-5 text-[#cf9c3e]" />
          </div>
          <div className="min-w-0">
            <h1 className="font-mono-tac text-[15px] font-bold tracking-[0.12em] text-[#f0ede3] leading-tight uppercase">
              VANGUARD ZERO
            </h1>
            <p className="font-mono-tac text-[9.5px] tracking-[0.14em] text-[#cf9c3e] uppercase mt-0.5">
              {mode === 'bindModal'
                ? 'BIND LOCAL OPS TO CLOUD PROFILE'
                : 'TACTICAL UPLINK TERMINAL'}
            </p>
          </div>
        </div>
      </div>

      {/* Bind Notice */}
      {mode === 'bindModal' && (
        <div className="px-4 py-2 bg-[#1c231a] border-b border-[#3a4a35] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#7fd17f] shrink-0" />
          <p className="font-mono-tac text-[9.5px] text-[#b8cfb5] leading-snug">
            YOUR CURRENT LOCAL GEAR, CREDITS & WAVE RECORD WILL MERGE INTO YOUR CLOUD PROFILE.
          </p>
        </div>
      )}

      {/* Mode Tabs */}
      <div className="grid grid-cols-2 bg-[#101415] border-b border-[#2b3336]">
        <button
          type="button"
          onClick={() => {
            setTab('login');
            setLocalError(null);
          }}
          disabled={loading}
          className={[
            'py-2.5 font-mono-tac text-[11px] font-bold tracking-widest uppercase transition-colors cursor-pointer border-b-2',
            tab === 'login'
              ? 'text-[#f2cd80] bg-[#1a1f21] border-[#cf9c3e]'
              : 'text-[#7a837f] hover:text-[#b7bdb8] border-transparent',
          ].join(' ')}
        >
          SIGN IN
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('register');
            setLocalError(null);
          }}
          disabled={loading}
          className={[
            'py-2.5 font-mono-tac text-[11px] font-bold tracking-widest uppercase transition-colors cursor-pointer border-b-2',
            tab === 'register'
              ? 'text-[#f2cd80] bg-[#1a1f21] border-[#cf9c3e]'
              : 'text-[#7a837f] hover:text-[#b7bdb8] border-transparent',
          ].join(' ')}
        >
          ENLIST (REGISTER)
        </button>
      </div>

      {/* Auth Form */}
      <form onSubmit={handleSubmit} className="p-4 bg-[#14181a] flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="vz-callsign"
            className="font-mono-tac text-[9.5px] font-bold tracking-widest text-[#9aa39e] uppercase"
          >
            OPERATOR CALLSIGN
          </label>
          <div className="relative flex items-center">
            <User className="w-4 h-4 text-[#6d7774] absolute left-2.5 pointer-events-none" />
            <input
              id="vz-callsign"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="e.g. GHOST_07"
              autoComplete="username"
              maxLength={24}
              disabled={loading}
              className="w-full pl-9 pr-3 py-2.5 bg-[#0e1213] border border-[#343d40] focus:border-[#cf9c3e] rounded-[2px] font-mono-tac text-[13px] text-[#ece9df] placeholder:text-[#4e5754] focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="vz-passphrase"
            className="font-mono-tac text-[9.5px] font-bold tracking-widest text-[#9aa39e] uppercase"
          >
            ACCESS PASSPHRASE
          </label>
          <div className="relative flex items-center">
            <Lock className="w-4 h-4 text-[#6d7774] absolute left-2.5 pointer-events-none" />
            <input
              id="vz-passphrase"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="MIN 6 CHARACTERS"
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              disabled={loading}
              className="w-full pl-9 pr-10 py-2.5 bg-[#0e1213] border border-[#343d40] focus:border-[#cf9c3e] rounded-[2px] font-mono-tac text-[13px] text-[#ece9df] placeholder:text-[#4e5754] focus:outline-none disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide passphrase' : 'Show passphrase'}
              className="absolute right-2 p-1 text-[#7a837f] hover:text-[#d6d3c9] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Inline Error Readout */}
        {displayedError && (
          <div
            role="alert"
            className="p-2.5 bg-[#2d1614] border border-[#b84b39] rounded-[2px] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-[#eb7d6a] shrink-0 mt-0.5" />
            <span className="font-mono-tac text-[10px] text-[#f2a094] leading-snug tracking-wide">
              ERR // {displayedError}
            </span>
          </div>
        )}

        {/* Primary Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-[#56633d] hover:bg-[#667549] disabled:opacity-55 border border-[#8ca065] text-[#f3f0e6] font-mono-tac text-[12px] font-bold tracking-[0.14em] uppercase rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {tab === 'login' ? 'AUTHENTICATING UPLINK...' : 'ENLISTING OPERATOR...'}
            </>
          ) : tab === 'login' ? (
            'ESTABLISH CLOUD UPLINK'
          ) : (
            'ENLIST & SYNC PROFILE'
          )}
        </button>

        {/* Fullscreen Guest Fallback */}
        {mode === 'fullscreen' && onGuestContinue && (
          <>
            <div className="flex items-center gap-2.5 my-0.5">
              <div className="flex-1 h-px bg-[#2a3134]" />
              <span className="font-mono-tac text-[9px] tracking-widest text-[#68726f]">
                OFFLINE FALLBACK
              </span>
              <div className="flex-1 h-px bg-[#2a3134]" />
            </div>

            <button
              type="button"
              onClick={onGuestContinue}
              disabled={loading}
              className="w-full py-2.5 px-3 bg-[#1c2123] hover:bg-[#252c2f] disabled:opacity-50 border border-[#455054] text-[#d6d3c9] font-mono-tac text-[11px] font-bold tracking-[0.12em] uppercase rounded-[2px] cursor-pointer transition-colors"
            >
              CONTINUE AS GUEST (LOCAL OPS)
            </button>
            <p className="font-mono-tac text-[8.5px] text-center text-[#6e7774] tracking-wider">
              LOCAL PROGRESS CAN BE BOUND TO A CLOUD CALLSIGN AT ANY TIME FROM BASE CAMP.
            </p>
          </>
        )}
      </form>
    </div>
  );

  if (mode === 'bindModal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090a]/88 backdrop-blur-[2px] p-3"
        role="dialog"
        aria-modal="true"
        aria-label="Bind Cloud Account"
      >
        {terminalCard}
      </div>
    );
  }

  return (
    <div className="w-full max-w-[480px] h-full mx-auto flex flex-col items-center justify-center px-4 py-6 bg-[#0d1011] tac-grid-bg tac-scanlines relative overflow-y-auto tac-scroll">
      <div className="w-full flex flex-col items-center">
        <div className="mb-4 text-center">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#181e1a] border border-[#3e4e3a] rounded-[1px] mb-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#6ea86e]" />
            <span className="font-mono-tac text-[9px] font-bold tracking-[0.2em] text-[#95ba95] uppercase">
              OPERATION: ASHEN HIVE
            </span>
          </div>
          <p className="font-mono-tac text-[10px] tracking-widest text-[#7d8682]">
            SECTOR 09 // TACTICAL DEFENSE NETWORK
          </p>
        </div>

        {terminalCard}
      </div>
    </div>
  );
};
