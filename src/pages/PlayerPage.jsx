import { useState, useEffect } from "react";
import socket from "../socket";

function PlayerPage() {
  const [roomCode, setRoomCode] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState("");
  const [gameStarted, setGameStarted] = useState(false);
  const [canBuzz, setCanBuzz] = useState(false);

  function joinGame() {
    setError("");

    socket.emit("joinGame", {
      roomCode: roomCode.trim(),
      playerName: playerName
    });

  }

  function handleBuzz() {
    if (socket.connected && canBuzz) {
      socket.emit("buzz");
    }
  }
  function leaveRoom() {
    if (socket.connected) {
      socket.emit("leaveRoom")
    }
  }

  useEffect(function() {

    function handleRoomLeft() {
      localStorage.removeItem("leppardyPlayer")

      setJoined(false)
      setGameStarted(false)
      setCanBuzz(false)
      setRoomCode("")
      setError("")
    }

    function handleRoomDeleted() {
      handleRoomLeft()
      setError("The host has deleted the room.")
    }
    socket.on("roomLeft", handleRoomLeft)
    socket.on("roomDeleted", handleRoomDeleted)

    function handleGameJoined(player) {
      setJoined(true);
      setPlayerName(player.name);
      setRoomCode(player.roomCode);
      setError("");

      localStorage.setItem(
        "leppardyPlayer",
        JSON.stringify({
          playerId: player.id,
          roomCode: player.roomCode,
          reconnectToken: player.reconnectToken
        })
      );
    }

    function handleConnect() {
      const savedPlayer = localStorage.getItem("leppardyPlayer");

      if (!savedPlayer) {
        return;
      }

      const session = JSON.parse(savedPlayer);

      socket.emit("reconnectPlayer", {
        roomCode: session.roomCode,
        reconnectToken: session.reconnectToken
      });
    }

    function handleDisconnect() {
      setCanBuzz(false);
    }

    function handleReconnectError(message) {
      localStorage.removeItem("leppardyPlayer");
      setJoined(false);
      setCanBuzz(false);
      setError(message);
    }

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("reconnectError", handleReconnectError);

    if (socket.connected) {
      handleConnect();
    }

    function handleJoinError(message) {
      setError(message);
    }

    function handleGameState(gameState) {
      setGameStarted(gameState.gameStarted);

      const savedPlayer = localStorage.getItem("leppardyPlayer");

      if (!savedPlayer) {
        setCanBuzz(false);
        return;
      }

      const session = JSON.parse(savedPlayer);

      const lockedOut = gameState.lockedOutPlayers.includes(
        session.playerId
      );

      setCanBuzz(
        socket.connected &&
        gameState.buzzersOpen &&
        !lockedOut
      );
    }

    

    socket.on("gameJoined", handleGameJoined);
    socket.on("joinError", handleJoinError);
    socket.on("gameState", handleGameState)

    return function() {
      socket.off("gameJoined", handleGameJoined);
      socket.off("joinError", handleJoinError);
      socket.off("gameState", handleGameState);
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("reconnectError", handleReconnectError);
      socket.off("roomLeft", handleRoomLeft)
      socket.off("roomDeleted", handleRoomDeleted)
    };

  }, []);

  useEffect(function() {
    function handleKeyDown(event) {
      if (event.code !== "Space") {
        return;
      }

      if (!joined || !gameStarted) {
        return;
      }

      event.preventDefault();

      if (event.repeat) {
        return;
      }

      if (socket.connected && canBuzz) {
        socket.emit("buzz");
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return function() {
      window.removeEventListener("keydown", handleKeyDown);
    };

  }, [joined, gameStarted, canBuzz]);

  if (joined) {
    return (
      <div>
        <h1>Welcome, {playerName}!</h1>
        <h2>Room: {roomCode}</h2>

        {gameStarted ? (
          <button
            className="buzz-button"
            onClick={handleBuzz}
            disabled={!canBuzz}
          >
            {canBuzz ? "BUZZ IN" : "LOCKED"}
          </button>
        ) : (
          <p>Waiting for the host...</p>
        )}
        <button onClick={leaveRoom}>
          Leave Room
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1>Join Game</h1>

      <input
        placeholder="Room Code"
        value={roomCode}
        onChange={function(event) {
          setRoomCode(event.target.value);
        }}
      />

      <input
        placeholder="Your Name"
        value={playerName}
        onChange={function(event) {
          setPlayerName(event.target.value);
        }}
      />

      <button onClick={joinGame}>
        Join Game
      </button>

      <p>{error}</p>
    </div>
  );
}

export default PlayerPage;