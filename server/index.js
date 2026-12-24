const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { randomUUID } = require("crypto");

const app = express();
const server = http.createServer(app);

const games = {}; // Store game state for each game ID
const cleanupTimers = {};
const ROOM_TIMEOUT = 30 * 60 * 1000;

function generateRoomCode() {
  let code;

  do {
    code = Math.floor(1000 + Math.random() * 9000).toString();
  } while (games[code] !== undefined);

  return code;
}

const io = new Server(server, {
  cors: {
    origin: [
      "http://localhost:5173",
      "http://192.168.68.50:5173",
      "https://leppardy.vercel.app",
      "https://tiracen.space",
      "https://www.tiracen.space"
    ],
    methods: ["GET", "POST"]
  }
})

app.get("/", function(req, res) {
  res.send("Leppardy server is running!");
});

function endQuestion(roomCode) {
  const game = games[roomCode]
  if (!game || game.selectedClue === null){
    return
  }
  game.usedClues.push(game.selectedClue.id)
  game.selectedClue = null
  game.buzzedPlayer = null
  game.buzzersOpen = false
  game.lockedOutPlayers = []
  io.to(roomCode).emit("questionEnded", game.usedClues)
  game.gamePhase = "board"
  game.answerRevealed = false
  game.wagerPlayer = null
  game.wager = null
  broadcastGameState(roomCode)
}

function cancelRoomCleanup(roomCode) {
  if (cleanupTimers[roomCode]) {
    clearTimeout(cleanupTimers[roomCode]);
    delete cleanupTimers[roomCode];
  }
}

function scheduleRoomCleanup(roomCode) {
  if (!games[roomCode]) {
    return;
  }

  const room = io.sockets.adapter.rooms.get(roomCode);

  if (room && room.size > 0) {
    return;
  }

  if (cleanupTimers[roomCode]) {
    return;
  }

  console.log("Room abandoned:", roomCode);

  cleanupTimers[roomCode] = setTimeout(function() {
    const room = io.sockets.adapter.rooms.get(roomCode);

    if (!room || room.size === 0) {
      delete games[roomCode];
      console.log("Abandoned room deleted:", roomCode);
    }

    delete cleanupTimers[roomCode];
  }, ROOM_TIMEOUT);
}

function findClue(categories, clueId){
  for (const category of categories){
    for (const clue of category.clues){
      if (clue.id === clueId){
        return clue
      }
    }
  }
  return null
}

function broadcastGameState(roomCode){
  const game = games[roomCode]
  if (!game){return}
  const publicCategories = game.categories.map(function(category){
    return {
      ...category,
      clues: category.clues.map(function (clue){
        return {
          id: clue.id,
          value: clue.value
        }
      })
    }
  })
  let publicClue = null
  if(game.selectedClue !== null){
    publicClue = {
      id: game.selectedClue.id,
      value: game.selectedClue.value,
    }
  }
  if (game.gamePhase === "reading"){
    publicClue.question = game.selectedClue.question
  }
  if (game.answerRevealed){
    publicClue.answer = game.selectedClue.answer
  }
  const gameState = {
    roomCode: roomCode,
    players: game.players,
    gameStarted: game.gameStarted,
    buzzedPlayer: game.buzzedPlayer,
    buzzersOpen: game.buzzersOpen,
    lockedOutPlayers: game.lockedOutPlayers,
    usedClues: game.usedClues,
    answerRevealed: game.answerRevealed,
    gamePhase: game.gamePhase,
    categories: publicCategories,
    selectedClue: publicClue,
    wager: game.wager,
    wagerPlayer: game.wagerPlayer
  }
  io.to(roomCode).emit("gameState", gameState)
}

io.on("connection", function(socket) {
  console.log("Client connected:", socket.id);

  socket.on("disconnect", function() {
    console.log("Client disconnected:", socket.id);

    const roomCode = socket.data.roomCode;
    const game = games[roomCode];

    if (!game) {
      return;
    }

    const player = game.players.find(
      p => p.socketId === socket.id
    );

    if (player) {
      player.connected = false;
      player.socketId = null;
    }

    broadcastGameState(roomCode);
    scheduleRoomCleanup(roomCode);
  });

  socket.on("reconnectPlayer", function(data) {
    const roomCode = data.roomCode;
    const reconnectToken = data.reconnectToken;

    const game = games[roomCode];

    if (!game || !game.playerTokens) {
      socket.emit("reconnectError", "Game no longer exists");
      return;
    }

    const playerId = game.playerTokens[reconnectToken];

    const player = game.players.find(
      p => p.id === playerId
    );

    if (!player) {
      socket.emit("reconnectError", "Player not found");
      return;
    }

    const oldSocket = io.sockets.sockets.get(player.socketId);

    if (oldSocket && oldSocket.id !== socket.id) {
      oldSocket.leave(roomCode);
      oldSocket.data.roomCode = null;
    }

    player.socketId = socket.id;
    player.connected = true;

    socket.join(roomCode);
    cancelRoomCleanup(roomCode);
    socket.data.roomCode = roomCode;

    socket.emit("gameJoined", {
      ...player,
      roomCode: roomCode,
      reconnectToken: reconnectToken
    });

    broadcastGameState(roomCode);
  });

  socket.on("revealAnswer", function(roomCode) {
    const game = games[roomCode]
    if (!game){return}
    if(game.hostId !== socket.id){
      return
    }
    if(game.selectedClue === null){return}
    game.answerRevealed = true
    game.buzzersOpen = false
    broadcastGameState(roomCode)
  })

  socket.on("submitWager", function (data){
    const roomCode = data.roomCode
    const playerId = data.playerId
    const wager = data.wager

    const game = games[roomCode]

    if(!game){return}
    if(game.hostId !== socket.id){return}
    if(game.gamePhase !== "boost"){return}

    const player = game.players.find(function(player){
      return player.id === playerId
    })
    if(!player){return}

    if (!Number.isInteger(wager)){
      return
    }
    if (wager <0){return}

    game.wagerPlayer = player.id
    game.wager = wager
    game.gamePhase = "reading"
    game.buzzersOpen = false
    broadcastGameState(roomCode)

    broadcastGameState(roomCode)
  })

  socket.on("startGame", function(roomCode) {
    const game = games[roomCode];

    if (!game) {
      console.log("Game not found for room code:", roomCode);
      return;
    }

    if (game.hostId !== socket.id) {
      console.log("Unauthorized startGame attempt by:", socket.id);
      return;
    }

    if (game.players.length === 0 || game.gameStarted) {
      console.log("Cannot start game. Either no players or game already started.");
      return;
    }

    game.gameStarted = true;

    io.to(roomCode).emit("gameStarted");
    broadcastGameState(roomCode)
  });

  socket.on("buzz", function() {
    const roomCode = socket.data.roomCode;
    const game = games[roomCode];
    if (!game){
      console.log("Game not found for room code:", roomCode);
      return;
    }
    if (!game.buzzersOpen) {
      console.log("Buzzers are not open for room code:", roomCode);
      return;
    }
    if (game.buzzedPlayer !== null) {
      console.log("A player has already buzzed in for room code:", roomCode);
      return;
    }
    if (!game.gameStarted){
      console.log("Game has not started yet for room code:", roomCode);
      return;
    }

    const player = game.players.find(p => p.socketId === socket.id);
    if (!player) {
      console.log("Player not found in game for room code:", roomCode);
      return;
    }
    if (game.lockedOutPlayers.includes(player.id)) {
      console.log("Player is locked out and cannot buzz for room code:", roomCode);
      return;
    }

    game.buzzedPlayer = player.id;
    game.buzzersOpen = false;
    game.gamePhase = 'buzzed'
    io.to(roomCode).emit("playerBuzzed", player);
    broadcastGameState(roomCode)
  })


  socket.on("createGame", function() {
    const roomCode = generateRoomCode();
    const hostToken = randomUUID();

    games[roomCode] = {
      hostId: socket.id,
      hostToken: hostToken,
      players: [],
      buzzedPlayer: null,
      gameStarted: false,
      buzzersOpen: false,
      lockedOutPlayers: [],
      selectedClue: null,
      usedClues: [],
      categories: [],
      gamePhase: "board",
      answerRevealed: false,
      wager: null,
      wagerPlayer: null
    };

    socket.join(roomCode);
    socket.data.roomCode = roomCode;

    socket.emit("gameCreated", {
      roomCode: roomCode,
      hostToken: hostToken
    });

    console.log("Game created:", roomCode);
    broadcastGameState(roomCode)
  });

  socket.on("importQuestions", function(data){
    const roomCode= data.roomCode
    const categories = data.categories
    const game = games[roomCode]
    if(!game){return}
    if(game.hostId !== socket.id){return}
    if(game.gameStarted){return}
    if(!Array.isArray(categories)){return}
    game.categories = categories.map(function(category, categoryIndex){
      return {
        ...category,
        clues: category.clues.map(function(clue, clueIndex){
          return {
            ...clue,
            id: categoryIndex + "-" + clueIndex
          }
        })
      }
    })
    game.usedClues = []
    socket.emit("questionsImported", game.categories)
    broadcastGameState(roomCode)
  })

  socket.on("joinGame", function(data) {
    const roomCode = data.roomCode;
    const playerName = data.playerName;

    const game = games[roomCode];

    if (!Object.hasOwn(games, roomCode)) {
      socket.emit("joinError", "Room not found");
      return;
    }

    if (typeof playerName !== "string" || playerName.trim() === "") {
      socket.emit("joinError", "Enter a valid name");
      return;
    }

    if (socket.data.roomCode) {
      socket.emit("joinError", "Already in a game");
      return;
    }

    if (game.gameStarted){
      socket.emit("joinError", "Game has already started");
      return;
    }

    const player = {
      id: randomUUID(),
      socketId: socket.id,
      name: playerName.trim(),
      score: 0,
      connected: true
    };
    const reconnectToken = randomUUID();

    game.players.push(player);
    if(!game.playerTokens){
      game.playerTokens = {}
    }
    game.playerTokens[reconnectToken] = player.id;

    socket.join(roomCode);
    cancelRoomCleanup(roomCode);
    socket.data.roomCode = roomCode;

    socket.emit("gameJoined", {
      ...player,
      roomCode: roomCode,
      reconnectToken: reconnectToken
    });

    io.to(roomCode).emit("playersUpdated", game.players);
    broadcastGameState(roomCode)
  });

  socket.on("selectClue", function(data){
    const roomCode = data.roomCode
    const clueId = data.clueId
    const game = games[roomCode]
    if(!game){
      return
    }
    if (game.hostId !== socket.id){
      return
    }
    if(!game.gameStarted){
      return
    }
    if (game.selectedClue !== null){return}
    const clue = findClue(game.categories, clueId)
    if(!clue){return}
    if (game.usedClues.includes(clue.id)){return}

    game.selectedClue = clue
    game.buzzedPlayer = null
    game.lockedOutPlayers = []
    game.answerRevealed = false
    game.wager = null
    if (clue.type === "boost"){
      game.gamePhase = "boost"
      game.buzzersOpen = false
    } else {
      game.gamePhase = "reading"
      game.buzzersOpen = true
      io.to(roomCode).emit("buzzersOpened", [])
    }

    broadcastGameState(roomCode)
  })

  socket.on("adjustScore", function(data) {
    const roomCode = data.roomCode
    const playerId = data.playerId
    const amount = data.amount

    const game = games[roomCode]

    if (!game) {
      return
    }
    if (game.hostId !== socket.id){
      return;
    }
    if (!Number.isFinite(amount)) {
      return;
    }
    const player = game.players.find(function(player){
      return player.id === playerId
    })
    if (!player){
      return;
    }
    player.score += amount
    io.to(roomCode).emit("playersUpdated", game.players)
    broadcastGameState(roomCode)
  })

  socket.on("skipQuestion", function(roomCode) {
    const game = games[roomCode]
    if (!game){
      return;
    }
    if (game.hostId !== socket.id){
      return
    }
    endQuestion(roomCode)
  })

  socket.on("judgeAnswer", function(data) {
    const roomCode = data.roomCode
    const correct = data.correct
    const game = games[roomCode]

    if (!game){
      return;
    }
    if (game.hostId !== socket.id){
      return;
    }
    if (game.buzzedPlayer === null){
      return;
    }
    if (game.selectedClue === null){
      return
    }
    const points = game.selectedClue.value
    if (typeof correct !== "boolean"){
      return;
    }
    if (!Number.isFinite(points) || points <= 0){
      return;
    }
    const player = game.players.find(function(player){
      return player.id === game.buzzedPlayer
    })
    if(!player){
      return;
    }
    if(correct){
      player.score += points
    } else {
      player.score -= points;
    }

    io.to(roomCode).emit("playersUpdated", game.players)
    if (correct){
      game.buzzersOpen = false
      game.buzzedPlayer = null
      game.answerRevealed = false
      game.gamePhase = "reading"
    } else {
      game.lockedOutPlayers.push(player.id)
      game.buzzedPlayer = null

      if (game.lockedOutPlayers.length === game.players.length) {
        game.buzzersOpen = false
        game.gamePhase = "reading"
      } else {
        game.buzzersOpen = true
        io.to(roomCode).emit(
          "buzzersOpened",
          game.lockedOutPlayers
        )
        game.answerRevealed = false
        game.gamePhase = 'reading'
      }
    }
    broadcastGameState(roomCode)

  })

  socket.on("joinDisplay", function(roomCode) {
    const game = games[roomCode];

    if (!game) {
      return;
    }

    if (socket.data.roomCode) {
      return;
    }

    socket.join(roomCode);
    socket.data.roomCode = roomCode;

    cancelRoomCleanup(roomCode);

    socket.emit("displayJoined", roomCode);
    broadcastGameState(roomCode);
  });

  socket.on("reconnectHost", function(data) {
    const roomCode = data.roomCode;
    const hostToken = data.hostToken;

    const game = games[roomCode];

    if (!game) {
      socket.emit("hostReconnectError", "Game no longer exists");
      return;
    }

    if (game.hostToken !== hostToken) {
      socket.emit("hostReconnectError", "Invalid host session");
      return;
    }

    const oldSocket = io.sockets.sockets.get(game.hostId);

    if (oldSocket && oldSocket.id !== socket.id) {
      oldSocket.leave(roomCode);
      oldSocket.data.roomCode = null;
      oldSocket.emit("hostSessionReplaced");
    }

    game.hostId = socket.id;

    socket.join(roomCode);
    cancelRoomCleanup(roomCode);
    socket.data.roomCode = roomCode;

    socket.emit("hostReconnected", roomCode);

    broadcastGameState(roomCode);
  });

  socket.on("leaveRoom", function() {
    const roomCode = socket.data.roomCode
    const game = games[roomCode]

    if (!game) {
      return
    }

    const player = game.players.find(function(player) {
      return player.socketId === socket.id
    })

    if (!player) {
      return
    }

    game.players = game.players.filter(function(p) {
      return p.id !== player.id
    })

    // Remove the player's reconnection token
    for (const token in game.playerTokens) {
      if (game.playerTokens[token] === player.id) {
        delete game.playerTokens[token]
      }
    }

    game.lockedOutPlayers = game.lockedOutPlayers.filter(
      id => id !== player.id
    )

    // Handle a player leaving while answering
    if (game.buzzedPlayer === player.id) {
      game.buzzedPlayer = null
      game.gamePhase = "reading"
      game.buzzersOpen = false
    }

    if (game.wagerPlayer === player.id) {
      game.wagerPlayer = null
      game.wager = null
      game.buzzersOpen = false
    }

    if (game.lockedOutPlayers.length === game.players.length) {
      game.buzzersOpen = false
    }

    socket.leave(roomCode)
      socket.data.roomCode = null

      socket.emit("roomLeft")

      broadcastGameState(roomCode)
      scheduleRoomCleanup(roomCode)
    })

    socket.on("deleteRoom", function(roomCode) {
    const game = games[roomCode]

    if (!game) {
      return
    }

    if (game.hostId !== socket.id) {
      return
    }

    io.to(roomCode).emit("roomDeleted")

    const room = io.sockets.adapter.rooms.get(roomCode)

    if (room) {
      for (const socketId of room) {
        const client = io.sockets.sockets.get(socketId)

        if (client) {
          client.data.roomCode = null
        }
      }
    }

    io.in(roomCode).socketsLeave(roomCode)

    cancelRoomCleanup(roomCode)
    delete games[roomCode]
  })
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, "0.0.0.0", function() {
  console.log(`Server running on port ${PORT}`);
});