const tokenKey = "task_token";
let token = localStorage.getItem(tokenKey);
let currentUser = null;

function headers(extra = {}) {
  return { Authorization: `Bearer ${token}`, ...extra };
}

async function api(url, options = {}) {
  const response = await fetch(url, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error?.message || "Request failed");
  return body.data;
}

async function loadUsers() {
  if (currentUser.role !== "admin") return;
  const users = await api("/api/users", { headers: headers() });
  const select = document.querySelector("#assignee");
  const employees = users.filter(user => user.role === "employee");
  select.innerHTML = employees.map(user =>
    `<option value="${user.id}">${escapeHtml(user.name)}</option>`
  ).join("");
  if (employees.length === 0) {
    select.innerHTML = '<option value="" disabled selected>No employees available</option>';
  }
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value ?? "";
  return element.innerHTML;
}

async function loadTasks() {
  const tasks = await api("/api/tasks", { headers: headers() });
  document.querySelector("#tasks").innerHTML = tasks.map(task => `
    <article class="task">
      <h3>${escapeHtml(task.title)}</h3>
      <p>${escapeHtml(task.description)}</p>
      <p><b>Assignee:</b> ${escapeHtml(task.assignee?.name)}</p>
      <p><b>Due:</b> ${new Date(task.dueDate).toLocaleString()}</p>
      <select class="status" data-id="${task.id}">
        ${["pending", "in_progress", "done"].map(status =>
          `<option value="${status}" ${task.status === status ? "selected" : ""}>${status}</option>`
        ).join("")}
      </select>
      ${currentUser.role === "admin" ? `<button class="danger delete" data-id="${task.id}">Delete</button>` : ""}
    </article>
  `).join("");
}

document.querySelector("#loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    const data = await api("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") })
    });
    token = data.token;
    currentUser = data.user;
    localStorage.setItem(tokenKey, token);
    document.querySelector("#auth").hidden = true;
    document.querySelector("#app").hidden = false;
    document.querySelector("#logout").hidden = false;
    document.querySelector("#welcome").textContent = `Welcome, ${currentUser.name}`;
    document.querySelector("#showEmployee").hidden = currentUser.role !== "admin";
    document.querySelector("#createForm").hidden = currentUser.role !== "admin";
    await loadUsers();
    await loadTasks();
  } catch (error) {
    document.querySelector("#authMessage").textContent = error.message;
  }
});

async function initialize() {
  if (!token) return;
  try {
    currentUser = await api("/api/users/me", { headers: headers() });
    document.querySelector("#auth").hidden = true;
    document.querySelector("#app").hidden = false;
    document.querySelector("#logout").hidden = false;
    document.querySelector("#welcome").textContent = `Welcome, ${currentUser.name}`;
    document.querySelector("#showEmployee").hidden = currentUser.role !== "admin";
    document.querySelector("#createForm").hidden = currentUser.role !== "admin";
    await loadUsers();
    await loadTasks();
  } catch {
    localStorage.removeItem(tokenKey);
    token = null;
  }
}

document.querySelector("#logout").addEventListener("click", () => {
  localStorage.removeItem(tokenKey);
  location.reload();
});

document.querySelector("#showEmployee").addEventListener("click", () => {
  document.querySelector("#employeeForm").hidden = !document.querySelector("#employeeForm").hidden;
});

document.querySelector("#employeeForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    await api("/api/auth/register", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        name: form.get("name"),
        email: form.get("email"),
        password: form.get("password"),
        role: "employee",
        department: form.get("department") || null
      })
    });
    event.currentTarget.reset();
    event.currentTarget.hidden = true;
    await loadUsers();
  } catch (error) {
    alert(error.message);
  }
});

document.querySelector("#createForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    await api("/api/tasks", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        title: form.get("title"),
        description: form.get("description"),
        dueDate: form.get("dueDate"),
        assigneeId: form.get("assigneeId")
      })
    });
    event.currentTarget.reset();
    event.currentTarget.hidden = true;
    await loadTasks();
  } catch (error) {
    alert(error.message);
  }
});

document.querySelector("#tasks").addEventListener("change", async event => {
  if (!event.target.matches(".status")) return;
  try {
    await api(`/api/tasks/${event.target.dataset.id}`, {
      method: "PATCH",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ status: event.target.value })
    });
  } catch (error) {
    alert(error.message);
  }
});

document.querySelector("#tasks").addEventListener("click", async event => {
  if (!event.target.matches(".delete")) return;
  if (!confirm("Delete this task?")) return;
  try {
    await api(`/api/tasks/${event.target.dataset.id}`, {
      method: "DELETE",
      headers: headers()
    });
    await loadTasks();
  } catch (error) {
    alert(error.message);
  }
});

initialize();
