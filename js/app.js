
// ============================================
// QueueLess - Shared Application
// AWS API Gateway + Lambda + DynamoDB
// ============================================

const API_BASE =
    "https://lsig1d9xsg.execute-api.ap-south-1.amazonaws.com";

const SESSION_KEY = "queueless_session";

// ============================================
// DEPARTMENTS
// ============================================

const DEPARTMENTS = {
    ADM: { name: "Administration", minutes: 6 },
    ACC: { name: "Accounts & Fees", minutes: 5 },
    LIB: { name: "Library", minutes: 3 },
    ITS: { name: "IT Support", minutes: 8 }
};

// ============================================
// API REQUEST HELPER
// ============================================

async function apiRequest(path, options = {}) {
    const config = {
        method: options.method || "GET",
        headers: {
            "Content-Type": "application/json"
        }
    };

    if (options.body !== undefined) {
        config.body = JSON.stringify(options.body);
    }

    let response;

    try {
        response = await fetch(`${API_BASE}${path}`, config);
    } catch (error) {
        throw new Error(
            "Cannot connect to QueueLess server. Check your internet connection."
        );
    }

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("Invalid response received from AWS.");
    }

    if (!response.ok) {
        throw new Error(
            data.error || `Server error: ${response.status}`
        );
    }

    return data;
}

// ============================================
// NORMALIZE AWS QUEUE DATA
// ============================================

function normalizeQueue(queue) {
    const tokens = [];

    if (queue.serving) {
        tokens.push({
            ...queue.serving,
            id: queue.serving.tokenId
        });
    }

    for (const token of queue.waiting || []) {
        tokens.push({
            ...token,
            id: token.tokenId
        });
    }

    return {
        code: queue.code,
        department: queue.department,
        tokens,
        waitingCount: queue.waitingCount || 0,
        completed: queue.completed || 0,
        skipped: queue.skipped || 0,
        cancelled: queue.cancelled || 0,
        serving: queue.serving || null
    };
}

// ============================================
// GET ALL DEPARTMENT QUEUES
// ============================================

async function getQueues() {
    const data = await apiRequest("/queues");

    return {
        queues: (data.queues || []).map(normalizeQueue)
    };
}

// ============================================
// GET ONE DEPARTMENT QUEUE
// ============================================

async function getQueue(code) {
    if (!DEPARTMENTS[code]) {
        throw new Error("Invalid department.");
    }

    const data = await apiRequest(
        `/queue?department=${encodeURIComponent(code)}`
    );

    return normalizeQueue(data);
}

// ============================================
// QUEUE HELPERS
// ============================================

const waitingList = queue =>
    queue.tokens
        .filter(token => token.status === "waiting")
        .sort((a, b) => a.createdAt - b.createdAt);

const servingToken = queue =>
    queue.tokens.find(token => token.status === "serving") || null;

function estimateWait(code, queue, peopleAhead) {
    const serving = servingToken(queue) ? 1 : 0;

    return (
        peopleAhead + serving
    ) * DEPARTMENTS[code].minutes;
}

// ============================================
// STUDENT: GENERATE TOKEN
// ============================================

async function generateToken(department, user) {
    return apiRequest("/tokens", {
        method: "POST",
        body: {
            department,
            studentId: user.username,
            name: user.name
        }
    });
}

// ============================================
// STUDENT: CANCEL TOKEN
// ============================================

async function cancelToken(department, tokenId, user) {
    return apiRequest("/tokens/cancel", {
        method: "POST",
        body: {
            department,
            studentId: user.username,
            tokenId
        }
    });
}

// ============================================
// ADMIN: CALL NEXT STUDENT
// ============================================

async function adminNext(department) {
    return apiRequest("/admin/next", {
        method: "POST",
        body: { department }
    });
}

// ============================================
// ADMIN: COMPLETE TOKEN
// ============================================

async function adminComplete(department) {
    return apiRequest("/admin/complete", {
        method: "POST",
        body: { department }
    });
}

// ============================================
// ADMIN: SKIP TOKEN
// ============================================

async function adminSkip(department) {
    return apiRequest("/admin/skip", {
        method: "POST",
        body: { department }
    });
}

// ============================================
// SESSION MANAGEMENT
// Keep existing demo login
// ============================================

function getSession() {
    try {
        return JSON.parse(
            sessionStorage.getItem(SESSION_KEY)
        );
    } catch {
        return null;
    }
}

function requireRole(role) {
    const user = getSession();

    if (!user || user.role !== role) {
        location.replace("login.html?role=" + role);
        return null;
    }

    return user;
}

// ============================================
// HTML ESCAPING
// ============================================

function escapeHTML(value) {
    const div = document.createElement("div");
    div.textContent = String(value ?? "");
    return div.innerHTML;
}

// ============================================
// LOGOUT
// ============================================

document.querySelectorAll("[data-logout]").forEach(button => {
    button.addEventListener("click", () => {
        sessionStorage.removeItem(SESSION_KEY);
        location.href = "index.html";
    });
});
