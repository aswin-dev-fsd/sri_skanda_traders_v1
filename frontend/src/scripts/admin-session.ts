/**
 * Admin sign-in shared by every /admin page. The page's own content stays hidden until the
 * session is confirmed; page scripts wait for `signedIn`. If the session ends mid-task (a 401),
 * `askToSignInAgain()` shows the sign-in form over the page without losing unsaved work.
 */
import { ApiError, apiRequest } from '@/lib/api';

export interface AdminUser {
  username: string;
  name: string;
}

const signin = document.querySelector<HTMLElement>('[data-admin-signin]')!;
const login = document.querySelector<HTMLFormElement>('[data-login]')!;
const content = document.querySelector<HTMLElement>('[data-admin-content]')!;
const nav = document.querySelector<HTMLElement>('[data-admin-nav]')!;
const userBox = document.querySelector<HTMLElement>('[data-admin-user]')!;
const signout = userBox.querySelector<HTMLButtonElement>('[data-signout]')!;
const message = document.querySelector<HTMLElement>('[data-message]')!;

export function report(text: string, error = false) {
  message.textContent = text;
  message.classList.toggle('is-error', error);
}

let markReady: (user: AdminUser) => void;
/** Resolves once someone is signed in. */
export const signedIn = new Promise<AdminUser>((resolve) => { markReady = resolve; });

let mayLeave = () => true;
/** Lets a page with unsaved changes ask before signing out. */
export function confirmBeforeSignOut(check: () => boolean) {
  mayLeave = check;
}

function show(user: AdminUser) {
  signin.hidden = true;
  content.hidden = false;
  nav.hidden = false;
  userBox.hidden = false;
  userBox.querySelector('[data-admin-name]')!.textContent = user.name;
  markReady(user);
}

function showSignIn() {
  content.hidden = true;
  nav.hidden = true;
  userBox.hidden = true;
  signin.hidden = false;
  login.querySelector('input')!.focus();
}

/** For a 401 mid-task: sign in again, then carry on where you were. */
export function askToSignInAgain() {
  showSignIn();
  report('Your session ended. Sign in again to carry on; your changes are still here.', true);
}

/** Treats a 401 as "sign in again"; returns true if it did. */
export function handleSignedOut(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 401) return false;
  askToSignInAgain();
  return true;
}

login.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = login.querySelector('button')!;
  button.disabled = true;
  report('Signing in…');
  try {
    const { user } = await apiRequest<{ user: AdminUser }>('admin', 'signin', Object.fromEntries(new FormData(login)));
    login.reset();
    report('');
    show(user);
  } catch (error) {
    report(error instanceof Error ? error.message : 'Try again in a moment.', true);
  } finally {
    button.disabled = false;
  }
});

signout.addEventListener('click', async () => {
  if (!mayLeave()) return;
  signout.disabled = true;
  try {
    await apiRequest('admin', 'signout', {});
    location.assign('/admin');
  } catch (error) {
    report(error instanceof Error ? error.message : 'Try again in a moment.', true);
    signout.disabled = false;
  }
});

apiRequest<{ user: AdminUser | null }>('admin', 'session')
  .then(({ user }) => (user ? show(user) : showSignIn()))
  .catch((error) => {
    showSignIn();
    report(error instanceof Error ? error.message : 'Try again in a moment.', true);
  });
