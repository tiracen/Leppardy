import { BrowserRouter, Routes, Route } from "react-router-dom";

import HomePage from "./pages/HomePage";
import HostPage from "./pages/HostPage";
import DisplayPage from "./pages/DisplayPage";
import PlayerPage from "./pages/PlayerPage";
import './socket'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/host" element={<HostPage />} />
        <Route path="/display" element={<DisplayPage />} />
        <Route path="/play" element={<PlayerPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;