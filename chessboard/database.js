// database.js
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./chess_data.db');

db.serialize(() => {
    // Create a table to store game results
    db.run(`CREATE TABLE IF NOT EXISTS games (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        white_player TEXT,
        black_player TEXT,
        winner TEXT,
        mode TEXT,
        date DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

function saveGame(white, black, winner, mode) {
    db.run(`INSERT INTO games (white_player, black_player, winner, mode) VALUES (?, ?, ?, ?)`, 
        [white, black, winner, mode]);
}

function getRecentGames(callback) {
    db.all("SELECT * FROM games ORDER BY date DESC LIMIT 10", [], (err, rows) => {
        if (err) callback([]);
        else callback(rows);
    });
}

module.exports = { saveGame, getRecentGames };
