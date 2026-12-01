import { net, loadServerData } from './server.js';

let $;
let enterGame;
let override;
let todayKey;
export function initAuth(d) {
  ({ $, enterGame, override, todayKey } = d);
}

export function readAuthError() {
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const msg = params.get('error_description') || hash.get('error_description');
  if (msg || params.has('error') || hash.has('error')) {
    history.replaceState(null, '', location.pathname + (override ? `?date=${todayKey}` : ''));
  }
  return msg || null;
}

let authMode = 'signin';
let authBusy = false;
export const authState = { recovering: false };

const AUTH_MODES = {
  signin: { msg: 'Sign in to play.', submit: 'Sign in', toggle: 'New here? Create an account', name: false, email: true, pass: true, forgot: true, passAuto: 'current-password' },
  signup: { msg: 'Create your account.', submit: 'Create account', toggle: 'Already have an account? Sign in', name: true, email: true, pass: true, forgot: false, passAuto: 'new-password' },
  reset: { msg: "Enter your email and we'll send a reset link.", submit: 'Send reset link', toggle: 'Back to sign in', name: false, email: true, pass: false, forgot: false, passAuto: 'current-password' },
  newpass: { msg: 'Choose a new password.', submit: 'Save password', toggle: null, name: false, email: false, pass: true, forgot: false, passAuto: 'new-password' },
};

function setLoginMsg(text, kind = '') {
  const el = $('loginMsg');
  el.textContent = text;
  el.className = kind ? `how ${kind}` : 'how';
}
export function setMode(mode, message, kind) {
  authMode = mode;
  const m = AUTH_MODES[mode];
  setLoginMsg(message ?? m.msg, kind);
  $('nameInput').hidden = !m.name;
  $('emailInput').hidden = !m.email;
  $('passInput').hidden = !m.pass;
  $('passInput').autocomplete = m.passAuto;
  $('authSubmit').textContent = m.submit;
  $('toggleMode').hidden = !m.toggle;
  if (m.toggle) $('toggleMode').textContent = m.toggle;
  $('forgotBtn').hidden = !m.forgot;
  $('authForm').hidden = false;
  $('authLinks').hidden = mode === 'newpass';
  $('loginNote').hidden = mode === 'newpass' || mode === 'reset';
  $('loginScreen').hidden = false;
}
export function showLoginMessage(text, kind) {
  setLoginMsg(text, kind);
  $('authForm').hidden = true;
  $('authLinks').hidden = true;
  $('loginNote').hidden = true;
  $('loginScreen').hidden = false;
}

export function friendlyAuthError(raw) {
  const msg = String(raw || '').replace(/\+/g, ' ');
  if (/invalid login credentials/i.test(msg)) return "That email and password don't match.";
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first. Check your inbox for the link.';
  if (/already (been )?registered/i.test(msg)) return 'That email already has an account. Try signing in.';
  if (/only email/i.test(msg)) return 'Only email and password sign-in is available.';
  if (/saving new user|valid email/i.test(msg)) return "That email address can't be used. Check it and try again.";
  if (/rate limit|too many|security purposes/i.test(msg)) return 'Too many tries. Wait a few minutes and try again.';
  if (/not authorized|error sending|smtp/i.test(msg)) return "We can't send emails yet. Tell whoever runs the game that email sending isn't set up.";
  if (/password/i.test(msg)) return msg;
  if (/invalid or has expired|otp_expired/i.test(msg)) return 'That link has expired. Request a new one.';
  return `Something went wrong: ${msg || 'unknown error'}`;
}

export async function enterAfterAuth() {
  await loadServerData();
  $('passInput').value = '';
  $('loginScreen').hidden = true;
  enterGame();
}

async function runAuth(mode, { email, password, name }) {
  const redirect = location.origin + location.pathname;
  if (mode === 'signin') {
    const { data, error } = await net.sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    net.session = data.session;
    await enterAfterAuth();
  } else if (mode === 'signup') {
    const { data, error } = await net.sb.auth.signUp({
      email,
      password,
      options: { data: { display_name: name }, emailRedirectTo: redirect },
    });
    if (error) throw error;
    if (data.session) {
      net.session = data.session;
      await enterAfterAuth();
    } else {
      $('passInput').value = '';
      setMode('signin', 'Almost there! We sent a confirmation link to your email. Click it, then sign in.', 'ok');
    }
  } else if (mode === 'reset') {
    const { error } = await net.sb.auth.resetPasswordForEmail(email, { redirectTo: redirect });
    if (error) throw error;
    setMode('signin', 'If that email has an account, a reset link is on its way.', 'ok');
  } else if (mode === 'newpass') {
    const { error } = await net.sb.auth.updateUser({ password });
    if (error) throw error;
    authState.recovering = false;
    await enterAfterAuth();
  }
}

export async function onAuthSubmit(e) {
  e.preventDefault();
  if (authBusy) return;
  const m = AUTH_MODES[authMode];
  const email = $('emailInput').value.trim().toLowerCase();
  const password = $('passInput').value;
  const name = $('nameInput').value.trim();
  if (m.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    setLoginMsg('Enter a valid email address.', 'err');
    return;
  }
  if (m.pass && password.length < 8) {
    setLoginMsg('Use a password with at least 8 characters.', 'err');
    return;
  }
  if (authMode === 'signup' && !name) {
    setLoginMsg('Pick a display name.', 'err');
    return;
  }
  authBusy = true;
  $('authSubmit').disabled = true;
  try {
    await runAuth(authMode, { email, password, name });
  } catch (err) {
    setLoginMsg(friendlyAuthError(err?.message), 'err');
  } finally {
    authBusy = false;
    $('authSubmit').disabled = false;
  }
}

export async function signOut() {
  try {
    await net.sb.auth.signOut();
  } catch {}
  location.reload();
}

export function onPasswordRecovery() {
  authState.recovering = true;
  setMode('newpass');
}
export const toggleMode = () => setMode(authMode === 'signin' ? 'signup' : 'signin');
