const timeDisplay = document.getElementById('time-display');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const resetBtn = document.getElementById('reset-btn');
const sessionNoteInput = document.getElementById('session-note'); 
const sessionsList = document.getElementById('sessions-list');

const timerView = document.getElementById('timer-view');
const dailyTotalTimeSpan = document.getElementById('daily-total-time');
const dailyQrCodeDiv = document.getElementById('daily-qr-code');
const downloadDailyQrBtn = document.getElementById('download-daily-qr-btn');
const toggleLogBtn = document.getElementById('toggle-log-btn');

let startTime = 0;
let elapsedTime = 0;
let timerInterval;
let isRunning = false;

const SESSIONS_STORAGE_KEY = 'time2qr_sessions';

function showTimerView() {
    timerView.style.display = 'block'; 
}

function updateTime() {
    elapsedTime = Date.now() - startTime;

    const totalSeconds = Math.floor(elapsedTime / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const formatTime = (unit) => String(unit).padStart(2, '0');

    const h = formatTime(hours);
    const m = formatTime(minutes);
    const s = formatTime(seconds);

    timeDisplay.textContent = `${h}:${m}:${s}`;
}

function formatDuration(durationMs) {
    const totalSeconds = Math.floor(durationMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const formatTime = (unit) => String(unit).padStart(2, '0');
    return `${formatTime(hours)}:${formatTime(minutes)}:${formatTime(seconds)}`;
}

function loadSessions() {
    const data = localStorage.getItem(SESSIONS_STORAGE_KEY);
    return data ? JSON.parse(data) : [];
}

function saveSessions(sessionsArray) {
    localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessionsArray));
}

function deleteSession(id) {
    let sessions = loadSessions();
    const updatedSessions = sessions.filter(session => session.id !== id);
    saveSessions(updatedSessions);
    renderSessions(updatedSessions);
}

function logSession(timeMs) {
    if (timeMs === 0) return; 

    const userNote = sessionNoteInput.value.trim();
    sessionNoteInput.value = '';

    const newSession = {
        id: Date.now(),
        durationMs: timeMs,
        date: new Date().toISOString(),
        note: userNote 
    };
    
    const sessions = loadSessions();
    sessions.push(newSession);
    saveSessions(sessions);
    
    renderSessions(sessions);
    showTimerView(); 
}

function renderSessions(sessions) {
    renderDailySummary(sessions); 

    const sessionCount = sessions.length;
    if (toggleLogBtn) {
        if (!sessionsList.classList.contains('sessions-list-visible')) {
             toggleLogBtn.textContent = `View Detailed Log (${sessionCount})`;
        } else {
             toggleLogBtn.textContent = `Hide Detailed Log (${sessionCount})`;
        }
    }

    sessionsList.innerHTML = ''; 

    const sortedSessions = sessions.sort((a, b) => b.id - a.id);

    sortedSessions.forEach(session => {
        const durationString = formatDuration(session.durationMs);
        const sessionDate = new Date(session.date).toLocaleString(); 

        const listItem = document.createElement('li');
        listItem.className = 'session-item';
        
        listItem.innerHTML = `
            <div class="session-header">
                <p class="session-duration">Time: <strong>${durationString}</strong></p>
                <button class="delete-btn" data-id="${session.id}">Delete</button>
            </div>
            <p class="session-info">Date: ${sessionDate}</p>
            ${session.note ? `<p class="session-note">Note: <em>${session.note}</em></p>` : ''}
            <hr class="session-divider">
        `;
        sessionsList.appendChild(listItem);
    });
    
    document.querySelectorAll('.delete-btn').forEach(button => {
        button.addEventListener('click', (event) => {
            const sessionId = parseInt(event.target.dataset.id); 
            deleteSession(sessionId);
        });
    });
}

function renderDailySummary(sessions) {
    const today = new Date().toDateString();
    let dailyTotalMs = 0;

    const sessionsToday = sessions.filter(session => {
        const sessionDate = new Date(session.date).toDateString();
        return sessionDate === today;
    });

    sessionsToday.forEach(session => {
        dailyTotalMs += session.durationMs;
    });

    const totalTimeFormatted = formatDuration(dailyTotalMs);
    dailyTotalTimeSpan.textContent = totalTimeFormatted;

    generateDailySummaryQr(sessionsToday, totalTimeFormatted);
}

function generateDailySummaryQr(sessionsToday, totalTimeFormatted) {
    const today = new Date().toLocaleDateString('en-US', { dateStyle: 'medium' });

    dailyQrCodeDiv.innerHTML = ''; 

    if (sessionsToday.length === 0) {
        dailyQrCodeDiv.innerHTML = '<p style="font-size: 10px; margin: 0; padding: 5px; color: #bdbdbd;">No sessions today</p>';
        return;
    }
    
    let summaryText = `Daily Summary for ${today}:\nTotal Time: ${totalTimeFormatted}\n\n`;
    
    sessionsToday.forEach((session, index) => {
        const duration = formatDuration(session.durationMs);
        const note = session.note || 'No Note';
        summaryText += `S${index + 1}: ${duration} (${note})\n`;
    });
    
    const encodedSummary = encodeURIComponent(summaryText);
    const textToEncode = `https://time2qr.app/daily/?summary=${encodedSummary}`; 

    if (typeof QRCode !== 'undefined') {
        new QRCode(dailyQrCodeDiv, {
            text: textToEncode,
            width: 100,
            height: 100,
            colorDark : "#000000",
            colorLight : "#ffffff", 
            correctLevel : QRCode.CorrectLevel.H
        });
        
        dailyQrCodeDiv.style.backgroundColor = '#ffffff'; 
    }
}

function downloadDailyQRCode() {
    const canvas = dailyQrCodeDiv.querySelector('canvas'); 
    const imgElement = dailyQrCodeDiv.querySelector('img');

    let dataURL = null;
    
    const dateStamp = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' }).replace(/[^a-zA-Z0-9]/g, '_');
    const fileName = `Time2QR_Daily_Report_${dateStamp}.png`;

    if (canvas) {
        dataURL = canvas.toDataURL('image/png'); 
    } else if (imgElement) {
        dataURL = imgElement.src;
    } else {
        alert("Daily QR Code image not found for download.");
        return;
    }

    if (dataURL) {
        const a = document.createElement('a');
        a.href = dataURL;
        a.download = fileName; 
        
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }
}

startBtn.addEventListener('click', () => {
    if (isRunning) return;

    isRunning = true;
    startTime = Date.now() - elapsedTime;
    timerInterval = setInterval(updateTime, 1000);
    
    showTimerView(); 
    sessionNoteInput.disabled = false;

    startBtn.disabled = true;
    stopBtn.disabled = false;
    resetBtn.disabled = false;
});

stopBtn.addEventListener('click', () => {
    if (!isRunning) return;

    isRunning = false;
    clearInterval(timerInterval);
    
    sessionNoteInput.disabled = true;
    
    logSession(elapsedTime); 

    startBtn.disabled = false;
    stopBtn.disabled = true;
});

resetBtn.addEventListener('click', () => {
    clearInterval(timerInterval);

    isRunning = false;
    startTime = 0;
    elapsedTime = 0;
    
    timeDisplay.textContent = '00:00:00';

    startBtn.disabled = false;
    stopBtn.disabled = true;
    resetBtn.disabled = true;
    
    sessionNoteInput.disabled = true;
    sessionNoteInput.value = '';
    
    showTimerView(); 
});

if (downloadDailyQrBtn) {
    downloadDailyQrBtn.addEventListener('click', downloadDailyQRCode);
}

if (toggleLogBtn) {
    toggleLogBtn.addEventListener('click', () => {
        sessionsList.classList.toggle('sessions-list-visible');
        
        const sessionCount = loadSessions().length;
        if (sessionsList.classList.contains('sessions-list-visible')) {
            toggleLogBtn.textContent = `Hide Detailed Log (${sessionCount})`;
        } else {
            toggleLogBtn.textContent = `View Detailed Log (${sessionCount})`;
        }
    });
}

window.onload = () => {
    const allSessions = loadSessions();
    renderSessions(allSessions); 
    sessionNoteInput.disabled = true; 
    showTimerView(); 
};