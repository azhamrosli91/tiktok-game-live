import { startLiveSocket } from './live-socket.mjs'
import { ControlEvent, TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector'

const username = process.argv[2]?.trim().replace(/^@/, '')
if (!username || !/^[\w.]{1,24}$/.test(username)) {
 console.error('Usage: npm run tiktok -- @your_tiktok_username')
 process.exit(1)
}

let socket
const connection = new TikTokLiveConnection(username, { processInitialData: false })
const seen = new Set()
const seenGifts = new Map()

for (const [eventType, type, label] of [
 [WebcastEvent.CHAT, 'comment', 'comment'],
 [WebcastEvent.LIKE, 'reaction', 'reaction (like)'],
]) {
 connection.on(eventType, ({user}) => {
  const handle = user?.displayId || user?.uniqueId
  const viewerId = user?.id || user?.userId || handle?.toLowerCase()
  if (viewerId) {
   socket.publish({type, source:'tiktok', viewerId:String(viewerId), username:handle || user?.nickname})
  }
  const viewer = handle ? ` from ${JSON.stringify('@' + handle)}` : ''
  console.info(`[${new Date().toISOString()}] TikTok ${label}${viewer}`)
 })
}

connection.on(WebcastEvent.GIFT, event => {
 const {user,gift,extendedGiftInfo,groupId,common,orderId,repeatCount} = event
 const streak = gift?.combo || Number(gift?.type || extendedGiftInfo?.type) === 1
 const senderId = user?.id || user?.displayId || user?.uniqueId
 const groupKey = senderId && groupId && groupId !== '0' ? `${senderId}:${event.giftId}:${groupId}` : ''
 const key = (streak && groupKey) || common?.msgId || orderId
 const previousCoins = key ? seenGifts.get(key) : undefined
 const unitValue = Number(gift?.diamondCount || extendedGiftInfo?.diamondCount || extendedGiftInfo?.diamond_count)
 const quantity = Number.isSafeInteger(repeatCount) && repeatCount > 0 ? repeatCount : 1
 const totalValue = unitValue * quantity
 const coins = Number.isSafeInteger(totalValue) ? Math.max(0,totalValue-(previousCoins ?? 0)) : 0
 if (previousCoins !== undefined && (!streak || coins === 0)) return
 const name = user?.displayId || user?.uniqueId || user?.nickname
 const type = previousCoins === undefined ? 'gift' : 'gift-coins'
 const result = socket.publish({type, source:'tiktok', viewerId:senderId && String(senderId), username:name, coins})
 if (key && result !== 'queue full') seenGifts.set(key,(previousCoins ?? 0)+coins)
 const sender = name ? ` from ${JSON.stringify('@' + name)}` : ''
 console.info(`[${new Date().toISOString()}] TikTok gift ${JSON.stringify(gift?.name || extendedGiftInfo?.name || event.giftId)}${sender}: +${coins} coins (${result})`)
})

connection.on(WebcastEvent.MEMBER, ({user, userId, action}) => {
 // The connector's v3 schema identifies joins as action 1.
 if (action !== 1) return
 const handle = (user?.displayId || user?.uniqueId)?.trim()
 const id = user?.id || userId || user?.userId || handle?.toLowerCase()
 if (!id || seen.has(id)) return
 const name = handle || user?.nickname?.trim() || String(id)
 const result = socket.publish({type:'join', source:'tiktok', viewerId:String(id), username:name})
 if (result !== 'queue full') seen.add(id)
})

connection.on(ControlEvent.ERROR, error => console.error('TikTok connector:', error.message ?? error))
connection.on(ControlEvent.DISCONNECTED, () => console.log('TikTok LIVE disconnected. Restart the bridge to reconnect.'))
try {
 socket = await startLiveSocket()
 console.log(`Game WebSocket listening on ws://127.0.0.1:${socket.port}`)
 const state = await connection.connect()
 console.log(`Listening for viewer joins on @${username} (room ${state.roomId}).`)
} catch (error) {
 socket?.close()
 console.error('Connection failed:', error.message)
 process.exitCode = 1
}
