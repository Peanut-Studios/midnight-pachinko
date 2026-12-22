# Midnight Pachinko

z's request (2026-12-22): "incremental pachinko game. like im in a parlor", then "make pachinko incremental too". So: a true incremental at its core, seen from a stool in a real parlor.

**Pitch:** take a seat, turn the handle, win until the house shuts the machine, then take the next one.

**Setting and look:** Parlor Ginga, a rainy night in the late 1980s. First-person 3D (three.js): walnut, brass, warm tubes, 70s carpet, pink neon. Not pixel art, not the cartoon alley of Gachapon Alley.

## The loop
1. Shoot balls (hold, or wedge a coin in the handle). They fall through real nails. Shooting is free; only winnings count.
2. Balls won are the money. Spend them on the machine you sit at and on your own hands.
3. Win a machine's limit in one night and the house shuts it (打止). The next machine opens, paying about ten times more.
4. Regulars take the seats you leave and earn all the time, also while the page is closed (8 hours at most).
5. Prizes at the counter are permanent boosts.
6. Closing time (prestige): the night's balls become gold bars. Bars add 2% each to all payouts and buy lasting perks.
7. Beat Ginga to break the house. The parlor stays open after that.

## Skill
The dial is the skill. Each machine has a sweet spot (the green mark). Too weak misses the start pocket, too hard flies past everything. During a reel jackpot the gate is on the right, so shoot right. A player who never aims needs about half as long again.

## Machines
| No. | Name | Idea | Own upgrade | Base pay | Limit |
|---|---|---|---|---|---|
| 1 | Tulip Garden | All brass, no screen. Open all five tulips at once. | Deep roots: Open tulips catch one more ball before they shut | 1 | 3,000 |
| 2 | Big Wing | Side pockets flap the wings. Land a ball on them and hope for the V. | Tailwind: Wings stay open longer and more balls find the V | 9 | 110,000 |
| 3 | Lucky Bay | Feed the start pocket to spin the reels. Three of a kind opens the gate on the right. | Loose reels: Reels hit the jackpot more often | 110 | 4,500,000 |
| 4 | Dragon Matsuri | Jackpots can chain. Every link pays one more time over. | Drum spirit: Jackpots are more likely to continue | 1500 | 420,000,000 |
| 5 | Raijin | Every nail feeds the thunder gauge. Struck balls pay many times over. | Storm front: Thunder strikes sooner and harder | 23000 | 70,000,000,000 |
| 6 | Ginga | The house machine. The black hole splits balls, the reels chain, the tulips bloom. | Event horizon: One more ball comes out of the black hole | 380000 | 40,000,000,000,000 |

## Pace (pinned by the playtest)
The aiming bot beats machine 1 in about 3 minutes, first closes up at about 14 minutes and breaks the house in 43 to 46 minutes over 6 nights. The lazy bot takes about 66 minutes.

## Out of scope
Real money, ads, multiplayer, a leaderboard, more parlors.
