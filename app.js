// app.js - Teacher signup + login prototype using localStorage/sessionStorage

// Approved name <-> unique id pairs (from your prompt)
const APPROVED = [
  { name: "Arunita Das", id: "Arunita Das - #193@96" },
  { name: "Arijit Kar", id: "Arijit Kar - #972@56" },
  { name: "Uttam Dol", id: "Uttam Dol - #598@12" },
  { name: "Krishna Gopal Dhal", id: "Krishna Gopal Dhal - #739@60" }
];

const teacherSelect = document.getElementById('teacherSelect');
const loginPwd = document.getElementById('loginPwd');
const loginBtn = document.getElementById('loginBtn');
const openSignup = document.getElementById('openSignup');
const loginMsg = document.getElementById('loginMsg');

const signupModal = document.getElementById('signupModal');
const closeModal = document.getElementById('closeModal');
const cancelSignup = document.getElementById('cancelSignup');
const signupBtn = document.getElementById('signupBtn');
const signupMsg = document.getElementById('signupMsg');
const successBox = document.getElementById('successBox');
const goToLogin = document.getElementById('goToLogin');

const s_name = document.getElementById('s_name');
const s_subject = document.getElementById('s_subject');
const s_uid = document.getElementById('s_uid');
const s_pwd = document.getElementById('s_pwd');

// Utility: get teachers array from localStorage
function getTeachers() {
  try {
    const raw = localStorage.getItem('teachers_v1');
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}
function saveTeachers(list) {
  localStorage.setItem('teachers_v1', JSON.stringify(list));
}

// Populate teacher select with signed-up teachers
function refreshTeacherSelect() {
  const teachers = getTeachers();
  teacherSelect.innerHTML = '';
  if (!teachers.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = '-- No teacher signed up yet --';
    teacherSelect.appendChild(opt);
    return;
  }
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = '-- Select your name --';
  teacherSelect.appendChild(placeholder);

  teachers.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t.username;
    opt.textContent = t.username + ' (' + t.subject + ')';
    teacherSelect.appendChild(opt);
  });
}

refreshTeacherSelect();

// Open signup modal
openSignup.addEventListener('click', () => {
  signupMsg.textContent = '';
  successBox.classList.add('hidden');
  s_name.value = '';
  s_subject.value = '';
  s_uid.value = '';
  s_pwd.value = '';
  signupModal.classList.remove('hidden');
});

// Close modal handlers
closeModal.addEventListener('click', () => signupModal.classList.add('hidden'));
cancelSignup.addEventListener('click', () => signupModal.classList.add('hidden'));
goToLogin.addEventListener('click', () => {
  signupModal.classList.add('hidden');
  refreshTeacherSelect();
});

// Signup logic
signupBtn.addEventListener('click', () => {
  signupMsg.textContent = '';
  successBox.classList.add('hidden');

  const name = s_name.value.trim();
  const subject = s_subject.value;
  const uid = s_uid.value.trim();
  const pwd = s_pwd.value;

  if (!name || !subject || !uid || !pwd) {
    signupMsg.textContent = 'All fields are required.';
    return;
  }

  // Check approved list match
  const match = APPROVED.find(x => x.name === name && x.id === uid);
  if (!match) {
    signupMsg.textContent = 'Name and Unique ID do not match approved records. Check exact formatting.';
    return;
  }

  // Check if already signed up
  const teachers = getTeachers();
  if (teachers.find(t => t.username === name)) {
    signupMsg.textContent = 'This teacher is already signed up. Please login.';
    return;
  }

  // Create teacher record (store hashed password? For prototype store plain — but flag)
  teachers.push({
    username: name,
    subject,
    uid,
    password: pwd,
    createdAt: new Date().toISOString()
  });
  saveTeachers(teachers);

  // Show success and Go to login
  successBox.classList.remove('hidden');
  signupMsg.textContent = '';
  refreshTeacherSelect();
});

// Login logic
loginBtn.addEventListener('click', () => {
  loginMsg.textContent = '';
  const selectedName = teacherSelect.value;
  const pwd = loginPwd.value;

  if (!selectedName) { loginMsg.textContent = 'Please select your name.'; return; }
  if (!pwd) { loginMsg.textContent = 'Please enter your password.'; return; }

  const teachers = getTeachers();
  const teacher = teachers.find(t => t.username === selectedName);
  if (!teacher) { loginMsg.textContent = 'Selected teacher not found. Signup first.'; return; }

  if (teacher.password !== pwd) {
    loginMsg.textContent = 'Invalid password.';
    return;
  }

  // Save to sessionStorage and redirect to dashboard.html
  sessionStorage.setItem('loggedTeacher', JSON.stringify({
    username: teacher.username,
    subject: teacher.subject,
    uid: teacher.uid
  }));
  loginMsg.style.color = 'green';
  loginMsg.textContent = 'Login successful! Redirecting...';

  // Redirect after small timeout so user sees message
  setTimeout(() => {
    window.location.href = 'dashboard.html';
  }, 600);
});
