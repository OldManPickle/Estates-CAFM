import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Lock, 
  Shield, 
  AlertCircle, 
  KeyRound, 
  Sparkles
} from 'lucide-react';
import { loginWithPin, createAccountWithPin } from '../../firebase';
import { ManagedTeamMember } from '../../types';
import { DEFAULT_MANAGED_TEAM_MEMBERS } from '../../utils/userAuth';

interface GoogleSignInPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignInWithPin?: (selectedUser: string, pin: string) => Promise<void>;
  onCreatePin?: (selectedUser: string, pin: string) => Promise<void>;
  actionDescription?: string;
  isFullPage?: boolean;
  teamMembers?: ManagedTeamMember[];
  accessRevokedMessage?: string | null;
}

export const GoogleSignInPromptModal: React.FC<GoogleSignInPromptModalProps> = ({
  isOpen,
  onClose,
  onSignIn,
  onSignInWithPin,
  onCreatePin,
  actionDescription = 'make changes to the estates database',
  isFullPage = false,
  teamMembers,
  accessRevokedMessage,
}) => {
  const activeMembers = useMemo(
    () => (teamMembers !== undefined ? teamMembers : DEFAULT_MANAGED_TEAM_MEMBERS),
    [teamMembers]
  );

  const [selectedUser, setSelectedUser] = useState<string>(() => activeMembers[0]?.username || '');
  const [pin, setPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [isFirstTime, setIsFirstTime] = useState<boolean>(false);
  const [isSubmittingPin, setIsSubmittingPin] = useState<boolean>(false);
  const [isSubmittingGoogle, setIsSubmittingGoogle] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    if (activeMembers.length === 0) {
      setSelectedUser('');
      return;
    }
    if (!activeMembers.some((m) => m.username === selectedUser)) {
      setSelectedUser(activeMembers[0].username);
    }
  }, [activeMembers, selectedUser]);

  useEffect(() => {
    if (accessRevokedMessage) {
      setErrorMessage(accessRevokedMessage);
    }
  }, [accessRevokedMessage]);

  if (!isOpen) return null;

  const currentMemberName =
    activeMembers.find((m) => m.username === selectedUser)?.name || 'Team Member';

  const handlePinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const numericOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
    setPin(numericOnly);
    if (errorMessage) setErrorMessage(null);
  };

  const handleConfirmPinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const numericOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
    setConfirmPin(numericOnly);
    if (errorMessage) setErrorMessage(null);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (pin.length !== 6) {
      setErrorMessage('Please enter a full 6-digit numeric PIN.');
      return;
    }

    // In first-time setup mode, validate that the confirmation PIN matches
    if (isFirstTime) {
      if (confirmPin.length !== 6) {
        setErrorMessage('Please confirm your 6-digit numeric PIN.');
        return;
      }
      if (pin !== confirmPin) {
        setErrorMessage('PINs do not match. Please ensure both 6-digit entries are identical.');
        return;
      }
    }

    setIsSubmittingPin(true);
    setErrorMessage(null);

    try {
      if (isFirstTime) {
        // Create new account with PIN
        if (onCreatePin) {
          await onCreatePin(selectedUser, pin);
        } else {
          await createAccountWithPin(selectedUser, pin);
        }
      } else {
        // Existing user sign-in
        if (onSignInWithPin) {
          await onSignInWithPin(selectedUser, pin);
        } else {
          await loginWithPin(selectedUser, pin);
        }
      }

      setPin('');
      setConfirmPin('');
      onClose();
    } catch (err: unknown) {
      const errorObj = err as { code?: string; message?: string };
      const code = errorObj?.code || '';
      const msg = errorObj?.message || '';

      if (code === 'auth/user-not-found' || msg.includes('user-not-found')) {
        // If account not found during login, smoothly switch to first-time creation mode!
        setIsFirstTime(true);
        setConfirmPin('');
        setSuccessNotice(`No existing PIN found for ${currentMemberName}. Please confirm your new 6-digit PIN below.`);
      } else if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
        // If user already exists when attempting create, switch back to login mode
        setIsFirstTime(false);
        setErrorMessage(`An account already exists for ${currentMemberName}. Please enter your existing 6-digit PIN to sign in.`);
      } else if (code === 'auth/wrong-password' || code === 'auth/invalid-credential' || msg.includes('invalid-credential') || msg.includes('wrong-password')) {
        setErrorMessage(
          `Invalid PIN for ${currentMemberName}. Please verify your 6-digit PIN and try again — or if this is your first time signing in, click "First time signing in? Click here to create a new PIN" below.`
        );
      } else if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
        setErrorMessage('Too many failed attempts. Login is temporarily locked for security. Please wait a few minutes before trying again.');
      } else if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
        setErrorMessage('Firebase Email/Password provider is not yet enabled in the Firebase Console. Please enable Email/Password under Authentication > Sign-in method.');
      } else {
        setErrorMessage(msg || 'Authentication failed. Please verify your PIN and try again.');
      }
    } finally {
      setIsSubmittingPin(false);
    }
  };

  const handleGoogleSignInClick = async () => {
    setIsSubmittingGoogle(true);
    setErrorMessage(null);
    try {
      await onSignIn();
      onClose();
    } catch (err: unknown) {
      console.error('Google Admin Sign-in error:', err);
      const errorObj = err as { message?: string };
      setErrorMessage(errorObj?.message || 'Google Admin sign-in failed. Please try again.');
    } finally {
      setIsSubmittingGoogle(false);
    }
  };

  const toggleAuthMode = () => {
    setIsFirstTime((prev) => !prev);
    setErrorMessage(null);
    setSuccessNotice(null);
    setPin('');
    setConfirmPin('');
  };

  return (
    <div
      id={isFullPage ? 'login-gate-screen' : 'signin-prompt-modal'}
      className={
        isFullPage
          ? 'min-h-screen w-full bg-slate-100 flex flex-col items-center justify-center p-4 sm:p-6'
          : 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-fadeIn'
      }
    >
      <div
        className={`bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border-2 border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden animate-scaleUp text-slate-900 dark:text-slate-100 flex flex-col ${
          isFullPage ? '' : 'max-h-[92vh]'
        }`}
      >
        
        {/* Header */}
        <div className="bg-blue-900 text-white px-6 py-4 flex items-center justify-between border-b-4 border-blue-950 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/favicon.ico"
              alt="Estates CAFM"
              className="w-10 h-10 rounded-xl object-cover border border-blue-700 shadow-inner bg-white shrink-0"
            />
            <div>
              <span className="text-[10px] font-black tracking-widest text-blue-200 uppercase">
                Estates CAFM
              </span>
              <h2 className="text-base font-black tracking-tight text-white mt-0.5">
                {isFullPage ? 'Estates Portal Sign-In' : 'Authentication & Access Control'}
              </h2>
            </div>
          </div>
          {!isFullPage && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-blue-200 hover:text-white hover:bg-blue-800 rounded-lg transition cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 space-y-5 overflow-y-auto">

          {/* Context Notice */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
            <Lock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <span>
              {isFullPage
                ? 'Authentication is required. Sign in as a registered team member using your 6-digit PIN.'
                : `Sign in as a registered team member using your 6-digit PIN, or authenticate with Google for administrator access to ${actionDescription}.`}
            </span>
          </div>

          {/* First-Time Welcome Notice */}
          {successNotice && !errorMessage && (
            <div className="p-3.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl text-blue-900 dark:text-blue-200 text-xs flex items-start gap-2.5 animate-fadeIn">
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">
                {successNotice}
              </div>
            </div>
          )}

          {/* Error Message Area */}
          {errorMessage && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-xl text-rose-900 dark:text-rose-200 text-xs flex items-start gap-2.5 animate-fadeIn">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">
                {errorMessage}
              </div>
            </div>
          )}

          {/* SECTION 1: Team Member PIN Login & Setup */}
          <div className="p-5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/60 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center">
                  <KeyRound className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isFirstTime ? 'Create New Security PIN' : 'Team Member PIN Login'}
                </h3>
              </div>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                isFirstTime
                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                  : 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
              }`}>
                {isFirstTime ? 'First-Time Setup' : 'Standard User'}
              </span>
            </div>

            <form onSubmit={handlePinSubmit} className="space-y-3.5">
              {/* User Dropdown */}
              <div>
                <label 
                  htmlFor="pin-user-select" 
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Select Team Member
                </label>
                <div className="relative">
                  <select
                    id="pin-user-select"
                    value={selectedUser}
                    disabled={activeMembers.length === 0}
                    onChange={(e) => {
                      setSelectedUser(e.target.value);
                      setPin('');
                      setConfirmPin('');
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:outline-hidden disabled:opacity-60"
                  >
                    {activeMembers.length === 0 ? (
                      <option value="">No team members registered</option>
                    ) : (
                      activeMembers.map((member) => (
                        <option key={member.username} value={member.username}>
                          {member.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* First-Time Setup vs Sign-In Field(s) */}
              {isFirstTime ? (
                <>
                  {/* Create PIN Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label 
                        htmlFor="create-pin-input" 
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Create 6-Digit PIN
                      </label>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {pin.length}/6 digits
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        id="create-pin-input"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        pattern="[0-9]*"
                        autoComplete="new-password"
                        value={pin}
                        onChange={handlePinChange}
                        placeholder="Choose a 6-digit numeric PIN"
                        className="w-full px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:tracking-normal placeholder:font-sans focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                      />
                      <div className="absolute right-3 top-2.5 flex items-center gap-1">
                        {[0, 1, 2, 3, 4, 5].map((index) => (
                          <span
                            key={index}
                            className={`w-1.5 h-1.5 rounded-full transition-all ${
                              index < pin.length
                                ? 'bg-amber-500 scale-125'
                                : 'bg-slate-300 dark:bg-slate-600'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Confirm PIN Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label 
                        htmlFor="confirm-pin-input" 
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Confirm 6-Digit PIN
                      </label>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {confirmPin.length}/6 digits
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        id="confirm-pin-input"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        pattern="[0-9]*"
                        autoComplete="new-password"
                        value={confirmPin}
                        onChange={handleConfirmPinChange}
                        placeholder="Re-enter your 6-digit PIN"
                        className="w-full px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:tracking-normal placeholder:font-sans focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                      />
                      <div className="absolute right-3 top-2.5 flex items-center gap-1">
                        {[0, 1, 2, 3, 4, 5].map((index) => (
                          <span
                            key={index}
                            className={`w-1.5 h-1.5 rounded-full transition-all ${
                              index < confirmPin.length
                                ? 'bg-amber-500 scale-125'
                                : 'bg-slate-300 dark:bg-slate-600'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* Standard Enter PIN Input */
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label 
                      htmlFor="pin-password-input" 
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      6-Digit Security PIN
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {pin.length}/6 digits
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      id="pin-password-input"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      pattern="[0-9]*"
                      autoComplete="current-password"
                      value={pin}
                      onChange={handlePinChange}
                      placeholder="Enter 6-digit numeric PIN"
                      className="w-full px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:tracking-normal placeholder:font-sans focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                    />
                    <div className="absolute right-3 top-2.5 flex items-center gap-1">
                      {[0, 1, 2, 3, 4, 5].map((index) => (
                        <span
                          key={index}
                          className={`w-1.5 h-1.5 rounded-full transition-all ${
                            index < pin.length
                              ? 'bg-blue-600 scale-125'
                              : 'bg-slate-300 dark:bg-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={
                  !selectedUser ||
                  (isFirstTime
                    ? pin.length !== 6 || confirmPin.length !== 6 || isSubmittingPin
                    : pin.length !== 6 || isSubmittingPin)
                }
                className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                  selectedUser && (isFirstTime ? pin.length === 6 && confirmPin.length === 6 : pin.length === 6) && !isSubmittingPin
                    ? isFirstTime
                      ? 'bg-amber-600 hover:bg-amber-700 text-white active:scale-[0.99]'
                      : 'bg-blue-600 hover:bg-blue-700 text-white active:scale-[0.99]'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                }`}
              >
                {isSubmittingPin ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>{isFirstTime ? 'Creating PIN & Setting Up...' : 'Authenticating PIN...'}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>{isFirstTime ? 'Create PIN & Sign In' : 'Sign In with PIN'}</span>
                  </>
                )}
              </button>

              {/* Mode Toggle Link */}
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={toggleAuthMode}
                  className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 underline cursor-pointer"
                >
                  {isFirstTime
                    ? 'Already have an existing PIN? Click here to sign in'
                    : 'First time signing in? Click here to create a new PIN'}
                </button>
              </div>
            </form>
          </div>

          {/* Divider */}
          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
            <span className="bg-white dark:bg-slate-900 px-3 text-[10px] font-bold tracking-wider text-slate-400 uppercase shrink-0">
              OR ADMIN ACCESS
            </span>
            <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
          </div>

          {/* SECTION 2: Google Admin Sign-In */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-850 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Admin Sign-In
                </span>
              </div>
              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                Administrator
              </span>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sign in with your authorized Google Workspace account for full administrative capabilities, backup management, and audit logs.
            </p>

            <button
              type="button"
              onClick={handleGoogleSignInClick}
              disabled={isSubmittingGoogle}
              className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold tracking-wide transition shadow-xs cursor-pointer active:scale-[0.99]"
            >
              {isSubmittingGoogle ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white dark:border-slate-900/30 dark:border-t-slate-900 rounded-full animate-spin" />
                  <span>Connecting to Google...</span>
                </>
              ) : (
                <>
                  {/* Google G Icon */}
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Sign In with Google (Admin)</span>
                </>
              )}
            </button>
          </div>

          {/* Footer Action */}
          {isFullPage ? (
            <div className="pt-1 text-center text-[11px] font-medium text-slate-500">
              Protected Portal &bull; Authorized Estates Personnel Only
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
            >
              Continue in Read-Only Mode
            </button>
          )}
        </div>

      </div>
    </div>
  );
};

