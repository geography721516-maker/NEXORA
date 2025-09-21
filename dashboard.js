// dashboard.js - Attendance dashboard prototype
// Requirements: relies on localStorage keys used by index page:
// - teachers_v1  (array of teachers)
// - loggedTeacher (sessionStorage) with {username, subject, uid}

(function(){
  // Helpers
  const $ = sel => document.querySelector(sel);
  const qs = sel => Array.from(document.querySelectorAll(sel));
  const nowISODate = d => {
    const dt = d ? new Date(d) : new Date();
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth()+1).padStart(2,'0');
    const dd = String(dt.getDate()).padStart(2,'0');
    return `${yyyy}-${mm}-${dd}`;
  };

  // Load logged teacher
  const logged = JSON.parse(sessionStorage.getItem('loggedTeacher') || 'null');
  if(!logged){
    alert('No logged-in teacher found. Redirecting to login.');
    window.location.href = 'index.html';
    return;
  }

  // DOM references
  const teacherNameEl = $('#teacherName');
  const profilePhotoSmall = $('#profilePhotoSmall');
  const profileName = $('#profileName');
  const profileInfo = $('#profileInfo');

  const selDate = $('#selDate');
  const routineList = $('#routineList');
  const nextClassInfo = $('#nextClassInfo');
  const nextClassBox = $('#nextClassBox');

  const overallPercent = $('#overallPercent');
  const attendanceChart = $('#attendanceChart');

  const studentLoginBtn = $('#studentLoginBtn');
  const studentSignupBtn = $('#studentSignupBtn');

  const studentModal = $('#studentModal');
  const closeStudentModal = $('#closeStudentModal');
  const stuLoginBtn = $('#stuLoginBtn');
  const openStuSignup = $('#openStuSignup');
  const stuSignupModal = $('#stuSignupModal');
  const closeStuSignup = $('#closeStuSignup');

  const stuVideo = $('#stuVideo');
  const stuCapture = $('#stuCapture');
  const stuFingerprintBtn = $('#stuFingerprintBtn');
  const stuFpStatus = $('#stuFpStatus');
  const createStuBtn = $('#createStuBtn');
  const stuSignupSuccess = $('#stuSignupSuccess');
  const newStuQR = $('#newStuQR');
  const newStuQRName = $('#newStuQRName');
  const goToStuLogin = $('#goToStuLogin');
  const cancelStuSignup = $('#cancelStuSignup');

  const openScanner = $('#openScanner');
  const openSimScan = $('#openSimScan');
  const scannerArea = $('#scannerArea');
  const video = $('#video');
  const captureBtn = $('#captureBtn');
  const closeScanner = $('#closeScanner');
  const manualQrInput = $('#manualQrInput');
  const pasteScanBtn = $('#pasteScanBtn');

  const bioModal = $('#bioModal');
  const closeBio = $('#closeBio');
  const bioFp = $('#bioFp');
  const bioFace = $('#bioFace');
  const bioMsg = $('#bioMsg');

  const qrArea = $('#qrArea');
  const qrText = $('#qrText');
  const qrName = $('#qrName');

  const manualBtn = $('#manualBtn');
  const teacherCodeInput = $('#teacherCodeInput');
  const manualPanel = $('#manualPanel');
  const manualList = $('#manualList');
  const saveManual = $('#saveManual');
  const closeManual = $('#closeManual');

  const studentLoginBox = $('#studentLoginBox');
  const stuRoll = $('#stuRoll');
  const stuPwd = $('#stuPwd');
  const stuLoginMsg = $('#stuLoginMsg');

  // State
  let students = JSON.parse(localStorage.getItem('students_v1') || '[]'); // array of {name,roll,password,photo(base64),fingerprint:boolean,qr,createdAt}
  let attendance = JSON.parse(localStorage.getItem('attendance_v1') || '{}'); // object keyed by teacher.uid -> { dateString: { roll: true/false ... }, ... }
  const teacherKey = logged.uid; // unique teacher key

  // Initialize UI
  teacherNameEl.textContent = `${logged.username} • ${logged.subject}`;
  profileName.textContent = logged.username;
  profileInfo.textContent = logged.subject + ' • ' + logged.uid;
  profilePhotoSmall.src = ''; // teacher photo not stored in this prototype

  selDate.value = nowISODate();
  selDate.addEventListener('change', refreshRoutineAndNext);

  // Auto generate routine (simple)
  const subjects = ['Mathematics','Architecture','Problem solving','C lab'];
  const routine = [
    { subj: subjects[0], time: '09:00 - 09:50', room: '101' },
    { subj: subjects[1], time: '10:00 - 10:50', room: '203' },
    { subj: subjects[2], time: '11:00 - 11:50', room: '101' },
    { subj: subjects[3], time: '13:00 - 13:50', room: '305' }
  ];

  function renderRoutine(){
    routineList.innerHTML = '';
    routine.forEach(r => {
      const li = document.createElement('li');
      li.innerHTML = `<div><strong>${r.subj}</strong><div class="small">${r.time}</div></div><div class="small">Room ${r.room}</div>`;
      routineList.appendChild(li);
    });
  }

  function computeNextClass(dateStr){
    // pick the first class whose time is later than current time (for simplicity)
    const now = new Date();
    const today = nowISODate();
    if(dateStr !== today){
      // if different date, show first class
      return routine[0];
    }
    const curMinutes = now.getHours()*60 + now.getMinutes();
    for(const r of routine){
      const start = r.time.split('-')[0].trim();
      const [hh,mm] = start.split(':').map(n=>parseInt(n));
      const mins = hh*60 + mm;
      if(mins > curMinutes) return r;
    }
    return routine[0];
  }

  // Attendance computations
  function getAttendanceForTeacher(){
    return attendance[teacherKey] || {};
  }
  function saveAttendance(){
    localStorage.setItem('attendance_v1', JSON.stringify(attendance));
  }
  function markAttendance(roll, dateStr, present=true){
    attendance[teacherKey] = attendance[teacherKey] || {};
    attendance[teacherKey][dateStr] = attendance[teacherKey][dateStr] || {};
    attendance[teacherKey][dateStr][roll] = present;
    saveAttendance();
  }
  function getAttendancePercentForStudent(roll){
    const all = getAttendanceForTeacher();
    const dates = Object.keys(all);
    if(dates.length === 0) return 0;
    let total = 0, present = 0;
    dates.forEach(d => {
      const day = all[d];
      if(day && typeof day[roll] !== 'undefined') {
        total++;
        if(day[roll]) present++;
      } else {
        // count as absent if not marked? For fairness, don't count missing days
      }
    });
    if(total === 0) return 0;
    return Math.round((present/total)*100);
  }

  function refreshStatsAndUI(){
    // refresh overall percent (based on all students)
    const dateStr = selDate.value;
    const studentsForSubject = students.filter(s => true); // all students global for prototype
    if(studentsForSubject.length === 0){
      overallPercent.textContent = '0%';
      drawChart(0,0);
      return;
    }
    // compute today's present count
    const teacherAtt = getAttendanceForTeacher();
    const todayObj = teacherAtt[dateStr] || {};
    let present = 0;
    studentsForSubject.forEach(s => {
      if(todayObj[s.roll]) present++;
    });
    const pct = Math.round((present / studentsForSubject.length) * 100);
    overallPercent.textContent = pct + '%';
    drawChart(pct, 100-pct);
  }

  function drawChart(pctA, pctB){
    const ctx = attendanceChart.getContext('2d');
    ctx.clearRect(0,0,attendanceChart.width, attendanceChart.height);
    // simple bar chart
    const w = attendanceChart.width;
    const h = attendanceChart.height;
    ctx.fillStyle = '#eef2ff';
    ctx.fillRect(0,0,w,h);
    // present bar
    const barW = (w-40) * (pctA/100);
    ctx.fillStyle = '#0b5ed7';
    ctx.fillRect(20,40, barW, 30);
    ctx.fillStyle = '#111';
    ctx.fillText(`Present: ${pctA}%`, 22, 36);
    ctx.fillStyle = '#555';
    ctx.fillText(`Absent: ${pctB}%`, 22, 86);
  }

  // render routine + next class
  function refreshRoutineAndNext(){
    renderRoutine();
    const next = computeNextClass(selDate.value);
    nextClassInfo.innerHTML = `<strong>${next.subj}</strong><div class="small">${next.time} • Room ${next.room}</div>`;
  }

  refreshRoutineAndNext();
  refreshStatsAndUI();

  // Student signup logic (camera + fingerprint simulated)
  let stuStream = null;
  async function startStuCamera(){
    try{
      stuStream = await navigator.mediaDevices.getUserMedia({video:true, audio:false});
      stuVideo.srcObject = stuStream;
    } catch(e){
      console.warn('camera error', e);
    }
  }
  async function stopStuCamera(){
    if(stuStream){
      stuStream.getTracks().forEach(t=>t.stop());
      stuStream = null;
      stuVideo.srcObject = null;
    }
  }

  studentSignupBtn.addEventListener('click', async () => {
    stuFpStatus.textContent = 'Fingerprint: not scanned';
    stuFpStatus.dataset.fp = 'false';
    $('#newStuName').value = '';
    $('#newStuRoll').value = '';
    $('#newStuPwd').value = '';
    $('#stuSignupSuccess').classList.add('hidden');
    $('#newStuQR').textContent = '';
    $('#newStuQRName').textContent = '';
    stuSignupModal.classList.remove('hidden');
    await startStuCamera();
  });

  closeStuSignup.addEventListener('click', async () => {
    stuSignupModal.classList.add('hidden');
    await stopStuCamera();
  });
  cancelStuSignup.addEventListener('click', async () => {
    stuSignupModal.classList.add('hidden');
    await stopStuCamera();
  });

  stuFingerprintBtn.addEventListener('click', () => {
    // simulate fingerprint scan success
    stuFpStatus.textContent = 'Fingerprint: scanned';
    stuFpStatus.dataset.fp = 'true';
  });

  stuCapture.addEventListener('click', async () => {
    // capture current frame to dataURL
    const videoEl = stuVideo;
    const w = videoEl.videoWidth || 320;
    const h = videoEl.videoHeight || 240;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(videoEl, 0,0,w,h);
    const dataUrl = c.toDataURL('image/jpeg', 0.8);
    // store temporarily on modal DOM
    stuVideo.dataset.captured = dataUrl;
    alert('Photo captured (preview will be saved on signup).');
  });

  createStuBtn.addEventListener('click', async () => {
    const name = $('#newStuName').value.trim();
    const roll = $('#newStuRoll').value.trim();
    const pwd = $('#newStuPwd').value;
    const fp = stuFpStatus.dataset.fp === 'true';
    const photo = stuVideo.dataset.captured || '';
    if(!name || !roll || !pwd){
      alert('Please fill name, roll and password.');
      return;
    }
    // check duplicate roll
    if(students.find(s=>s.roll === roll)){
      alert('Roll number already exists.');
      return;
    }
    // generate QR code string
    const uuid = 'STU-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,8).toUpperCase();
    const rec = { name, roll, password: pwd, photo, fingerprint: !!fp, qr: uuid, createdAt: new Date().toISOString() };
    students.push(rec);
    localStorage.setItem('students_v1', JSON.stringify(students));
    stopStuCamera();
    $('#stuSignupSuccess').classList.remove('hidden');
    $('#newStuQR').textContent = uuid;
    $('#newStuQRName').textContent = `${name} • ${roll}`;
    // populate right side QR area for quick access
    qrText.textContent = uuid;
    qrName.textContent = `${name} • ${roll}`;
    refreshStatsAndUI();
  });

  goToStuLogin.addEventListener('click', () => {
    $('#stuSignupSuccess').classList.add('hidden');
    $('#studentModal').classList.remove('hidden');
    stuSignupModal.classList.add('hidden');
  });

  // Student login (View Profile)
  $('#viewProfileBtn').addEventListener('click', () => {
    studentModal.classList.remove('hidden');
    studentLoginBox.classList.remove('hidden');
    $('#stuProfileBox').classList.add('hidden');
  });
  closeStudentModal.addEventListener('click', () => studentModal.classList.add('hidden'));

  stuLoginBtn.addEventListener('click', () => {
    const roll = stuRoll.value.trim();
    const pwd = stuPwd.value;
    const s = students.find(x => x.roll === roll && x.password === pwd);
    if(!s){
      stuLoginMsg.textContent = 'Invalid credentials';
      return;
    }
    stuLoginMsg.textContent = '';
    $('#stuProfileBox').classList.remove('hidden');
    studentLoginBox.classList.add('hidden');
    $('#stuPhotoLarge').src = s.photo || '';
    $('#stuNameLarge').textContent = s.name;
    $('#stuRollLarge').textContent = s.roll;
    $('#stuOverall').textContent = getAttendancePercentForStudent(s.roll) + '%';
  });

  openStuSignup.addEventListener('click', () => {
    studentModal.classList.add('hidden');
    stuSignupModal.classList.remove('hidden');
    startStuCamera();
  });

  // Scanner logic (camera) - we will just capture and then ask for code entry
  let scannerStream = null;
  openScanner.addEventListener('click', async () => {
    scannerArea.classList.remove('hidden');
    try{
      scannerStream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}, audio:false});
      video.srcObject = scannerStream;
    } catch(e){
      alert('Unable to access camera: ' + e.message);
    }
  });

  closeScanner.addEventListener('click', () => {
    scannerArea.classList.add('hidden');
    if(scannerStream) { scannerStream.getTracks().forEach(t=>t.stop()); scannerStream=null; video.srcObject = null; }
  });

  captureBtn.addEventListener('click', async () => {
    // capture a frame, but we are not decoding - we ask user to input QR code matching stored student
    const v = video;
    const w = v.videoWidth || 320;
    const h = v.videoHeight || 240;
    const c = document.createElement('canvas'); c.width=w; c.height=h;
    const ctx = c.getContext('2d'); ctx.drawImage(v,0,0,w,h);
    // we could try decode but for prototype ask user:
    const code = prompt('Simulated scan captured. Paste the student QR code string here (or Cancel):');
    if(code) processScannedCode(code.trim());
  });

  pasteScanBtn.addEventListener('click', () => {
    const code = manualQrInput.value.trim();
    if(!code){ alert('Paste a QR code string first'); return; }
    processScannedCode(code);
  });

  openSimScan.addEventListener('click', () => {
    // show a selection of existing students to simulate
    if(students.length === 0){ alert('No students signed up yet.'); return; }
    const list = students.map(s=>`${s.name} • ${s.roll} → ${s.qr}`).join('\n');
    const pick = prompt('Choose student QR to simulate scan (paste exact QR). List:\n' + list);
    if(pick) processScannedCode(pick.trim());
  });

  function processScannedCode(code){
    const s = students.find(x=>x.qr === code);
    if(!s){ alert('No student found with that QR.'); return; }
    // show QR details on right
    qrText.textContent = s.qr;
    qrName.textContent = `${s.name} • ${s.roll}`;
    // open biometric modal
    bioModal.classList.remove('hidden');
    bioMsg.textContent = '';
    // store current scanned student
    bioModal.dataset.scannedRoll = s.roll;
  }

  closeBio.addEventListener('click', () => bioModal.classList.add('hidden'));

  bioFp.addEventListener('click', () => {
    const roll = bioModal.dataset.scannedRoll;
    const s = students.find(x=>x.roll === roll);
    if(!s){ bioMsg.textContent = 'Student not found'; return; }
    if(s.fingerprint){
      // success
      bioMsg.style.color = '#16a34a';
      bioMsg.textContent = 'Fingerprint verified. Attendance Confirmed.';
      markAttendance(roll, selDate.value, true);
      setTimeout(()=>{ bioModal.classList.add('hidden'); refreshStatsAndUI(); }, 900);
    } else {
      bioMsg.style.color = '#c0392b';
      bioMsg.textContent = 'Fingerprint not registered for this student. Attendance failed.';
      setTimeout(()=>{ bioModal.classList.add('hidden'); }, 900);
    }
  });

  bioFace.addEventListener('click', () => {
    const roll = bioModal.dataset.scannedRoll;
    const s = students.find(x=>x.roll === roll);
    if(!s){ bioMsg.textContent = 'Student not found'; return; }
    if(s.photo){
      bioMsg.style.color = '#16a34a';
      bioMsg.textContent = 'Face verified. Attendance Confirmed.';
      markAttendance(roll, selDate.value, true);
      setTimeout(()=>{ bioModal.classList.add('hidden'); refreshStatsAndUI(); }, 900);
    } else {
      bioMsg.style.color = '#c0392b';
      bioMsg.textContent = 'Face not registered for this student. Attendance failed.';
      setTimeout(()=>{ bioModal.classList.add('hidden'); }, 900);
    }
  });

  // Manual override flow
  manualBtn.addEventListener('click', () => {
    const code = teacherCodeInput.value.trim();
    if(!code){ alert('Enter teacher unique id to continue.'); return; }
    if(code !== teacherKey){
      alert('Incorrect teacher id.');
      return;
    }
    // open manual list
    renderManualList();
    manualPanel.classList.remove('hidden');
  });

  function renderManualList(){
    manualList.innerHTML = '';
    if(students.length === 0) manualList.innerHTML = '<div class="small">No students yet.</div>';
    students.forEach(s => {
      const div = document.createElement('div');
      div.style.display='flex'; div.style.justifyContent='space-between'; div.style.alignItems='center';
      div.style.padding='8px'; div.style.borderBottom='1px solid #f0f4ff';
      const left = document.createElement('div'); left.innerHTML = `<strong>${s.name}</strong><div class="small">${s.roll}</div>`;
      const right = document.createElement('div');
      const sel = document.createElement('select');
      sel.innerHTML = `<option value="present">Present</option><option value="absent">Absent</option>`;
      // default present/absent based on existing attendance
      const today = selDate.value;
      const dayObj = getAttendanceForTeacher()[today] || {};
      sel.value = dayObj[s.roll] ? 'present' : 'absent';
      right.appendChild(sel);
      div.appendChild(left);
      div.appendChild(right);
      manualList.appendChild(div);
      // store sel on element for saving
      div._student = s;
      div._sel = sel;
    });
  }

  saveManual.addEventListener('click', () => {
    const kids = Array.from(manualList.children);
    const dateStr = selDate.value;
    kids.forEach(k => {
      const s = k._student;
      const val = k._sel.value;
      markAttendance(s.roll, dateStr, val === 'present');
    });
    alert('Manual attendance saved.');
    manualPanel.classList.add('hidden');
    refreshStatsAndUI();
  });

  closeManual.addEventListener('click', () => {
    manualPanel.classList.add('hidden');
  });

  // Logout
  $('#logoutBtn').addEventListener('click', () => {
    sessionStorage.removeItem('loggedTeacher');
    window.location.href = 'index.html';
  });

  // Quick hooks to student login/ signup buttons in right column
  studentLoginBtn.addEventListener('click', () => {
    $('#studentModal').classList.remove('hidden');
  });
  studentSignupBtn.addEventListener('click', () => {
    studentSignupBtn.click();
  });

  // initial render
  refreshStatsAndUI();

  // Clean up camera streams when page hidden/unload
  window.addEventListener('beforeunload', ()=> {
    if(scannerStream) scannerStream.getTracks().forEach(t=>t.stop());
    if(stuStream) stuStream.getTracks().forEach(t=>t.stop());
  });

})();
