import { once } from 'node:events'
import { WebSocket, WebSocketServer } from 'ws'

export async function startLiveSocket(port = 5174) {
 const server = new WebSocketServer({
  host: '127.0.0.1',
  port,
  verifyClient: ({origin}) => /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin ?? ''),
 })
 await once(server, 'listening')
 const pending = []
 server.on('connection', client => {
  console.info(`[${new Date().toISOString()}] Browser game connected`)
  client.on('error', error => console.error('Game connection:', error.message))
  for (const message of pending.splice(0)) client.send(message)
 })
 return {
  port: server.address().port,
  publish(event) {
   const message = JSON.stringify(event)
   const clients = [...server.clients].filter(client => client.readyState === WebSocket.OPEN)
   for (const client of clients) client.send(message)
   if (clients.length) return 'sent to game'
   if (pending.length >= 500) return 'queue full'
   pending.push(message)
   return 'waiting for game'
  },
  close() {
   for (const client of server.clients) client.terminate()
   server.close()
  },
 }
}
