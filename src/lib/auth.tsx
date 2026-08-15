import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/**
 * This app has no backend — everything (trades, journal entries, settings)
 * is stored locally in the browser. Auth follows the same model: accounts
 * are stored in localStorage on this device. This is enough to gate the
 * app behind a real login/signup flow, but it is NOT secure multi-device
 * auth — passwords are stored client-side only, never sent anywhere.
 */

type StoredUser = {
  name: string;
  email: string;
  password: string;
};

export type AuthUser = {
  name: string;
  email: string;
};

/**
 * `kind` lets the UI choose an appropriate icon/tone for the banner without
 * ever needing the raw error — every message here is already a finished,
 * user-safe sentence. Never surface `error.message` from a caught exception
 * directly to the UI; translate it to one of these first.
 */
export type AuthErrorKind =
  | "validation"
  | "credentials"
  | "conflict"
  | "storage"
  | "session"
  | "server";

type Result = { ok: true } | { ok: false; error: string; kind: AuthErrorKind };

/**
 * Result of a local-device account lookup used by the "Forgot password"
 * flow. This app has no backend, so there is no email/token reset — this
 * only ever reports whether an account for that address exists in *this
 * browser's* storage, so the UI can give an honest, accurate answer.
 */
type RecoveryLookupResult =
  | { ok: true; found: true; name: string }
  | { ok: true; found: false }
  | { ok: false; error: string; kind: AuthErrorKind };

type Ctx = {
  user: AuthUser | null;
  hydrated: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  login: (email: string, password: string, remember?: boolean) => Result;
  signup: (name: string, email: string, password: string, remember?: boolean) => Result;
  logout: () => void;
  checkAccountOnThisDevice: (email: string) => RecoveryLookupResult;
};

const USERS_KEY = "njp_users_v1";
const SESSION_KEY = "njp_session_v1";

const AuthContext = createContext<Ctx | null>(null);

/** Marks a failure while reading/parsing account storage — distinct from "no such user". */
class StorageReadError extends Error {}

function loadUsers(): StoredUser[] {
  let raw: string | null;
  try {
    raw = localStorage.getItem(USERS_KEY);
  } catch {
    throw new StorageReadError("Local storage is unavailable.");
  }
  if (!raw) return [];
  try {
    return JSON.parse(raw) as StoredUser[];
  } catch {
    throw new StorageReadError("Stored account data is corrupted.");
  }
}

function saveUsers(users: StoredUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

/**
 * Session persistence honors "remember me": remembered sessions live in
 * localStorage (survive browser restarts), unremembered ones live in
 * sessionStorage (cleared when the tab closes). Both are checked on load.
 */
function persistSession(email: string, remember: boolean) {
  if (remember) {
    localStorage.setItem(SESSION_KEY, email);
    sessionStorage.removeItem(SESSION_KEY);
  } else {
    sessionStorage.setItem(SESSION_KEY, email);
    localStorage.removeItem(SESSION_KEY);
  }
}

function readSessionEmail(): string | null {
  return sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* best-effort cleanup only */
  }
}

/** Professional, user-safe copy for a storage-layer failure — never the raw exception. */
const STORAGE_ERROR_MESSAGE =
  "We couldn't reach your browser's local storage. Check that private browsing or storage permissions aren't blocking this site, then try again.";
const UNKNOWN_ERROR_MESSAGE = "Something went wrong on our end. Please try again.";

export type PasswordStrength = {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Very weak" | "Weak" | "Fair" | "Strong" | "Very strong";
};

/** Lightweight, local, heuristic password-strength estimate for UI feedback only. */
export function passwordStrength(password: string): PasswordStrength {
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const clamped = Math.min(4, Math.max(0, password ? score : 0)) as PasswordStrength["score"];
  const labels: PasswordStrength["label"][] = ["Very weak", "Weak", "Fair", "Strong", "Very strong"];
  return { score: clamped, label: labels[clamped] };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export { EMAIL_RE };

/**
 * `name@gmail.co`, `name@gmail.con`, `name@gmial.com` etc. all pass EMAIL_RE
 * — it only checks the *shape* of an email, not whether the domain is a real
 * one someone meant to type. That let obvious typos of the big providers
 * through as "valid", so an account could get created against an address the
 * user can never actually check. This maps common misspellings of popular
 * domains to the correct spelling; login/signup reject a match instead of
 * silently accepting it.
 */
const KNOWN_DOMAIN_FIXES: Record<string, string> = {
  "gmail.co": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.comm": "gmail.com",
  "gmail.om": "gmail.com",
  "gmail.vom": "gmail.com",
  "gmail.net": "gmail.com",
  "gmail.xom": "gmail.com",
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "yahoo.co": "yahoo.com",
  "yahoo.cm": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "yahoo.comm": "yahoo.com",
  "yaho.com": "yahoo.com",
  "outlook.co": "outlook.com",
  "outlook.cm": "outlook.com",
  "outlook.con": "outlook.com",
  "hotmail.co": "hotmail.com",
  "hotmail.cm": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "hotmial.com": "hotmail.com",
  "icloud.co": "icloud.com",
  "icloud.cm": "icloud.com",
  "icloud.con": "icloud.com",
  "aol.co": "aol.com",
  "aol.con": "aol.com",
};

/** Returns the corrected email if the domain is a known typo, otherwise null. */
export function suggestEmailFix(trimmedEmail: string): string | null {
  const at = trimmedEmail.lastIndexOf("@");
  if (at === -1) return null;
  const local = trimmedEmail.slice(0, at);
  const domain = trimmedEmail.slice(at + 1).toLowerCase();
  const fixedDomain = KNOWN_DOMAIN_FIXES[domain];
  return fixedDomain ? `${local}@${fixedDomain}` : null;
}

/** Shared email check for login/signup/recovery: shape (EMAIL_RE) plus known-typo domains. */
function emailValidationError(trimmedEmail: string): string | null {
  if (!EMAIL_RE.test(trimmedEmail)) return "Enter a valid email address.";
  const suggestion = suggestEmailFix(trimmedEmail);
  if (suggestion) return `That email address looks like a typo — did you mean ${suggestion}?`;
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const email = readSessionEmail();
      if (email) {
        const found = loadUsers().find(
          (u) => u.email.toLowerCase() === email.toLowerCase(),
        );
        if (found) {
          setUser({ name: found.name, email: found.email });
        } else {
          // A session pointed at an account that no longer exists (e.g.
          // storage was cleared or edited elsewhere). Not a validation
          // error — the user didn't do anything wrong — so it's surfaced
          // as a one-time notice rather than a form error.
          clearSession();
          setSessionNotice("Your session has expired. Please log in again.");
        }
      }
    } catch {
      clearSession();
      setSessionNotice("We couldn't restore your previous session. Please log in again.");
    }
    setHydrated(true);
  }, []);

  const clearSessionNotice = useCallback(() => setSessionNotice(null), []);

  const login = useCallback((email: string, password: string, remember = true): Result => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return { ok: false, error: "Enter your email address.", kind: "validation" };
    if (!password) return { ok: false, error: "Enter your password.", kind: "validation" };
    const emailError = emailValidationError(trimmedEmail);
    if (emailError) {
      return { ok: false, error: emailError, kind: "validation" };
    }

    let users: StoredUser[];
    try {
      users = loadUsers();
    } catch (e) {
      if (e instanceof StorageReadError) {
        return { ok: false, error: STORAGE_ERROR_MESSAGE, kind: "storage" };
      }
      return { ok: false, error: UNKNOWN_ERROR_MESSAGE, kind: "server" };
    }

    const found = users.find((u) => u.email.toLowerCase() === trimmedEmail.toLowerCase());
    if (!found || found.password !== password) {
      return { ok: false, error: "Incorrect email or password.", kind: "credentials" };
    }

    try {
      persistSession(found.email, remember);
    } catch {
      return { ok: false, error: STORAGE_ERROR_MESSAGE, kind: "storage" };
    }
    setUser({ name: found.name, email: found.email });
    return { ok: true };
  }, []);

  const signup = useCallback((name: string, email: string, password: string, remember = true): Result => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) return { ok: false, error: "Enter your name.", kind: "validation" };
    if (!trimmedEmail) return { ok: false, error: "Enter your email address.", kind: "validation" };
    const emailError = emailValidationError(trimmedEmail);
    if (emailError) {
      return { ok: false, error: emailError, kind: "validation" };
    }
    if (!password) return { ok: false, error: "Enter a password.", kind: "validation" };
    if (password.length < 6) {
      return { ok: false, error: "Password must be at least 6 characters.", kind: "validation" };
    }

    let users: StoredUser[];
    try {
      users = loadUsers();
    } catch (e) {
      if (e instanceof StorageReadError) {
        return { ok: false, error: STORAGE_ERROR_MESSAGE, kind: "storage" };
      }
      return { ok: false, error: UNKNOWN_ERROR_MESSAGE, kind: "server" };
    }

    if (users.some((u) => u.email.toLowerCase() === trimmedEmail.toLowerCase())) {
      return { ok: false, error: "An account with this email already exists.", kind: "conflict" };
    }

    const next: StoredUser = { name: trimmedName, email: trimmedEmail, password };
    try {
      saveUsers([...users, next]);
      persistSession(next.email, remember);
    } catch {
      return { ok: false, error: STORAGE_ERROR_MESSAGE, kind: "storage" };
    }
    setUser({ name: next.name, email: next.email });
    return { ok: true };
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  /**
   * Honest stand-in for a password-recovery request: there is no server to
   * send a reset link from, so this only checks whether an account for the
   * given email exists in this browser's storage and reports that back.
   * It never reveals or resets a password.
   */
  const checkAccountOnThisDevice = useCallback((email: string): RecoveryLookupResult => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return { ok: false, error: "Enter your email address.", kind: "validation" };
    const emailError = emailValidationError(trimmedEmail);
    if (emailError) {
      return { ok: false, error: emailError, kind: "validation" };
    }
    let users: StoredUser[];
    try {
      users = loadUsers();
    } catch (e) {
      if (e instanceof StorageReadError) {
        return { ok: false, error: STORAGE_ERROR_MESSAGE, kind: "storage" };
      }
      return { ok: false, error: UNKNOWN_ERROR_MESSAGE, kind: "server" };
    }
    const found = users.find((u) => u.email.toLowerCase() === trimmedEmail.toLowerCase());
    if (!found) return { ok: true, found: false };
    return { ok: true, found: true, name: found.name };
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      user,
      hydrated,
      sessionNotice,
      clearSessionNotice,
      login,
      signup,
      logout,
      checkAccountOnThisDevice,
    }),
    [user, hydrated, sessionNotice, clearSessionNotice, login, signup, logout, checkAccountOnThisDevice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
