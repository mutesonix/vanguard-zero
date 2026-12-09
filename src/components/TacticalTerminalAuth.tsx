import React, { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Radio,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { LobbyBackdrop3D } from './LobbyBackdrop3D';
import { LANGUAGE_OPTIONS, translate } from '../i18n/translations';
import type { LanguageCode } from '../types/game';

export interface TacticalTerminalAuthProps {
  mode?: 'fullscreen' | 'bindModal';
  loading?: boolean;
  error?: string | null;
  language?: LanguageCode;
  onChangeLanguage?: (lang: LanguageCode) => void;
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
  language = 'en',
  onChangeLanguage,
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
    <div className="w-full max-w-[420px] cod-glass-dark rounded-[2px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.72)] relative">
      {/* Subtle top olive-chartreuse hairline accent */}
      <div className="h-[2px] w-full bg-gradient-to-r from-[#c9df42] via-[#c9df42]/45 to-transparent" />

      {/* Card Header */}
      {mode === 'bindModal' ? (
        <div className="px-4 pt-3.5 pb-3 border-b border-white/12 relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 cod-olive-wash opacity-80" />
          <div className="relative flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#c9df42] shadow-[0_0_8px_rgba(201,223,66,0.8)]" />
                <span className="font-mono-tac text-[9.5px] tracking-[0.2em] text-white/55 uppercase">
                  TACTICAL OPERATIONS // CLOUD SYNC
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 flex-wrap">
                <h2 className="font-display-tac text-[26px] font-extrabold tracking-wider text-white leading-none uppercase">
                  {translate(language, 'auth_bind_title')}
                </h2>
                <span className="cod-tag-yellow px-1.5 py-[2px] text-[10px] rounded-[2px] leading-none uppercase">
                  UPLINK
                </span>
              </div>
              <p className="font-sans-tac italic text-[11px] text-white/55 mt-1 leading-snug">
                Link your local deployment record to an encrypted cloud callsign.
              </p>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                aria-label="Close uplink terminal"
                className="cod-pill w-8 h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 active:bg-white/15 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="px-4 py-2.5 border-b border-white/10 bg-black/25 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#c9df42] min-w-0">
            <Radio className="w-3.5 h-3.5 animate-pulse shrink-0" />
            <span className="font-mono-tac text-[9.5px] font-semibold tracking-[0.16em] uppercase truncate">
              SEC-LINK // ENCRYPTED
            </span>
          </div>
          {onChangeLanguage ? (
            <div className="flex items-center gap-0.5 p-0.5 rounded-[2px] bg-black/50 border border-white/12 shrink-0">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onChangeLanguage(opt.code)}
                    className={[
                      'px-1.5 py-1 rounded-[2px] font-mono-tac text-[9.5px] font-extrabold leading-none cursor-pointer transition-colors',
                      active
                        ? 'bg-[#c9df42] text-[#0c0f0a]'
                        : 'text-white/55 hover:text-white/85',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="font-mono-tac text-[9px] text-white/40 tracking-[0.18em] uppercase">
              BUILD 0.9.4
            </span>
          )}
        </div>
      )}

      {/* Bind Notice */}
      {mode === 'bindModal' && (
        <div className="px-4 py-2.5 bg-[#5e7330]/20 border-b border-[#c9df42]/25 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-[#c9df42] shrink-0 mt-0.5" />
          <p className="font-sans-tac italic text-[11px] text-[#dce8b0] leading-snug">
            Your current local gear, credits &amp; wave record will merge cleanly into your cloud profile.
          </p>
        </div>
      )}

      {/* Mode Tabs */}
      <div className="grid grid-cols-2 bg-black/30 border-b border-white/10">
        <button
          type="button"
          onClick={() => {
            setTab('login');
            setLocalError(null);
          }}
          disabled={loading}
          className={[
            'py-3 font-display-tac text-[14px] font-bold tracking-[0.12em] uppercase transition-all cursor-pointer border-b-2',
            tab === 'login'
              ? 'text-white bg-white/[0.04] border-[#c9df42]'
              : 'text-white/45 hover:text-white/80 border-transparent',
          ].join(' ')}
        >
          {translate(language, 'auth_sign_in')}
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('register');
            setLocalError(null);
          }}
          disabled={loading}
          className={[
            'py-3 font-display-tac text-[14px] font-bold tracking-[0.12em] uppercase transition-all cursor-pointer border-b-2',
            tab === 'register'
              ? 'text-white bg-white/[0.04] border-[#c9df42]'
              : 'text-white/45 hover:text-white/80 border-transparent',
          ].join(' ')}
        >
          {translate(language, 'auth_register')}
        </button>
      </div>

      {/* Auth Form */}
      <form onSubmit={handleSubmit} className="p-4 flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="vz-callsign"
            className="font-mono-tac text-[9.5px] font-semibold tracking-[0.18em] text-white/60 uppercase"
          >
            {translate(language, 'auth_username')}
          </label>
          <div className="relative flex items-center">
            <User className="w-4 h-4 text-white/40 absolute left-3 pointer-events-none" />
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
              className="w-full h-11 pl-9 pr-3 bg-black/45 border border-white/12 focus:border-[#c9df42] focus:ring-1 focus:ring-[#c9df42]/35 rounded-[2px] font-mono-tac text-[13px] text-white placeholder:text-white/30 focus:outline-none transition-colors disabled:opacity-60"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="vz-passphrase"
            className="font-mono-tac text-[9.5px] font-semibold tracking-[0.18em] text-white/60 uppercase"
          >
            {translate(language, 'auth_password')}
          </label>
          <div className="relative flex items-center">
            <Lock className="w-4 h-4 text-white/40 absolute left-3 pointer-events-none" />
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
              className="w-full h-11 pl-9 pr-10 bg-black/45 border border-white/12 focus:border-[#c9df42] focus:ring-1 focus:ring-[#c9df42]/35 rounded-[2px] font-mono-tac text-[13px] text-white placeholder:text-white/30 focus:outline-none transition-colors disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide passphrase' : 'Show passphrase'}
              className="absolute right-2 p-1.5 text-white/45 hover:text-white transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Inline Error Readout */}
        {displayedError && (
          <div
            role="alert"
            className="p-2.5 bg-[#361311]/80 border border-[#d94c3d]/50 border-l-2 border-l-[#eb6354] rounded-[2px] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-[#f07b6e] shrink-0 mt-0.5" />
            <span className="font-mono-tac text-[10px] text-[#f7b4ac] leading-snug tracking-wide break-words">
              ERR // {displayedError}
            </span>
          </div>
        )}

        {/* Primary Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 flex items-center justify-center gap-2 px-4 bg-[#c9df42] hover:bg-[#d7ed52] active:bg-[#b8ce35] disabled:opacity-55 text-[#0c100a] font-display-tac text-base font-extrabold tracking-widest uppercase rounded-[2px] shadow-[0_0_24px_rgba(201,223,66,0.22)] cursor-pointer disabled:cursor-not-allowed transition-colors"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {tab === 'login' ? 'AUTHENTICATING UPLINK...' : 'ENLISTING OPERATOR...'}
            </>
          ) : tab === 'login' ? (
            translate(language, 'auth_deploy')
          ) : (
            translate(language, 'auth_create')
          )}
        </button>

        {/* Fullscreen Guest Fallback */}
        {mode === 'fullscreen' && onGuestContinue && (
          <>
            <div className="flex items-center gap-3 my-0.5">
              <div className="flex-1 h-px bg-white/10" />
              <span className="font-mono-tac text-[9px] tracking-[0.2em] text-white/40 uppercase">
                OFFLINE FALLBACK
              </span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <button
              type="button"
              onClick={onGuestContinue}
              disabled={loading}
              className="w-full h-11 px-4 cod-pill hover:bg-white/10 active:bg-white/15 disabled:opacity-50 text-white/90 font-display-tac text-[14px] font-bold tracking-[0.12em] uppercase rounded-full cursor-pointer transition-colors"
            >
              {translate(language, 'auth_guest')}
            </button>
            <p className="font-sans-tac italic text-[10.5px] text-center text-white/45 leading-snug px-1">
              Local progress can be bound to a cloud callsign at any time from Base Camp.
            </p>
          </>
        )}
      </form>
    </div>
  );

  if (mode === 'bindModal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#060908]/80 backdrop-blur-md p-3.5 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="Bind Cloud Account"
      >
        {terminalCard}
      </div>
    );
  }

  return (
    <div className="w-full md:max-w-[480px] h-full mx-auto relative overflow-hidden bg-[#080b0a]">
      {/* Full-bleed live 3D outpost & operator silhouette backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <LobbyBackdrop3D mode="auth" className="w-full h-full" />
      </div>
      {/* Moody dark gradient scrim */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070a09]/50 via-[#080c0b]/60 to-[#060807]/90" />
      {/* Upper-left radial olive glow */}
      <div className="pointer-events-none absolute inset-0 cod-olive-wash" />

      {/* Scrollable Portrait Layout */}
      <div className="relative z-10 w-full h-full overflow-y-auto tac-scroll flex flex-col justify-center px-4 safe-pt safe-pb-lg">
        <div className="w-full max-w-[420px] mx-auto flex flex-col gap-4">
          {/* COD Editorial Title Lockup */}
          <div className="px-0.5">
            <div className="flex items-center gap-1.5 mb-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#c9df42] shadow-[0_0_8px_rgba(201,223,66,0.9)]" />
              <span className="font-mono-tac text-[10px] font-semibold tracking-[0.22em] text-white/65 uppercase">
                TACTICAL OPERATIONS // SEC-04
              </span>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display-tac text-4xl font-extrabold tracking-wider text-white leading-none uppercase drop-shadow-[0_2px_14px_rgba(0,0,0,0.6)]">
                VANGUARD ZERO
              </h1>
              <span className="cod-tag-yellow px-2 py-0.5 text-[10.5px] rounded-[2px] leading-none uppercase">
                CLOUD OPS
              </span>
            </div>

            <p className="font-sans-tac italic text-[12px] text-white/60 mt-1.5 leading-snug">
              Forward tactical defense network // Authenticate to synchronize armory &amp; combat telemetry.
            </p>
          </div>

          {terminalCard}
        </div>
      </div>
    </div>
  );
};
