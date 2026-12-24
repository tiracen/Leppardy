function QuestionScreen({ selectedClue, answerRevealed, revealAnswer, skipQuestion, readOnly = false }) {
  return (
    <div className="question-screen">

            {/* Display the dollar value of the question. */}

            <h2 className="question-text">
              ${selectedClue.value}
            </h2>


            {/* Display the question itself. */}

            <p className="answer-text">
              {selectedClue.question}
            </p>



            {/* Only display the answer if it has been revealed. */}


            {
              answerRevealed === true && (

                <p className="answer-text">
                  {selectedClue.answer}
                </p>

              )
            }



            {/* ---------------------------------- */}
            {/* QUESTION CONTROL BUTTONS           */}
            {/* ---------------------------------- */}

            {!readOnly && (
              <div className="question-controls">


                {/* Only show this button while the answer is hidden. */}


                {!answerRevealed && (

                    <button
                      onClick={revealAnswer}
                    >

                      Reveal Answer

                    </button>

                  )

                }



                {/* Return to the game board. */}


                <button onClick={skipQuestion}>

                  Return to Board

                </button>


              </div>
            )}

          </div>
  )
}
export default QuestionScreen