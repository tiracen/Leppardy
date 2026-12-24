import { io } from "socket.io-client"

const socket = io(`http://${window.location.hostname}:3001`)

socket.on("connect", function() {
  console.log("Connected to server:", socket.id)
})

socket.on("connect_error", function(error) {
  console.log("Connection failed:", error.message)
})

export default socket