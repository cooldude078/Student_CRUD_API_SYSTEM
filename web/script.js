const API_BASE = "http://127.0.0.1:8000";
const PAGE_SIZE = 8;
let allStudents = [];
let visibleStudents = [];
let currentPage = 1;
let editingId = null;

const $ = (id) => document.getElementById(id);
const els = {
  table: $("studentTable"), search: $("searchInput"), course: $("courseFilter"),
  sortBy: $("sortBy"), sortOrder: $("sortOrder"), modal: $("studentModal"),
  form: $("studentForm"), status: $("apiStatus"), toast: $("toast")
};

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  let payload = {};
  try { payload = await response.json(); } catch (_) {}
  if (!response.ok) {
    const detail = payload.detail;
    throw new Error(Array.isArray(detail) ? detail.map(x => x.msg).join(", ") : (detail || `Request failed (${response.status})`));
  }
  return payload;
}
function notify(message, isError = false) {
  els.toast.textContent = message;
  els.toast.className = `toast show${isError ? " error" : ""}`;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => els.toast.className = "toast", 3000);
}
function gradeFor(marks) {
  if (marks >= 90) return "A+";
  if (marks >= 80) return "A";
  if (marks >= 70) return "B";
  if (marks >= 60) return "C";
  return "F";
}
function normalise(data) {
  return Object.entries(data || {}).map(([id, student]) => ({ id, ...student }));
}
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
async function loadStudents() {
  els.status.textContent = "Syncing…";
  try {
    const data = await api("/students");
    allStudents = normalise(data);
    els.status.textContent = "API connected";
    updateDashboard();
    populateCourses();
    applyFilters();
  } catch (error) {
    els.status.textContent = "API unavailable";
    els.table.innerHTML = `<tr><td colspan="7" class="empty-state">Could not load records. ${safe(error.message)}<br><br>Check that FastAPI is running at ${API_BASE}.</td></tr>`;
    notify("Unable to connect to FastAPI. Check the server and CORS.", true);
  }
}
function updateDashboard() {
  const count = allStudents.length;
  const average = count ? allStudents.reduce((sum, s) => sum + Number(s.marks || 0), 0) / count : 0;
  const top = [...allStudents].sort((a,b) => Number(b.marks || 0) - Number(a.marks || 0))[0];
  $("totalStudents").textContent = count;
  $("averageMarks").textContent = count ? `${average.toFixed(1)}%` : "—";
  $("topStudent").textContent = top ? top.name : "—";
  $("topStudentMarks").textContent = top ? `${top.marks} marks · ${top.id}` : "No records yet";
  $("courseCount").textContent = new Set(allStudents.map(s => (s.course || "").toLowerCase()).filter(Boolean)).size;
}
function populateCourses() {
  const selected = els.course.value;
  const courses = [...new Set(allStudents.map(s => s.course).filter(Boolean))].sort();
  els.course.innerHTML = '<option value="">All courses</option>' + courses.map(c => `<option value="${safe(c)}">${safe(c)}</option>`).join("");
  els.course.value = courses.includes(selected) ? selected : "";
}
function applyFilters() {
  const term = els.search.value.trim().toLowerCase();
  const course = els.course.value.toLowerCase();
  visibleStudents = allStudents.filter(s => {
    const matchesTerm = [s.id, s.name, s.email, s.course].some(v => String(v || "").toLowerCase().includes(term));
    return matchesTerm && (!course || String(s.course || "").toLowerCase() === course);
  });
  const sortBy = els.sortBy.value;
  if (sortBy) {
    const direction = els.sortOrder.value === "desc" ? -1 : 1;
    visibleStudents.sort((a,b) => {
      const av = a[sortBy], bv = b[sortBy];
      return typeof av === "number" || typeof bv === "number"
        ? (Number(av) - Number(bv)) * direction
        : String(av || "").localeCompare(String(bv || "")) * direction;
    });
  }
  currentPage = 1;
  renderTable();
}
function renderTable() {
  const totalPages = Math.max(1, Math.ceil(visibleStudents.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const rows = visibleStudents.slice(start, start + PAGE_SIZE);
  if (!rows.length) {
    els.table.innerHTML = '<tr><td colspan="7" class="empty-state">No students found. Try changing your search or add a student.</td></tr>';
  } else {
    els.table.innerHTML = rows.map(s => {
      const grade = s.grade || gradeFor(Number(s.marks || 0));
      const initials = String(s.name || "?").split(/\s+/).slice(0,2).map(x => x[0]).join("").toUpperCase();
      return `<tr>
        <td><div class="student-cell"><div class="student-avatar">${safe(initials)}</div><div><div class="student-name">${safe(s.name)}</div><div class="student-email">${safe(s.email)}</div></div></div></td>
        <td><span class="id-pill">${safe(s.id)}</span></td><td><span class="course-pill">${safe(s.course)}</span></td>
        <td>${safe(s.age)}</td><td class="marks">${safe(s.marks)}%</td>
        <td><span class="grade ${grade === "F" ? "low" : ""}">${safe(grade)}</span></td>
        <td class="actions"><button class="icon-btn" title="Edit student" data-edit="${safe(s.id)}">✎</button><button class="icon-btn delete" title="Delete student" data-delete="${safe(s.id)}">⌫</button></td>
      </tr>`;
    }).join("");
  }
  $("resultCount").textContent = `Showing ${rows.length} of ${visibleStudents.length} students`;
  $("pageLabel").textContent = `Page ${currentPage} of ${totalPages}`;
  $("prevPage").disabled = currentPage <= 1;
  $("nextPage").disabled = currentPage >= totalPages;
}
function openModal(student = null) {
  editingId = student ? student.id : null;
  $("modalTitle").textContent = student ? "Edit student" : "Add a student";
  $("saveStudentBtn").textContent = student ? "Update student" : "Save student";
  ["studentId","studentName","studentAge","studentCourse","studentMarks","studentEmail"].forEach(id => $(id).value = "");
  $("studentId").disabled = Boolean(student);
  if (student) {
    $("studentId").value = student.id;
    $("studentName").value = student.name || "";
    $("studentAge").value = student.age ?? "";
    $("studentCourse").value = student.course || "";
    $("studentMarks").value = student.marks ?? "";
    $("studentEmail").value = student.email || "";
  }
  els.modal.classList.add("open");
  els.modal.setAttribute("aria-hidden", "false");
}
function closeModal() {
  els.modal.classList.remove("open");
  els.modal.setAttribute("aria-hidden", "true");
  editingId = null;
}
$("addStudentBtn").addEventListener("click", () => openModal());
$("closeModal").addEventListener("click", closeModal);
$("cancelModal").addEventListener("click", closeModal);
els.modal.addEventListener("click", e => { if (e.target === els.modal) closeModal(); });
$("refreshBtn").addEventListener("click", loadStudents);
els.search.addEventListener("input", applyFilters);
els.course.addEventListener("change", applyFilters);
els.sortBy.addEventListener("change", applyFilters);
els.sortOrder.addEventListener("change", applyFilters);
$("prevPage").addEventListener("click", () => { currentPage--; renderTable(); });
$("nextPage").addEventListener("click", () => { currentPage++; renderTable(); });
els.table.addEventListener("click", async e => {
  const editButton = e.target.closest("[data-edit]");
  const deleteButton = e.target.closest("[data-delete]");
  if (editButton) {
    const student = allStudents.find(s => s.id === editButton.dataset.edit);
    if (student) openModal(student);
  }
  if (deleteButton) {
    const id = deleteButton.dataset.delete;
    const student = allStudents.find(s => s.id === id);
    if (!confirm(`Delete ${student?.name || id}? This action cannot be undone.`)) return;
    try {
      await api(`/delete/${encodeURIComponent(id)}`, { method: "DELETE" });
      notify("Student deleted successfully.");
      await loadStudents();
    } catch (error) { notify(error.message, true); }
  }
});
els.form.addEventListener("submit", async e => {
  e.preventDefault();
  const student = {
    id: $("studentId").value.trim(),
    name: $("studentName").value.trim(),
    age: Number($("studentAge").value),
    course: $("studentCourse").value.trim(),
    marks: Number($("studentMarks").value),
    email: $("studentEmail").value.trim()
  };
  const button = $("saveStudentBtn");
  button.disabled = true;
  button.textContent = editingId ? "Updating…" : "Saving…";
  try {
    if (editingId) {
      const { id, ...updates } = student;
      await api(`/update/${encodeURIComponent(editingId)}`, { method: "PUT", body: JSON.stringify(updates) });
      notify("Student updated successfully.");
    } else {
      await api("/create", { method: "POST", body: JSON.stringify(student) });
      notify("Student added successfully.");
    }
    closeModal();
    await loadStudents();
  } catch (error) {
    notify(error.message, true);
  } finally {
    button.disabled = false;
    button.textContent = editingId ? "Update student" : "Save student";
  }
});
$("mobileMenu").addEventListener("click", () => $("sidebar").classList.toggle("open"));
document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => $("sidebar").classList.remove("open")));
loadStudents();