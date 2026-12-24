import { useState } from 'react'

function PlayerCard({ player, updateScore, readOnly = false }) {

  const [text, setText] = useState('')

  function getScoreAmount() {

    return Number(text)
  }

  return (
    <div className="player-card">
      <h2><span>{player.name}</span></h2>
      <p><span>${player.score}</span></p>

      {!readOnly && (

        <div className="score-controls">

          <button onClick={() => {
            updateScore(player.id, -getScoreAmount())
          }}>
            -
          </button>

          <input
            className="score-input"
            type="number"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={0}
          />

          <button onClick={() => {
            updateScore(player.id, +getScoreAmount())
          }}>
            +
          </button>

        </div>
      )}

    </div>
  )
}

export default PlayerCard