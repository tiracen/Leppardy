import { Link } from "react-router-dom";

function HomePage() {
  return (
    <div className="home-page">
      <h1>Leppardy</h1>

      <Link to="/host">Host a Game</Link>
      <Link to="/play">Join a Game</Link>
      <Link to="/display">Spectate</Link>
    </div>
  );
}

export default HomePage;