// Paste your own values here (Supabase dashboard). Use the publishable key only, never a secret key.
const SUPABASE_URL = 'https://gbckmnqgkaorldoedmss.supabase.co';
const SUPABASE_KEY = 'sb_publishable_jTEhgVL9iRA2CgsfV3pBrQ_VatlPneo';

const get = id => document.getElementById(id);
const dialog = get('auth-dialog'), form = get('auth-form'), msg = get('auth-msg');
const submit = get('auth-submit'), input = get('auth-input');
const providers = dialog.querySelectorAll('[data-provider]');
const home = location.origin + location.pathname;
const linkError = new URLSearchParams(location.hash.slice(1) || location.search).get('error_description');
let mode = 'in', email = '', db = null;  // email is set once a code has been sent

const showStep = () => {
    const up = mode === 'up';
    get('auth-title').textContent = up ? 'Create your account' : 'Log in to Note It';
    get('auth-help').textContent = email
        ? 'Enter the code we sent to ' + email
        : 'Enter your email below to receive a ' + (up ? 'sign-up' : 'login') + ' code.';
    Object.assign(input, email
        ? { type: 'text', inputMode: 'numeric', autocomplete: 'one-time-code', placeholder: 'Verification code' }
        : { type: 'email', inputMode: 'email', autocomplete: 'email', placeholder: 'Email address' });
    input.value = '';
    submit.textContent = email ? 'Verify code' : 'Send verification email';
    get('auth-switch').textContent = email ? 'Use a different email' : up ? 'Have an account? Log in' : 'Create an account';
};
const setMode = next => { mode = next; email = ''; msg.textContent = ''; showStep(); };
const open = next => { setMode(next); if (!dialog.open) dialog.showModal(); };

document.querySelectorAll('[data-auth]').forEach(b => b.addEventListener('click', () => open(b.dataset.auth)));
get('auth-switch').addEventListener('click', () => setMode(email ? mode : mode === 'in' ? 'up' : 'in'));
get('auth-close').addEventListener('click', () => dialog.close());
// keep scroll, swipe and key events away from the intro zoom and smooth scrolling
['wheel', 'touchstart', 'touchmove', 'keydown'].forEach(type =>
    dialog.addEventListener(type, e => e.stopPropagation(), { passive: true }));

const ready = (async () => {
    if (SUPABASE_URL.startsWith('YOUR_')) return;
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    db = createClient(SUPABASE_URL, SUPABASE_KEY);
    db.auth.onAuthStateChange((event, session) => {
        document.querySelectorAll('[data-auth]').forEach(b => b.hidden = !!session);
        get('auth-out').hidden = !session;
        const user = session?.user, info = user?.user_metadata || {};
        const name = info.full_name || info.name || info.user_name || user?.email?.split('@')[0] || '';
        get('auth-user').textContent = name ? 'Hi, ' + name : '';
        get('auth-user').title = name;
        get('auth-user').hidden = !session;
        if (session && dialog.open) dialog.close();
    });
})().catch(err => console.error('Supabase failed to load:', err));

const run = async action => {
    [submit, ...providers].forEach(b => b.disabled = true);
    msg.textContent = 'Please wait...';
    try {
        await ready;
        if (!db) throw new Error('Sign-in is not connected yet.');
        const { data, error } = await action();
        if (error) throw error;
        return data;
    } catch (err) {
        msg.textContent = err.message;
    } finally {
        [submit, ...providers].forEach(b => b.disabled = false);
    }
};

providers.forEach(b => b.addEventListener('click', () => run(() =>
    db.auth.signInWithOAuth({ provider: b.dataset.provider, options: { redirectTo: home } }))));

form.addEventListener('submit', async e => {
    e.preventDefault();
    const value = input.value.trim();
    if (!email) {
        const sent = await run(() => db.auth.signInWithOtp({
            email: value, options: { shouldCreateUser: mode === 'up', emailRedirectTo: home } }));
        if (!sent) return;
        email = value; msg.textContent = ''; showStep();
    } else if (await run(() => db.auth.verifyOtp({ email, token: value, type: 'email' }))) {
        setMode('in');
    }
});

get('auth-out').addEventListener('click', async () => {
    const { error } = await db.auth.signOut();
    if (error) { open('in'); msg.textContent = error.message; }
});

if (linkError) { open('in'); msg.textContent = linkError; }
