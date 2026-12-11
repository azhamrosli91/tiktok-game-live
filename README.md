# Cozy Kopitiam

An early chat-driven Malaysian kopitiam prototype with a React/Vite/PixiJS visual scene, a separate chat simulator, and a local ASP.NET Core/SignalR backend.

## Run locally

In two terminals from the repository root:

```powershell
npm install
dotnet run --project backend/Cozy.Server.csproj
```

```powershell
npm run dev
```

Open [the restaurant](http://127.0.0.1:5173/simulation) and [the chat simulator](http://127.0.0.1:5173/chat-simulator). Keep exactly one restaurant tab open: multiple renderers can replay the same active order. Send a comment from the chat simulator; use the same stable viewer ID when sending a gift. The server and Vite development server bind to localhost. The Vite proxy is necessary for the API and SignalR routes; `vite preview` by itself does not proxy them.

The demo-comment switch is off by default. When enabled, it generates local test comments every seven seconds. Normal comments and gifts remain internal; the restaurant has no visible UI.

## What works

The backend parses a limited configurable-in-code alias list, quantities after item names, and a few modifiers; stores normal and gift orders; processes gifts before orders as five-minute credits; deduplicates event IDs and cumulative gift streaks; enforces cooldown and quantity limits; and picks one priority order at a time, allowing a normal order after three priority orders. It broadcasts state changes through SignalR. Local JSON state is written atomically to `backend/data/state.json` and is excluded from Git. A rendering client claims work; closing it leaves an active order available for visual replay on reopening. Reset removes all local state and clear cancels waiting orders.

The simulation currently claims and renders one order at a time. A customer walks to a counter, timed station gestures play for each ordered quantity, and the order is marked complete after the visual sequence. This is an initial integration, not the complete requested system.

## Important limitations

- Storage is a single local JSON file, not PostgreSQL. It is intended for a single process on one machine. Back it up before updates. Durable database transactions and migrations remain to be implemented.
- Multiple restaurant tabs are not coordinated; use one. Animation acknowledgements and distributed leases are not implemented. A refresh restarts the current visual sequence, rather than recovering the precise step.
- The backend does not own individual cooking steps or customer positions. Cooking sequences are simplified and run serially in the renderer, with no resource-based parallel cooking, individual ingredient animations, or complete handoff animation. Only the supported alias subset in `backend/Program.cs` is recognized.
- The parser is rule-based and accepts short recognized food names; it does not fully understand conversational intent. The viewer ID entered in the test page is an internal simulator identifier, not a verified TikTok identity.
- There is no TikTok connection, external webhook authentication, production security, or OBS endurance verification. Do not expose this development server publicly.
- The background, counter and many cooking objects remain painted composite assets; customers use two cutout sprites. Full modular characters and animation atlases remain future work.

## Verification

`dotnet build backend/Cozy.Server.csproj` and `npm run build` compile the app. `npm test` runs legacy 3D walking tests, not the new order engine. `tests/chat-smoke.mjs` exercises parser and priority paths against a running server and **resets its data**. Run it only against a disposable server with `COZY_ALLOW_TEST_RESET=1` and optionally `COZY_TEST_URL` set.

## Art

Generated assets are in `public/art`. The built-in image generation tool was used for the painted kopitiam background, customers, hand, roti and elevated counter with griddle, nasi lemak compartments, wok and drinks. The layout reference images mentioned in the prior brief were not attached.

## Environment animation pass

`src/game/EnvironmentAnimationManager.ts` now owns continuous fan rotation and its shadow, shared wind/gust values, localized mesh deformation of foliage and blinds, subtle sunlight and bounded steam emitters. The fan was removed from the architecture artwork before adding the independent rotor, avoiding a static duplicate. Roti flipping now changes its height and elevation during the flip action. The latest brief requests no visible text, so the customer bubbles are hidden in the simulation.

This is a partial environment pass. The architecture still shares one deformable texture, and the counter still includes static food, utensils and a painted flame. Separate trunks, leaf groups, awning, equipment, ingredient quantities, empty idle wok, gas-fire states, pouring, plate handoff, outdoor vehicles, background staff, full skeletal animation and endurance/performance validation remain outstanding. Do not describe this as the complete dynamic environment specification.

The built-in image generation tool created `public/art/architecture-no-fan.png` by editing the existing background with the prompt to remove only the ceiling fan and reconstruct the ceiling, preserving composition and lighting. `public/art/fan-rotor.png` was generated with a prompt for an isolated transparent three-blade wooden Malaysian ceiling fan rotor in the same painted style.
