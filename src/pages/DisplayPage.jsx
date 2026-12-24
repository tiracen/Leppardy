import { useState, useEffect } from "react"
import socket from "../socket"
import Board from "../components/Board"
import Scoreboard from "../components/Scoreboard"
import QuestionScreen  from "../components/QuestionScreen"
import BuzzedScreen from "../components/BuzzedScreen"
import BoostScreen from "../components/BoostScreen"

function DisplayPage() {
  const [roomCode, setRoomCode] = useState("")
  const [joined, setJoined] = useState(false)
  const [error, setError] = useState("")
  const [gameState, setGameState] = useState(null)

  function joinDisplay() {
    socket.emit("joinDisplay", roomCode.trim())
  }

  useEffect(function() {
    function handleDisplayJoined(code) {
      setRoomCode(code)
      setJoined(true)
      setError("")
    }

    function handleDisplayError(message) {
      setError(message)
    }

    function handleGameState(updatedGameState) {
      setGameState(updatedGameState)
    }

    function handleRoomDeleted() {
      setJoined(false)
      setGameState(null)
      setRoomCode("")
      setError("The host has deleted the room.")
    }

    socket.on("displayJoined", handleDisplayJoined)
    socket.on("displayError", handleDisplayError)
    socket.on("gameState", handleGameState)
    socket.on("roomDeleted", handleRoomDeleted)

    return function() {
      socket.off("displayJoined", handleDisplayJoined)
      socket.off("displayError", handleDisplayError)
      socket.off("gameState", handleGameState)
      socket.off("roomDeleted", handleRoomDeleted)
    }
  }, [])

  function renderScreen() {
    if (!joined) {
      return (
        <div>
          <h1>Join as Display</h1>

          <input
            placeholder="Room Code"
            value={roomCode}
            onChange={event => setRoomCode(event.target.value)}
          />

          <button onClick={joinDisplay}>
            Join Display
          </button>

          <p>{error}</p>
        </div>
      )
    }

    if (gameState === null) {
      return <h1>Loading...</h1>
    }

    if (!gameState.gameStarted){
    return (
      <div className="display-lobby">
        <h1>Hii</h1>
        <h2>Room Code: {roomCode}</h2>
        <h3>Players</h3>

        {gameState.players.map(function(player){
          return (
            <p key={player.id}>{player.name}</p>
          )
        })}

        <p>give the host a minute :D</p>
      </div>
    )
  }

  return (
    <>
      {gameState.gamePhase === "board" && (
        <Board
          categories = {gameState.categories}
          usedClues={gameState.usedClues}
          readOnly={true}
        />
      )}
      {gameState.gamePhase === 'reading' && (
        <QuestionScreen
          selectedClue={gameState.selectedClue}
          answerRevealed={gameState.answerRevealed}
          readOnly={true}
        />
      )}
      {gameState.gamePhase === 'buzzed' && (
        <BuzzedScreen
          buzzedPlayer={gameState.players.find(function(player){
            return player.id === gameState.buzzedPlayer
          })}
          readOnly={true}
        />
      )}
      {gameState.gamePhase === "boost" && (
        <BoostScreen
          players={gameState.players}
          readOnly = {true}
        />
      )}
      <Scoreboard
        players={gameState.players}
        readOnly={true}
      />
    </>
  )
  }

  return (
    <div className="game">{renderScreen()}</div>
  )

}

export default DisplayPage