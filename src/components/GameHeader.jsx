function GameHeader({ importQuestions }) {
  return (
    <div className="game-header">

      <h1 className="game-title">
        hii
      </h1>

      <label className="import-button">
        ⇓
        <input
          type="file"
          accept=".json"
          onChange={importQuestions}
          hidden
        />
      </label>

    </div>
  )
}

export default GameHeader