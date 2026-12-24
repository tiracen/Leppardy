function Board({ categories, selectClue, usedClues, readOnly = false }) {
  return (
    <div className="board">

      {categories.map(function(category, categoryIndex) {

        return (

          <div className="category-column" key={category.name}>

            <div className="category-header">
              <span>{category.name}</span>
            </div>


            {category.clues.map(function(clue, clueIndex) {


              const clueID = categoryIndex + '-' + clueIndex

              const questionHasBeenUsed = usedClues.includes(clueID)

              let buttonText = '$' + clue.value

              return (

                <button
                  className="clue-button"
                  key={clueID}
                  disabled={questionHasBeenUsed}

                  onClick={() => {
                    if (!readOnly) {
                      selectClue(clue)
                    }
                  }}
                >
                  <span>
                    {buttonText}
                  </span>

                </button>

              )

            })}

          </div>

        )

      })}

    </div>
  )
}
export default Board