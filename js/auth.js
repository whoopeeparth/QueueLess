// Demo authentication only. Real projects must verify users on a server.
const USERS_KEY = 'queueless_users';
const ADMIN = { username: 'admin', password: 'admin123', name: 'Admin' };

let role = new URLSearchParams(location.search).get('role') === 'admin' ? 'admin' : 'student';
let registering = false;

const $ = id => document.getElementById(id);
const roleButtons = document.querySelectorAll('[data-role]');

function getUsers() {
    try {
        return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
    } catch {
        return [];
    }
}

// Avoids saving passwords as plain text
async function hashPassword(password) {
    const bytes = new TextEncoder().encode(password);
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

function showForm() {
    $('authForm').reset();
    $('error').textContent = '';
    $('success').textContent = '';

    roleButtons.forEach(b => b.classList.toggle('active', b.dataset.role === role));

    // Hidden fields are disabled so the browser does not require them
    ['nameBox', 'confirmBox'].forEach(id => {
        $(id).hidden = !registering;
        $(id).querySelector('input').disabled = !registering;
    });

    $('title').textContent = registering ? 'Create student account' : 'Log in';
    $('submitBtn').textContent = registering ? 'Register' : 'Log in';
    $('password').autocomplete = registering ? 'new-password' : 'current-password';
    $('modeBtn').hidden = role === 'admin';
    $('modeBtn').textContent = registering
        ? 'Already registered? Log in'
        : 'New student? Register';
    $('hint').textContent = role === 'admin' ? 'Demo admin: admin / admin123' : '';
}

function startSession(user) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        username: user.username,
        name: user.name,
        role
    }));
    location.href = role + '.html';
}

async function register(username, password) {
    const name = $('fullName').value.trim();
    const users = getUsers();
    let problem = '';

    if (!name) {
        problem = 'Enter your full name.';
    } else if (!/^[a-z0-9_]{3,20}$/.test(username)) {
        problem = 'Username: 3 to 20 letters, numbers or underscores.';
    } else if (username === ADMIN.username || users.some(u => u.username === username)) {
        problem = 'That username is taken. Try another.';
    } else if (password.length < 6) {
        problem = 'Password must be at least 6 characters.';
    } else if (password !== $('confirmPassword').value) {
        problem = 'Passwords do not match.';
    }

    if (problem) {
        $('error').textContent = problem;
        return;
    }

    const passwordHash = await hashPassword(password);
    localStorage.setItem(
        USERS_KEY,
        JSON.stringify([...getUsers(), { username, name, passwordHash }])
    );

    registering = false;
    showForm();
    $('username').value = username;
    $('success').textContent = 'Account created. Log in to continue.';
}

async function login(username, password) {
    let user;

    if (role === 'admin') {
        if (username === ADMIN.username && password === ADMIN.password) {
            user = ADMIN;
        }
    } else {
        const passwordHash = await hashPassword(password);
        user = getUsers().find(
            u => u.username === username && u.passwordHash === passwordHash
        );
    }

    if (user) {
        startSession(user);
    } else {
        $('error').textContent = 'Wrong username or password.';
    }
}

roleButtons.forEach(button => {
    button.addEventListener('click', () => {
        role = button.dataset.role;
        registering = false;
        showForm();
    });
});

$('modeBtn').addEventListener('click', () => {
    registering = !registering;
    showForm();
});

$('authForm').addEventListener('submit', event => {
    event.preventDefault();
    $('error').textContent = '';
    $('success').textContent = '';

    const username = $('username').value.trim().toLowerCase();
    const password = $('password').value;

    if (registering) {
        register(username, password);
    } else {
        login(username, password);
    }
});

showForm();