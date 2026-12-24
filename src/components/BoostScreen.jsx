import { useState } from "react"

function BoostScreen({
  players,
  submitWager,
  readOnly = false
}) {
  const [selectedPlayerId, setSelectedPlayerId] = useState(null)
  const [amount, setAmount] = useState("")

  const selectedPlayer = players.find(function(player) {
    return player.id === selectedPlayerId
  })

  function selectPlayer(playerId) {
    setSelectedPlayerId(playerId)
    setAmount("")
  }

  function handleSubmit() {
    if (!selectedPlayer || amount.trim() === "") {
      return
    }

    const wager = Number(amount)
    const maxWager = Math.max(selectedPlayer.score, 1000)

    if (!Number.isInteger(wager)) {
      return
    }

    if (wager < 0 || wager > maxWager) {
      return
    }

    submitWager(selectedPlayerId, wager)
  }

  return (
    <div className="boost-screen">
      <h1>BOOST!</h1>

      {!readOnly && (
        <div className="boost-controls">
          <h2>Select a player</h2>

          {players.map(function(player) {
            return (
              <button
                key={player.id}
                className={
                  selectedPlayerId === player.id
                    ? "selected-player"
                    : ""
                }
                onClick={() => selectPlayer(player.id)}
              >
                {player.name}
              </button>
            )
          })}

          {selectedPlayer && (
            <div className="wager-controls">
              <h2>{selectedPlayer.name}</h2>

              <p>
                Maximum: {Math.max(selectedPlayer.score, 1000)}
              </p>

              <input
                type="number"
                min={0}
                max={Math.max(selectedPlayer.score, 1000)}
                value={amount}
                onChange={event => setAmount(event.target.value)}
                placeholder="Enter amount"
              />

              <button onClick={handleSubmit}>
                Confirm
              </button>
            </div>
          )}
        </div>
      )}

      {readOnly && (
        <p>Waiting for the host...</p>
      )}
    </div>
  )
}

export default BoostScreen