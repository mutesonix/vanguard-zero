import React from 'react';
import {
  BatteryCharging,
  Camera,
  Globe,
  LogOut,
  Monitor,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundEngine } from '../engine/sound';
import { LANGUAGE_OPTIONS, translate } from '../i18n/translations';
import type {
  CameraMode,
  GraphicsQuality,
  PlayerSaveData,
  RenderStyle,
} from '../types/game';

export interface SettingsModalProps {
  saveData: PlayerSaveData;
  onUpdateSave: (next: PlayerSaveData) => void;
  onClose: () => void;
  inCombat?: boolean;
  isAdmin?: boolean;
  onRetreatToBase?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  saveData,
  onUpdateSave,
  onClose,
  inCombat = false,
  isAdmin = false,
  onRetreatToBase,
}) => {
  const lang = saveData.language ?? 'en';
  const renderStyle: RenderStyle = saveData.renderStyle ?? 'pixel';
  const cameraMode: CameraMode = saveData.cameraMode ?? 'tactical';
  const graphicsQuality: GraphicsQuality = saveData.graphicsQuality ?? 'high';

  const updateField = <K extends keyof PlayerSaveData>(key: K, value: PlayerSaveData[K]) => {
    soundEngine.playUiClick();
    onUpdateSave({
      ...saveData,
      [key]: value,
    });
  };

  return (
    <div
      className="vz-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#070a09]/82 backdrop-blur-md p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.playUiClick();
          onClose();
        }
      }}
    >
      <div className="vz-modal-pop w-full max-w-[380px] cod-glass-dark rounded-[3px] border border-white/15 overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.88)]">
        {/* Top chartreuse accent */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#c9df42] via-[#c9df42]/50 to-transparent" />

        {/* Header */}
        <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-[#0d1113]/90">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#c9df42] shrink-0" />
            <h2 className="font-display-tac text-[18px] font-extrabold tracking-[0.14em] text-white uppercase leading-none">
              {inCombat ? translate(lang, 'settings_paused') : translate(lang, 'settings_title')}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            aria-label="Close settings"
            className="vz-press w-7 h-7 rounded-[2px] bg-white/8 hover:bg-white/15 border border-white/12 flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Settings Controls */}
        <div className="p-3.5 flex flex-col gap-3">
          {/* Language Selector */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tac text-[10.5px] font-bold uppercase tracking-wider text-white/75 flex items-center gap-1.5 shrink-0">
              <Globe className="w-3.5 h-3.5 text-[#c9df42]" />
              {translate(lang, 'settings_language')}
            </span>
            <div className="grid grid-cols-4 gap-1 p-0.5 rounded-[3px] bg-black/55 border border-white/12 min-w-[184px]">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => updateField('language', opt.code)}
                  className={[
                    'vz-press py-1.5 px-1 rounded-[2px] font-mono-tac text-[10px] font-extrabold cursor-pointer transition-colors whitespace-nowrap',
                    lang === opt.code
                      ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                      : 'text-white/55 hover:text-white/85',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Audio SFX */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tac text-[10.5px] font-bold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
              {saveData.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#c9df42]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-white/45" />
              )}
              {translate(lang, 'settings_audio')}
            </span>
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[3px] bg-black/55 border border-white/12 min-w-[152px]">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  updateField('soundEnabled', true);
                }}
                className={[
                  'vz-press py-1.5 px-2 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase cursor-pointer transition-colors',
                  saveData.soundEnabled
                    ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                    : 'text-white/55 hover:text-white/85',
                ].join(' ')}
              >
                {translate(lang, 'settings_on')}
              </button>
              <button
                type="button"
                onClick={() => updateField('soundEnabled', false)}
                className={[
                  'vz-press py-1.5 px-2 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase cursor-pointer transition-colors',
                  !saveData.soundEnabled
                    ? 'bg-white/20 text-white'
                    : 'text-white/55 hover:text-white/85',
                ].join(' ')}
              >
                {translate(lang, 'settings_off')}
              </button>
            </div>
          </div>

          {/* Visual Render Style (Admin mutesonix only) */}
          {isAdmin && (
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tac text-[10.5px] font-bold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#c9df42]" />
                {translate(lang, 'settings_visual')}
              </span>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[3px] bg-black/55 border border-white/12 min-w-[152px]">
                <button
                  type="button"
                  onClick={() => updateField('renderStyle', 'pixel')}
                  className={[
                    'vz-press py-1.5 px-1.5 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase cursor-pointer transition-colors whitespace-nowrap',
                    renderStyle === 'pixel'
                      ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                      : 'text-white/55 hover:text-white/85',
                  ].join(' ')}
                >
                  {translate(lang, 'settings_pixel')}
                </button>
                <button
                  type="button"
                  onClick={() => updateField('renderStyle', 'hd3d')}
                  className={[
                    'vz-press py-1.5 px-1.5 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase cursor-pointer transition-colors whitespace-nowrap',
                    renderStyle === 'hd3d'
                      ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                      : 'text-white/55 hover:text-white/85',
                  ].join(' ')}
                >
                  {translate(lang, 'settings_hd3d')}
                </button>
              </div>
            </div>
          )}

          {/* Graphics Quality / Battery Saver */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tac text-[10.5px] font-bold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
              {graphicsQuality === 'low' ? (
                <BatteryCharging className="w-3.5 h-3.5 text-[#5eead4]" />
              ) : (
                <Monitor className="w-3.5 h-3.5 text-[#c9df42]" />
              )}
              {translate(lang, 'settings_graphics')}
            </span>
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[3px] bg-black/55 border border-white/12 min-w-[152px]">
              <button
                type="button"
                onClick={() => updateField('graphicsQuality', 'high')}
                className={[
                  'vz-press py-1.5 px-1.5 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase cursor-pointer transition-colors whitespace-nowrap',
                  graphicsQuality === 'high'
                    ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                    : 'text-white/55 hover:text-white/85',
                ].join(' ')}
              >
                {translate(lang, 'settings_high')}
              </button>
              <button
                type="button"
                onClick={() => updateField('graphicsQuality', 'low')}
                className={[
                  'vz-press py-1.5 px-1.5 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase cursor-pointer transition-colors whitespace-nowrap',
                  graphicsQuality === 'low'
                    ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                    : 'text-white/55 hover:text-white/85',
                ].join(' ')}
              >
                {translate(lang, 'settings_low')}
              </button>
            </div>
          </div>

          {/* Camera Mode */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tac text-[10.5px] font-bold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-[#c9df42]" />
              {translate(lang, 'settings_camera')}
            </span>
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[3px] bg-black/55 border border-white/12 min-w-[152px]">
              <button
                type="button"
                onClick={() => updateField('cameraMode', 'archero')}
                className={[
                  'vz-press py-1.5 px-1.5 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase cursor-pointer transition-colors whitespace-nowrap',
                  cameraMode === 'archero'
                    ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                    : 'text-white/55 hover:text-white/85',
                ].join(' ')}
              >
                {translate(lang, 'settings_archero')}
              </button>
              <button
                type="button"
                onClick={() => updateField('cameraMode', 'tactical')}
                className={[
                  'vz-press py-1.5 px-1.5 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase cursor-pointer transition-colors whitespace-nowrap',
                  cameraMode === 'tactical'
                    ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                    : 'text-white/55 hover:text-white/85',
                ].join(' ')}
              >
                {translate(lang, 'settings_tactical')}
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 flex items-center gap-2">
          {inCombat && onRetreatToBase && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                onClose();
                onRetreatToBase();
              }}
              className="vz-press flex-1 h-10 px-3 rounded-[2px] border border-[#d94c3d]/55 bg-[#d94c3d]/20 hover:bg-[#d94c3d]/32 text-[#ffb4ac] font-display-tac text-[13px] font-extrabold tracking-[0.12em] uppercase flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{translate(lang, 'settings_rtb')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            className="vz-btn-sheen vz-press flex-1 h-10 px-3 rounded-[2px] bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[14px] font-extrabold tracking-[0.14em] uppercase cursor-pointer"
          >
            {inCombat ? translate(lang, 'settings_resume') : translate(lang, 'settings_done')}
          </button>
        </div>
      </div>
    </div>
  );
};
