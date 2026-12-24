import { io } from "socket.io-client";

const socket = io(
  import.meta.env.VITE_SERVER_URL ||
  `http://${window.location.hostname}:3001`
);

console.log("Backend URL:", import.meta.env.VITE_SERVER_URL);

export default socket;