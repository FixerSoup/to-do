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

// ===== NEW: profile form START =====
const profileDialog = get('profile-dialog'), profileForm = get('profile-form');
const profileMsg = get('profile-msg'), fields = profileForm.elements;
let userId = null, firstName = '';

const greet = name => {
    firstName = name;
    get('auth-user').textContent = 'Hi, ' + name;
    get('auth-user').title = name;
};

// shows the form only if this user has no saved row
async function checkProfile(user) {
    if (!user) {
        userId = null; firstName = '';
        profileForm.reset(); toggleOther(); profileDialog.close();
        return;
    }
    if (user.id === userId) { if (firstName) greet(firstName); return; }
    userId = user.id; firstName = '';
    const { data, error } = await db.from('profiles').select('first_name').eq('user_id', user.id).maybeSingle();
    if (userId !== user.id) return;
    if (error) { userId = null; console.error('Profile check failed:', error.message); return; }
    if (data) greet(data.first_name);
    else if (!profileDialog.open) profileDialog.showModal();
}

// "Please tell us" appears only for Other
function toggleOther() {
    const other = fields.heard_from.value === 'Other';
    get('profile-other').hidden = !other;
    fields.heard_other.required = other;
}
fields.heard_from.addEventListener('change', toggleOther);
get('profile-close').addEventListener('click', () => profileDialog.close());
['wheel', 'touchstart', 'touchmove', 'keydown'].forEach(type =>
    profileDialog.addEventListener(type, e => e.stopPropagation(), { passive: true }));

// saves the answers to the "profiles" table
profileForm.addEventListener('submit', async e => {
    e.preventDefault();
    const row = {
        user_id: userId,
        first_name: fields.first_name.value.trim(),
        last_name: fields.last_name.value.trim(),
        device_using: fields.device_using.value,
        your_role: fields.your_role.value,
        heard_from: fields.heard_from.value,
        heard_other: fields.heard_from.value === 'Other' ? fields.heard_other.value.trim() : null
    };
    if (!row.first_name || !row.last_name || row.heard_other === '') {
        profileMsg.textContent = 'Please fill in every box.';
        return;
    }
    get('profile-save').disabled = true;
    profileMsg.textContent = 'Saving...';
    const { error } = await db.from('profiles').insert(row);
    get('profile-save').disabled = false;
    if (error) { profileMsg.textContent = 'Could not save: ' + error.message; return; }
    profileMsg.textContent = '';
    greet(row.first_name);
    profileDialog.close();
    get('welcome-dialog').showModal();
});
// ===== NEW: profile form END =====

// ===== NEW: feedback form START =====
const feedbackDialog = get('feedback-dialog'), feedbackForm = get('feedback-form');
const feedbackMsg = get('feedback-msg');

// only signed-in users can send feedback, which helps to limit spam
get('feedback-open').addEventListener('click', async () => {
    await ready;
    const session = db && (await db.auth.getSession()).data.session;
    if (!session) {
        open('in');
        msg.textContent = 'Please log in to give feedback.';
        return;
    }
    feedbackMsg.textContent = '';
    feedbackDialog.showModal();
});
get('feedback-close').addEventListener('click', () => feedbackDialog.close());
['wheel', 'touchstart', 'touchmove', 'keydown'].forEach(type =>
    feedbackDialog.addEventListener(type, e => e.stopPropagation(), { passive: true }));

// saves the message to the "feedback" table
feedbackForm.addEventListener('submit', async e => {
    e.preventDefault();
    const message = feedbackForm.elements.message.value.trim();
    if (!message) { feedbackMsg.textContent = 'Please describe your issue.'; return; }
    get('feedback-send').disabled = true;
    feedbackMsg.textContent = 'Sending...';
    const { error } = await db.from('feedback').insert({ message });
    get('feedback-send').disabled = false;
    if (error) { feedbackMsg.textContent = 'Could not send: ' + error.message; return; }
    feedbackForm.reset();
    feedbackMsg.textContent = 'Thank you! Your feedback was sent.';
});
// ===== NEW: feedback form END =====

// ===== NEW: explore the product START =====
// Put your product page address between the quotes, for example 'app.html'
const PRODUCT_URL = '';

get('product-open').addEventListener('click', async () => {
    await ready;
    const session = db && (await db.auth.getSession()).data.session;
    if (!session) {
        open('in');
        msg.textContent = 'Please sign in or create an account to explore the product.';
        return;
    }
    if (PRODUCT_URL) location.href = PRODUCT_URL;
    else alert('The product page is coming soon.');
});
// ===== NEW: explore the product END =====

const ready = (async () => {
    if (SUPABASE_URL.startsWith('YOUR_')) return;
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    db = createClient(SUPABASE_URL, SUPABASE_KEY);
    db.auth.onAuthStateChange((event, session) => {
        document.querySelectorAll('[data-auth]').forEach(b => b.hidden = !!session);
        get('auth-out').hidden = !session;
        const user = session?.user, info = user?.user_metadata || {};
        const name = (user && firstName) || info.full_name || info.name || info.user_name || user?.email?.split('@')[0] || '';
        get('auth-user').textContent = name ? 'Hi, ' + name : '';
        get('auth-user').title = name;
        get('auth-user').hidden = !session;
        // ===== NEW: check for saved details after login =====
        setTimeout(() => checkProfile(user), 0);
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
            email: value, options: { shouldCreateUser: mode === 'up', emailRedirectTo: home }
        }));
        if (!sent) return;
        email = value; msg.textContent = ''; showStep();
    } else if (await run(() => db.auth.verifyOtp({ email, token: value, type: 'email' }))) {
        setMode('in');
    }
});

// ===== NEW: sign out deletes the profile row START =====
get('auth-out').addEventListener('click', async () => {
    if (!confirm('Sign out and delete your profile details? You will have to fill in the form again.')) return;
    const button = get('auth-out');
    button.disabled = true;
    button.textContent = 'Signing out...';
    try {
        const { data: { user }, error: userError } = await db.auth.getUser();
        if (userError) throw userError;
        const { error } = await db.from('profiles').delete().eq('user_id', user.id);
        if (error) throw error;
        // a blocked delete gives no error, so check that the row is really gone
        const check = await db.from('profiles').select('user_id').eq('user_id', user.id);
        if (check.error) throw check.error;
        if (check.data.length) throw new Error('Your details were not deleted. Check the delete policy.');
        const { error: outError } = await db.auth.signOut();
        if (outError) throw outError;
    } catch (err) {
        alert('Sign out failed: ' + err.message);
    } finally {
        button.disabled = false;
        button.textContent = 'Sign out';
    }
});
// ===== NEW: sign out deletes the profile row END =====

if (linkError) { open('in'); msg.textContent = linkError; }