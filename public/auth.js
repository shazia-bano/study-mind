
// ===== AUTHENTICATION FRONTEND =====
function isValidGmail(email) {
    return /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email);
}
// Switch between Login and Signup
function showAuthForm(type) {
    const loginForm = document.getElementById("loginForm");
    const signupForm = document.getElementById("signupForm");
    const loginTab = document.getElementById("loginTab");
    const signupTab = document.getElementById("signupTab");
    const message = document.getElementById("authMessage");



    message.textContent = "";
    message.className = "";

    if (type === "signup") {
        loginForm.hidden = true;
        signupForm.hidden = false;
        loginTab.classList.remove("active");
        signupTab.classList.add("active");
    } else {
        signupForm.hidden = true;
        loginForm.hidden = false;
        signupTab.classList.remove("active");
        loginTab.classList.add("active");
    }
}

// Display success or error message
function showAuthMessage(text, type) {
    const message = document.getElementById("authMessage");

    message.textContent = text;
    message.className = type;
}

// Signup form
document.getElementById("signupForm").addEventListener("submit", async function (event) {
    event.preventDefault();

    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email)) {
    showAuthMessage(
        "Only @gmail.com email addresses are allowed.",
        "error"
    );
    return;
   }
    const password = document.getElementById("signupPassword").value;
    if (!isValidGmail(email)) {
    showAuthMessage("Please use a valid @gmail.com email address.", "error");
    return;
   }

    if (password.length < 8) {
        showAuthMessage("Password must contain at least 8 characters.", "error");
        return;
    }

    const submitButton = this.querySelector("button[type='submit']");
    submitButton.disabled = true;
    submitButton.textContent = "Creating Account...";

    try {
        const response = await fetch("/api/auth/signup", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || data.error || "Signup failed.");
        }

        showAuthMessage("Account created successfully! Opening dashboard...", "success");

        setTimeout(() => {
            window.location.href = "/index.html";
        }, 1000);

    } catch (error) {
        showAuthMessage(error.message || "Unable to create account.", "error");
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Create Account";
    }
});

// Login form
document.getElementById("loginForm").addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    if (!isValidGmail(email)) {
    showAuthMessage("Please use a valid @gmail.com email address.", "error");
    return;
    }

    const submitButton = this.querySelector("button[type='submit']");
    submitButton.disabled = true;
    submitButton.textContent = "Logging in...";

    try {
        const response = await fetch("/api/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || data.error || "Login failed.");
        }

        showAuthMessage("Login successful! Opening dashboard...", "success");

        setTimeout(() => {
            window.location.href = "/index.html";
        }, 1000);

    } catch (error) {
        showAuthMessage(error.message || "Unable to login.", "error");
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Login to Account";
    }
});


function togglePassword(inputId, button) {
    const passwordInput = document.getElementById(inputId);

    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        button.innerHTML = '<i data-lucide="eye-off"></i>';
        button.setAttribute("aria-label", "Hide password");
    } else {
        passwordInput.type = "password";
        button.innerHTML = '<i data-lucide="eye"></i>';
        button.setAttribute("aria-label", "Show password");
    }

    if (window.lucide) {
        lucide.createIcons();
    }
}
