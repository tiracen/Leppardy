function BuzzedScreen({ buzzedPlayer, judgeAnswer, readOnly = false }) {
  return (
    <div className="buzzed-screen">

      <h2 className="buzzed-text">
        {buzzedPlayer.name} has buzzed in!
      </h2> 

      {!readOnly && (
        <div className="buzzed-controls">

          <button onClick={function() {
            judgeAnswer(true)
          }}>
            Correct
          </button>

          <button onClick={function() {
            judgeAnswer(false)
          }}>
            Incorrect
          </button>

        </div>
      )}
    </div>
  )
}

export default BuzzedScreen