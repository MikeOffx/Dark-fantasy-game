# CRYPT DEPTHS — Action MVP v0.2

Dark-fantasy action roguelike prototype for Telegram Mini Apps.

## Run
- Node.js 20+
- `npm install`
- `npm run dev`

## Build
`npm run build`

## Controls
- Move: left/right arrows or A/D on desktop; touch arrows in Telegram.
- Attack: Space/J or ATTACK button.
- Dodge: dodge button.
- Potion: heals 35 HP.
- Weapon upgrade: spend 30 shards for +4 damage.

## Implemented
- Real-time movement and enemy pursuit.
- Enemy wind-up telegraph and attack resolution.
- Range-based attacks, stamina, dodge, health and potions.
- Enemy variety, scaling health/damage, boss every fourth kill.
- Shard rewards, weapon upgrades, floor progression.
- Local persistence and Telegram WebApp expand/theme setup.

## Production notes
This is a client-side MVP. LocalStorage saves progress only on the current browser/device and is not tamper-proof. Before public launch, add a backend, validate Telegram `initData` server-side, persist player state remotely, and test combat timing on actual Telegram clients.
