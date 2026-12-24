import PlayerCard from './PlayerCard'

function Scoreboard({ players, updateScore, readOnly = false }) {
  return (
    <div className="scoreboard">
      {players.map(function(player){
          return (
            <PlayerCard
              key={player.id}
              player={player}
              updateScore={updateScore}
              readOnly={readOnly}
            />
          )
        }
        )}
      </div>
  )
  
}
export default Scoreboard