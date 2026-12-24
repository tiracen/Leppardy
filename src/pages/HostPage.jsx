import { useState, useEffect } from 'react'
import socket from '../socket'
import '../App.css'
import defaultCategories from '../categories.json'
import Scoreboard from '../components/Scoreboard'
import Board from '../components/Board'
import GameHeader from '../components/GameHeader'
import QuestionScreen from '../components/QuestionScreen'
import BuzzedScreen from '../components/BuzzedScreen'
import BoostScreen from '../components/BoostScreen'


function HostPage() {

  const [selectedClue, setSelectedClue] = useState(null)

  const [roomCode, setRoomCode] = useState(null)

  const [recovering, setRecovering] = useState(
    () => localStorage.getItem("leppardyHost") !== null
  );

  const [connectionError, setConnectionError] = useState("");

  const [answerRevealed, setAnswerRevealed] = useState(false)

  const [usedClues, setUsedClues] = useState([])

  const [gamePhase, setGamePhase] = useState('board')

  const [players, setPlayers] = useState([])

  const [buzzedPlayer, setBuzzedPlayer] = useState(null)
  const [lockedOutPlayers, setLockedOutPlayers] = useState([])

  const [categories, setCategories] = useState(defaultCategories)

  const [gameStarted, setGameStarted] = useState(false)

  //json importing
  async function importQuestions(event) {
    const file = event.target.files[0]

    if (!file) {
      return
    }

    try {
      const fileText = await file.text()
      const newCategories = JSON.parse(fileText)

      socket.emit("importQuestions", {
        roomCode: roomCode,
        categories: newCategories
      })
      setSelectedClue(null)
      setAnswerRevealed(false)
    } catch (error) {
      alert('Invalid JSON file!')
    }
  }


  function selectClue(clue) {
    socket.emit("selectClue", {
      roomCode: roomCode,
      clueId: clue.id
    })
  }

  function submitWager(playerId, amount) {
    socket.emit("submitWager", {
      roomCode: roomCode,
      playerId: playerId,
      wager: amount
    })
  }

  function createGame() {
    socket.emit("createGame");
  }

  function revealAnswer(){
    socket.emit("revealAnswer", roomCode)
  }

  function startGame() {
    socket.emit("startGame", roomCode);
  }

  function skipQuestion(){
    socket.emit("skipQuestion", roomCode)
  }

  function judgeAnswer(correct) {
    socket.emit("judgeAnswer", {
      roomCode: roomCode,
      correct: correct,
    })
  }
  function deleteRoom() {
    const confirmed = window.confirm(
      "Are you sure you want to delete this room?"
    )

    if (confirmed && socket.connected) {
      socket.emit("deleteRoom", roomCode)
    }
  }

  useEffect(function() {

    function handleRoomDeleted() {
      localStorage.removeItem("leppardyHost")

      setRoomCode(null)
      setPlayers([])
      setGameStarted(false)
      setGamePhase("board")
      setSelectedClue(null)
      setUsedClues([])
      setBuzzedPlayer(null)
      setLockedOutPlayers([])
      setAnswerRevealed(false)
      setCategories(defaultCategories)
      setRecovering(false)
      setConnectionError("")
    }
    socket.on("roomDeleted", handleRoomDeleted)

    function handleGameCreated(data) {
      setRoomCode(data.roomCode);

      localStorage.setItem(
        "leppardyHost",
        JSON.stringify({
          roomCode: data.roomCode,
          hostToken: data.hostToken
        })
      );

      socket.emit("importQuestions", {
        roomCode: data.roomCode,
        categories: defaultCategories
      });
    }


    function handleGameState(gameState){
      setRoomCode(gameState.roomCode)
      setPlayers(gameState.players)
      setGameStarted(gameState.gameStarted)
      setGamePhase(gameState.gamePhase)
      setSelectedClue(gameState.selectedClue)
      setUsedClues(gameState.usedClues)
      setBuzzedPlayer(gameState.buzzedPlayer)
      setLockedOutPlayers(gameState.lockedOutPlayers)
      setAnswerRevealed(gameState.answerRevealed)
      setCategories(gameState.categories)
    }

    function handleConnect() {
      const savedHost = localStorage.getItem("leppardyHost");

      if (!savedHost) {
        setRecovering(false);
        return;
      }

      const session = JSON.parse(savedHost);

      setRecovering(true);

      socket.emit("reconnectHost", {
        roomCode: session.roomCode,
        hostToken: session.hostToken
      });
    }

    function handleDisconnect() {
      if (localStorage.getItem("leppardyHost")) {
        setRecovering(true);
      }
    }

    function handleHostReconnected(code) {
      setRoomCode(code);
      setRecovering(false);
      setConnectionError("");
    }

    function handleHostReconnectError(message) {
      localStorage.removeItem("leppardyHost");

      setRoomCode(null);
      setRecovering(false);
      setConnectionError(message);
    }

    function handleHostSessionReplaced() {
      setRoomCode(null);
      setRecovering(false);
      setConnectionError("Host session opened in another tab.");
    }

    socket.on("gameCreated", handleGameCreated);
    socket.on("gameState", handleGameState);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("hostReconnected", handleHostReconnected);
    socket.on("hostReconnectError", handleHostReconnectError);
    socket.on("hostSessionReplaced", handleHostSessionReplaced);

    if (socket.connected) {
      handleConnect();
    }

    return function() {
      socket.off("gameCreated", handleGameCreated);
      socket.off("gameState", handleGameState);
      socket.off("roomDeleted", handleRoomDeleted)
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("hostReconnected", handleHostReconnected);
      socket.off("hostReconnectError", handleHostReconnectError);
      socket.off("hostSessionReplaced", handleHostSessionReplaced);
    };

  }, []);



  function updateScore(playerID, amount){
    socket.emit("adjustScore", {
      roomCode: roomCode,
      playerId: playerID,
      amount: amount
    })
  }

  if (recovering) {
    return (
      <div className="create-game-screen">
        <h1>Leppardy</h1>
        <p>Reconnecting to your game...</p>
      </div>
    );
  }
  if (roomCode === null) {
    return (
      <div className="create-game-screen">
        <h1>Leppardy</h1>

        {connectionError && (
          <p>{connectionError}</p>
        )}
        <button onClick={createGame}>
          Create Game
        </button>
      </div>
    );
  }

  if (!gameStarted) {
    return (
      <div className="lobby-screen">
        <GameHeader importQuestions={importQuestions} />
        <h1>Room Code: {roomCode}</h1>

        <h2>Players ({players.length})</h2>

        {players.map(function(player) {
          return (
            <p key={player.id}>{player.name}</p>
          );
        })}

        <button
          onClick={startGame}
          disabled={players.length === 0}
        >
          Start Game
        </button>
        <button className="delete-room-button" onClick={deleteRoom}>
          Delete Room
        </button>
      </div>
    );
  }

  //displaying app
  return (

    <main className="game">


      {
        gamePhase === 'board' && (

          <Board categories={categories} selectClue={selectClue} usedClues={usedClues} />

        )

      }


      {
        gamePhase === 'reading' && (

          <QuestionScreen selectedClue={selectedClue} revealAnswer={revealAnswer} answerRevealed={answerRevealed} skipQuestion={skipQuestion} />

        )

      }

      {
        gamePhase === 'buzzed' && buzzedPlayer !== null && (
          <BuzzedScreen buzzedPlayer={players.find(p => p.id === buzzedPlayer)}
          judgeAnswer={judgeAnswer} />
        )
      }

      {
        gamePhase === "boost" && (
          <BoostScreen
            players = {players}
            submitWager={submitWager}
          />
        )
      }

      <Scoreboard players={players} updateScore={updateScore} />
      <button className="delete-room-button" onClick={deleteRoom}>
        Delete Room
      </button>


    </main>

  )

}


export default HostPage
