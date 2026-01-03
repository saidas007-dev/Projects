require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { spawn } = require('child_process');
const path = require('path');
const { GoogleGenerativeAI } = require("@google/generative-ai");
const db = require('./database');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// --- AI CONFIG ---
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "API_KEY_MISSING");
const model = genAI.getGenerativeModel({ 
    model: "gemini-1.5-flash",
    safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
    ]
});

app.use(express.static(path.join(__dirname, 'public')));

let chessProcess = null;
let currentOutputBuffer = '';
let moveHistory = []; 
let gameMode = 'PvP'; 
let aiDifficulty = 'Medium';
let isAiTurn = false;

function spawnEngine() {
    if (chessProcess) try { chessProcess.kill(); } catch (e) {}
    
    currentOutputBuffer = '';
    moveHistory = [];
    isAiTurn = false;

    chessProcess = spawn('./chess_engine');
    chessProcess.stdin.setEncoding('utf-8');

    chessProcess.stdout.on('data', (data) => {
        currentOutputBuffer += data.toString();
        processBuffer();
    });

    chessProcess.stderr.on('data', (data) => console.error(`[C++ Error]: ${data}`));
}

async function getAiMove() {
    if (!process.env.GEMINI_API_KEY) {
        io.emit('update', { error: "AI Error: No API Key found in .env" });
        return;
    }
    
    try {
        const prompt = `
        You are a chess engine playing Black.
        History: ${moveHistory.join(", ")}.
        Level: ${aiDifficulty}.
        Valid moves only. Output ONLY the move string (e.g., e7 e5). Do not explain.`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        let move = response.text().trim();
        
        const parts = move.split(/\s+/);
        if(parts.length >= 2) move = `${parts[0]} ${parts[1]}`;
        
        // Sanity check: Ensure move looks like "e7 e5"
        if (!/^[a-h][1-8] [a-h][1-8]$/.test(move)) {
             throw new Error("AI returned invalid format: " + move);
        }

        console.log(`AI Move: ${move}`);
        
        if(chessProcess) {
            chessProcess.stdin.write(`${move}\n`);
            moveHistory.push(move);
        }

    } catch (error) {
        console.error("Gemini API Error:", error.message);
        io.emit('update', { error: "AI Overloaded. Play for Black manually." });
        isAiTurn = false; 
    }
}

function processBuffer() {
    // Only process if we see the "turn" indicator (end of board)
    if (currentOutputBuffer.includes("'s turn")) {
        
        const lines = currentOutputBuffer.split('\n');
        const board = [];
        let error = null;

        if (currentOutputBuffer.includes("Error:")) {
            const match = currentOutputBuffer.match(/Error: (.*)/);
            if (match) error = match[1];
        }

        for (const line of lines) {
            const trimmed = line.trim();
            // Match lines starting with "Number |"
            if (/^\d\s*\|/.test(trimmed)) {
                const rowContent = trimmed.split('|')[1].trim(); 
                const cells = rowContent.split(/\s+/);
                const row = cells.map(c => c === '.' ? '' : c);
                if (row.length === 8) board.push(row);
            }
        }

        let turn = "White";
        if (currentOutputBuffer.includes("Black's turn")) turn = "Black";

        // IMPORTANT: We only emit if we actually found a board.
        if (board.length === 8) {
            io.emit('update', { board, turn, error, history: moveHistory });
            currentOutputBuffer = ''; // Clear buffer only on success
            
            if (gameMode === 'PvAI' && turn === 'Black' && !error) {
                isAiTurn = true;
                setTimeout(getAiMove, 500);
            } else {
                isAiTurn = false;
            }
        } 
        // If we found an error but NO board, we keep the buffer growing 
        // (Wait for C++ to finish printing). 
        // BUT our C++ fix ensures Error + Board always come together now!
    }
}

spawnEngine();

io.on('connection', (socket) => {
    // Send existing leaderboard
    db.getRecentGames((games) => socket.emit('leaderboard', games));

    // Handle Moves
    socket.on('makeMove', (move) => {
        if (gameMode === 'PvAI' && isAiTurn) return; 
        
        // Only add to history if it's a human move (AI adds its own)
        const moveStr = `${move.from} ${move.to}`;
        if(chessProcess) {
            chessProcess.stdin.write(`${moveStr}\n`);
            moveHistory.push(moveStr); 
        }
    });

    // Handle New Game
    socket.on('restartGame', (options) => {
        gameMode = options.mode || 'PvP';
        aiDifficulty = options.difficulty || 'Medium';
        // We don't need to store time/increment here for now, 
        // the frontend managers the clock logic.
        spawnEngine();
        setTimeout(() => processBuffer(), 500); 
    });

    // --- NEW: PAUSE HANDLERS ---
    socket.on('pauseGame', () => {
        io.emit('gamePaused'); // Tell everyone game is paused
    });

    socket.on('resumeGame', () => {
        io.emit('gameResumed'); // Tell everyone game is live
    });
    // ----------------------------

    socket.on('gameOver', (result) => {
        db.saveGame(result.white, result.black, result.winner, gameMode);
        db.getRecentGames((games) => io.emit('leaderboard', games));
    });
});

server.listen(3000, () => console.log('Server running on port 3000'));
