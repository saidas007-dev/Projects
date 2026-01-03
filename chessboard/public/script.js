const socket = io();

// DOM Elements
const boardEl = document.getElementById('board');
const errorEl = document.getElementById('error-banner');
const turnDisplay = document.getElementById('turn-display');
const opponentName = document.getElementById('opponent-name');
const aiStatus = document.getElementById('ai-status');
const moveList = document.getElementById('move-list');
const pauseBtn = document.getElementById('btn-pause');
const pauseOverlay = document.getElementById('pause-overlay');

// Timers
const timerWhiteEl = document.getElementById('timer-white');
const timerBlackEl = document.getElementById('timer-black');
let whiteTime = 600; 
let blackTime = 600;
let increment = 0; // New: Increment value
let timerInterval = null;
let currentTurn = 'White';
let isGameActive = false;
let isPaused = false; // New: Pause state

// Game State
let selectedSource = null;
const pieceIcons = {
    'P': '♙', 'R': '♖', 'N': '♘', 'B': '♗', 'Q': '♕', 'K': '♔',
    'p': '♟', 'r': '♜', 'n': '♞', 'b': '♝', 'q': '♛', 'k': '♚'
};

// --- SOCKET EVENTS ---

socket.on('update', (data) => {
    // Detect Turn Change to Apply Increment
    if(isGameActive && data.turn !== currentTurn) {
        // If turn just changed TO Black, it means White finished moving. Add increment to White.
        if (data.turn === 'Black') whiteTime += increment;
        // If turn just changed TO White, it means Black finished moving. Add increment to Black.
        if (data.turn === 'White') blackTime += increment;
        
        updateTimerUI(); // Reflect the added time immediately
    }

    // Update Board
    renderBoard(data.board);
    currentTurn = data.turn || "White";
    turnDisplay.innerText = `${currentTurn}'s Turn`;
    
    // Highlight active player
    document.querySelectorAll('.player-card').forEach(c => c.classList.remove('active'));
    if(currentTurn === 'White') document.querySelector('.user-avatar').closest('.player-card').classList.add('active');
    else document.querySelector('.ai-avatar').closest('.player-card').classList.add('active');

    // Handle Errors
    if(data.error) {
        errorEl.innerText = data.error;
        boardEl.classList.add('shake');
        setTimeout(() => boardEl.classList.remove('shake'), 500);
    } else {
        errorEl.innerText = "";
    }

    // Update History
    updateHistory(data.history);
});

// --- PAUSE LOGIC ---

socket.on('gamePaused', () => {
    isPaused = true;
    pauseOverlay.style.display = 'flex'; // Show big PAUSE text
    pauseBtn.innerHTML = '<i class="fas fa-play"></i> Resume';
    pauseBtn.classList.add('resume-mode');
    clearInterval(timerInterval); // Stop clock
});

socket.on('gameResumed', () => {
    isPaused = false;
    pauseOverlay.style.display = 'none'; // Hide overlay
    pauseBtn.innerHTML = '<i class="fas fa-pause"></i> Pause';
    pauseBtn.classList.remove('resume-mode');
    startTimer(); // Restart clock
});

function togglePause() {
    if(!isGameActive) return;
    if (isPaused) {
        socket.emit('resumeGame');
    } else {
        socket.emit('pauseGame');
    }
}

// --- GAME LOGIC ---

function startGame() {
    const mode = document.getElementById('game-mode').value;
    const diff = document.getElementById('ai-level').value;
    const timeStart = parseInt(document.getElementById('time-control').value);
    
    // Get Increment
    increment = parseInt(document.getElementById('increment-control').value);

    if(mode === 'PvAI') opponentName.innerText = "Gemini AI";
    else opponentName.innerText = "Player 2";

    // Reset State
    whiteTime = timeStart; 
    blackTime = timeStart;
    isGameActive = true;
    isPaused = false;
    currentTurn = 'White';
    pauseBtn.disabled = false;
    pauseOverlay.style.display = 'none';

    updateTimerUI();
    clearInterval(timerInterval);
    startTimer();

    selectedSource = null;
    socket.emit('restartGame', { mode, difficulty: diff });
}

function startTimer() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if(isPaused) return; // Safety check

        if(currentTurn === 'White') whiteTime--;
        else blackTime--;
        
        if(whiteTime <= 0 || blackTime <= 0) {
            clearInterval(timerInterval);
            alert("Time's Up!");
            isGameActive = false;
            pauseBtn.disabled = true;
        }
        updateTimerUI();
    }, 1000);
}

function updateTimerUI() {
    timerWhiteEl.innerText = formatTime(whiteTime);
    timerBlackEl.innerText = formatTime(blackTime);
}

function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec < 10 ? '0' : ''}${sec}`;
}

// --- BOARD RENDERING ---

function renderBoard(board) {
    boardEl.innerHTML = '';
    if(!board) return;

    board.forEach((row, r) => {
        row.forEach((cell, c) => {
            const sq = document.createElement('div');
            const isDark = (r + c) % 2 === 1;
            sq.className = `square ${isDark ? 'dark' : 'light'}`;
            sq.dataset.pos = getNotation(r, c);
            
            if(cell) sq.dataset.color = (cell === cell.toUpperCase()) ? 'White' : 'Black';

            if (cell) {
                const sp = document.createElement('span');
                sp.innerText = pieceIcons[cell] || cell;
                if(cell === cell.toUpperCase()) {
                     sp.style.color = "#fff"; 
                     sp.style.textShadow = "0 0 3px black";
                } else {
                     sp.style.color = "#000";
                }
                sq.appendChild(sp);
            }

            sq.onclick = () => handleSquareClick(sq, cell);
            boardEl.appendChild(sq);
        });
    });
}

function handleSquareClick(sq, cell) {
    if(!isGameActive || isPaused) return; // Prevent moves if paused/over

    // Clear selection
    document.querySelectorAll('.square').forEach(s => s.classList.remove('selected'));
    
    const pos = sq.dataset.pos;
    const clickedColor = sq.dataset.color;

    if (!selectedSource) {
        if (!cell) return;
        // Prevent selecting wrong color
        if (currentTurn === 'White' && clickedColor === 'Black') return;
        if (currentTurn === 'Black' && clickedColor === 'White') return;

        selectedSource = pos;
        sq.classList.add('selected');
        return;
    } 

    if (clickedColor && clickedColor === (currentTurn === 'White' ? 'White' : 'Black')) {
        selectedSource = pos;
        sq.classList.add('selected');
        return;
    }

    socket.emit('makeMove', { from: selectedSource, to: pos });
    selectedSource = null;
}

function getNotation(r, c) {
    const files = ['a','b','c','d','e','f','g','h'];
    return files[c] + (8 - r);
}

function updateHistory(history) {
    if(!history || !moveList) return;
    moveList.innerHTML = history.map((m, i) => `<div>${i+1}. ${m}</div>`).join('');
    moveList.scrollTop = moveList.scrollHeight;
}

// Leaderboard
socket.on('leaderboard', (games) => {
    const list = document.getElementById('leaderboard-list');
    if(!list) return;
    list.innerHTML = "";
    games.forEach(g => {
        const div = document.createElement('div');
        div.className = 'db-item';
        div.innerHTML = `<span>${g.white_player} vs ${g.black_player}</span> <span style="color:${g.winner==='White'?'#44bd32':'#ff5252'}">${g.winner}</span>`;
        list.appendChild(div);
    });
});
