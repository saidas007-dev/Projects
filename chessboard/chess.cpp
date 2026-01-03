#include <bits/stdc++.h>
using namespace std;

enum Color { WHITE, BLACK };

// Base Class for Pieces
class Piece {
protected:
  Color color;
  string name;

public:
  Piece(Color c, string n) : color(c), name(n) {}
  virtual ~Piece() {}
  Color getColor() { return color; }
  string getName() { return name; }
  virtual char getSymbol() = 0;
  virtual bool isValidMove(int r1, int c1, int r2, int c2, Piece *board[8][8]) = 0;
};

// Derived Classes
class Pawn : public Piece {
public:
  Pawn(Color c) : Piece(c, "Pawn") {}
  char getSymbol() override { return (color == WHITE ? 'P' : 'p'); }

  bool isValidMove(int r1, int c1, int r2, int c2, Piece *board[8][8]) override {
    int dir = (color == WHITE ? -1 : 1);
    if (c1 == c2) {
      if (r2 == r1 + dir && board[r2][c2] == nullptr) return true;
      if ((color == WHITE && r1 == 6) || (color == BLACK && r1 == 1)) {
        if (r2 == r1 + 2 * dir && board[r1 + dir][c1] == nullptr && board[r2][c2] == nullptr)
          return true;
      }
    }
    if (abs(c2 - c1) == 1 && r2 == r1 + dir && board[r2][c2] != nullptr &&
        board[r2][c2]->getColor() != color)
      return true;
    return false;
  }
};

class Rook : public Piece {
public:
  Rook(Color c) : Piece(c, "Rook") {}
  char getSymbol() override { return (color == WHITE ? 'R' : 'r'); }
  bool isValidMove(int r1, int c1, int r2, int c2, Piece *board[8][8]) override {
    if (r1 != r2 && c1 != c2) return false;
    int dr = (r2 > r1) ? 1 : (r2 < r1 ? -1 : 0);
    int dc = (c2 > c1) ? 1 : (c2 < c1 ? -1 : 0);
    int r = r1 + dr, c = c1 + dc;
    while (r != r2 || c != c2) {
      if (board[r][c] != nullptr) return false;
      r += dr;
      c += dc;
    }
    return (board[r2][c2] == nullptr || board[r2][c2]->getColor() != color);
  }
};

class Knight : public Piece {
public:
  Knight(Color c) : Piece(c, "Knight") {}
  char getSymbol() override { return (color == WHITE ? 'N' : 'n'); }
  bool isValidMove(int r1, int c1, int r2, int c2, Piece *board[8][8]) override {
    int dr = abs(r2 - r1);
    int dc = abs(c2 - c1);
    if (!((dr == 2 && dc == 1) || (dr == 1 && dc == 2))) return false;
    return (board[r2][c2] == nullptr || board[r2][c2]->getColor() != color);
  }
};

class Bishop : public Piece {
public:
  Bishop(Color c) : Piece(c, "Bishop") {}
  char getSymbol() override { return (color == WHITE ? 'B' : 'b'); }
  bool isValidMove(int r1, int c1, int r2, int c2, Piece *board[8][8]) override {
    if (abs(r2 - r1) != abs(c2 - c1)) return false;
    int dr = (r2 > r1) ? 1 : -1;
    int dc = (c2 > c1) ? 1 : -1;
    int r = r1 + dr;
    int c = c1 + dc;
    while (r != r2 && c != c2) {
      if (board[r][c] != nullptr) return false;
      r += dr;
      c += dc;
    }
    return (board[r2][c2] == nullptr || board[r2][c2]->getColor() != color);
  }
};

class Queen : public Piece {
public:
  Queen(Color c) : Piece(c, "Queen") {}
  char getSymbol() override { return (color == WHITE ? 'Q' : 'q'); }
  bool isValidMove(int r1, int c1, int r2, int c2, Piece *board[8][8]) override {
    if (r1 == r2 || c1 == c2) {
      Rook temp(color);
      return temp.isValidMove(r1, c1, r2, c2, board);
    }
    if (abs(r2 - r1) == abs(c2 - c1)) {
      Bishop temp(color);
      return temp.isValidMove(r1, c1, r2, c2, board);
    }
    return false;
  }
};

class King : public Piece {
public:
  King(Color c) : Piece(c, "King") {}
  char getSymbol() override { return (color == WHITE ? 'K' : 'k'); }
  bool isValidMove(int r1, int c1, int r2, int c2, Piece *board[8][8]) override {
    int dr = abs(r2 - r1);
    int dc = abs(c2 - c1);
    if (dr <= 1 && dc <= 1)
      return (board[r2][c2] == nullptr || board[r2][c2]->getColor() != color);
    return false;
  }
};

// Board Class
class Board {
private:
  Piece *board[8][8];
  Color currentTurn;

public:
  Board() {
    for (int i = 0; i < 8; i++) {
      for (int j = 0; j < 8; j++) board[i][j] = nullptr;
    }
    currentTurn = WHITE;

    for (int j = 0; j < 8; j++) {
      board[1][j] = new Pawn(BLACK);
      board[6][j] = new Pawn(WHITE);
    }
    board[0][0] = new Rook(BLACK); board[0][7] = new Rook(BLACK);
    board[7][0] = new Rook(WHITE); board[7][7] = new Rook(WHITE);
    board[0][1] = new Knight(BLACK); board[0][6] = new Knight(BLACK);
    board[7][1] = new Knight(WHITE); board[7][6] = new Knight(WHITE);
    board[0][2] = new Bishop(BLACK); board[0][5] = new Bishop(BLACK);
    board[7][2] = new Bishop(WHITE); board[7][5] = new Bishop(WHITE);
    board[0][3] = new Queen(BLACK); board[7][3] = new Queen(WHITE);
    board[0][4] = new King(BLACK); board[7][4] = new King(WHITE);
  }

  void display() {
    // This specific format is used by the Server to parse the board
    cout << "\n   A B C D E F G H\n";
    cout << "  -----------------\n";
    for (int i = 0; i < 8; i++) {
      cout << 8 - i << " |";
      for (int j = 0; j < 8; j++) {
        if (board[i][j] == nullptr) cout << ". ";
        else cout << board[i][j]->getSymbol() << " ";
      }
      cout << "| " << 8 - i << endl;
    }
    cout << "  -----------------\n";
    cout << "   A B C D E F G H\n\n";
    cout << (currentTurn == WHITE ? "White" : "Black") << "'s turn" << endl;
  }

  pair<int, int> notationToIndex(string pos) {
    int col = pos[0] - 'a';
    int row = 8 - (pos[1] - '0');
    return make_pair(row, col);
  }

  // FIXED: Removed 'cin' to prevent blocking the server. Auto-promotes to Queen.
  void promotePawn(int r, int c) {
    delete board[r][c];
    board[r][c] = new Queen(currentTurn); 
  }

  bool movePiece(string from, string to) {
    try {
      pair<int, int> src = notationToIndex(from);
      pair<int, int> dst = notationToIndex(to);
      int r1 = src.first; int c1 = src.second;
      int r2 = dst.first; int c2 = dst.second;

      if (r1 < 0 || r1 > 7 || c1 < 0 || c1 > 7 || r2 < 0 || r2 > 7 || c2 < 0 || c2 > 7)
         throw runtime_error("Out of bounds");

      if (board[r1][c1] == nullptr) throw runtime_error("No piece at source!");
      if (board[r1][c1]->getColor() != currentTurn) throw runtime_error("Not your turn!");
      if (!board[r1][c1]->isValidMove(r1, c1, r2, c2, board)) throw runtime_error("Invalid move!");

      delete board[r2][c2];
      board[r2][c2] = board[r1][c1];
      board[r1][c1] = nullptr;

      if (dynamic_cast<Pawn *>(board[r2][c2])) {
        if ((board[r2][c2]->getColor() == WHITE && r2 == 0) ||
            (board[r2][c2]->getColor() == BLACK && r2 == 7)) {
          promotePawn(r2, c2);
        }
      }

      currentTurn = (currentTurn == WHITE ? BLACK : WHITE);
      display(); // SUCCESS: Display new board
      return true;
    } catch (exception &e) {
      cout << "Error: " << e.what() << endl;
      display(); // ERROR: Display OLD board so UI doesn't freeze
      return false;
    }
  }

  ~Board() {
    for (int i = 0; i < 8; i++) {
      for (int j = 0; j < 8; j++) delete board[i][j];
    }
  }
};

int main() {
  setbuf(stdout, NULL); // Crucial for Node.js communication
  Board chessBoard;
  chessBoard.display();

  string from, to;
  while (true) {
    // Removed "Enter move" prompt to keep output clean for parser
    if (!(cin >> from)) break;
    if (from == "exit") break;
    if (!(cin >> to)) break;
    
    chessBoard.movePiece(from, to);
  }
  return 0;
}
