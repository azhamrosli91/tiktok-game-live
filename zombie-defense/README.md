# Homestead Siege prototype

This is a separate early prototype; it does not modify the Cozy Kopitiam application. From this folder run `npm install` and `npm run dev`, then open `/` for the portrait scene and `/simulator` in a second tab for local test events. Use the simulator page to open a test game in another tab of the same browser.

The live game starts empty. The scene uses actual Three.js geometry, a fixed camera, five frontline characters and a final defender, animated walking and aiming poses, queued local events, projectile travel, damage, home health and an automatic restart after home destruction. Gift coin thresholds select the requested zombie classes. Clean mode hides the HUD.

This is not the finished specification. There is no backend, persistent statistics, SignalR, official TikTok integration, durable event queue, real admin dashboard, defender damage or recovery, homeowner victory, comprehensive animation, audio, configuration, or performance validation. `/admin` currently opens the local simulator rather than an administration dashboard. The event simulator is browser-local and cannot be used as a production integration. Do not expose it as a LIVE service.

For LIVE viewer joins, run `npm run tiktok -- your_tiktok_username` while the account is live. The Node bridge logs joins and delivers them directly to the game at `ws://127.0.0.1:5174`. The dev server serves the game page.
