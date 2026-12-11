export function giftTier(coins) {
 if (coins >= 5000) return {kind:'boss', count:1}
 if (coins >= 1000) return {kind:'giant', count:3}
 if (coins >= 500) return {kind:'giant', count:1}
 if (coins >= 100) return {kind:'armored', count:2}
 if (coins >= 20) return {kind:'helmet', count:3}
 if (coins >= 5) return {kind:'cap', count:2}
 return {kind:'fast', count:1}
}
