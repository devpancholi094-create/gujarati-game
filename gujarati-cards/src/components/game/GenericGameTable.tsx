'use client'
import { useState } from 'react'
import PlayingCard from './PlayingCard'
import { Card, SUITS, SUIT_SYMBOL, Suit } from '@/lib/games/deck'

interface Props {
  roomCode: string
  playerId: string
  nickname: string
  players: { id: string; nickname: string; seat_index: number }[]
  gameState: any
  isHost: boolean
  onUpdateState: (state: any) => Promise<void>
  onEndGame: () => void
}

export default function GenericGameTable({ playerId, players, gameState, onUpdateState, onEndGame, isHost }: Props) {
  const [selectedCard, setSelectedCard] = useState<Card | null>(null)
  const [message, setMessage] = useState('')
  const [acting, setActing] = useState(false)

  const state = gameState
  const myHand: Card[] = state.hands?.[playerId] || []
  const isMyTurn = state.currentPlayer === playerId && state.phase === 'playing'

  // For 420 bidding phase
  const isBidding = state.phase === 'bidding'
  const [bidAmount, setBidAmount] = useState(5)

  const sortedHand = [...myHand].sort((a, b) => {
    if (a.suit !== b.suit) return SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit)
    const val = (r: string) => r === 'A' ? 14 : parseInt(r) || { J: 11, Q: 12, K: 13 }[r] || 0
    return val(a.rank) - val(b.rank)
  })

  async function playCard(card: Card) {
    if (!isMyTurn || acting) return
    if (selectedCard?.id !== card.id) { setSelectedCard(card); return }
    setActing(true)
    setSelectedCard(null)

    try {
      // Generic trick play - follow led suit or play anything
      const ledSuit = state.ledSuit
      const hasLedSuit = ledSuit ? myHand.some((c: Card) => c.suit === ledSuit) : false
      if (ledSuit && hasLedSuit && card.suit !== ledSuit) {
        throw new Error(`Must follow suit: ${ledSuit}`)
      }

      const trick = [...(state.currentTrick || []), { playerId, card }]
      const newHand = myHand.filter((c: Card) => c.id !== card.id)
      const newHands = { ...state.hands, [playerId]: newHand }

      let newState = {
        ...state,
        hands: newHands,
        currentTrick: trick,
        ledSuit: state.currentTrick?.length === 0 ? card.suit : ledSuit,
      }

      // Advance turn
      const order = state.playerOrder
      const idx = order.indexOf(playerId)
      const nextIdx = (idx + 1) % order.length

      if (trick.length === order.length) {
        // Trick complete - simple resolution: first card's suit wins
        const trumpSuit = state.trump
        let winner = trick[0]
        for (const play of trick.slice(1)) {
          const rankVal = (r: string) => r === 'A' ? 14 : parseInt(r) || { J: 11, Q: 12, K: 13 }[r] || 0
          const winnerIsTrump = trumpSuit && winner.card.suit === trumpSuit
          const playIsTrump = trumpSuit && play.card.suit === trumpSuit
          if (playIsTrump && !winnerIsTrump) { winner = play; continue }
          if (!playIsTrump && winnerIsTrump) continue
          if (play.card.suit === winner.card.suit && rankVal(play.card.rank) > rankVal(winner.card.rank)) {
            winner = play
          }
        }
        const newTricks = { ...state.tricks, [winner.playerId]: (state.tricks?.[winner.playerId] || 0) + 1 }
        const totalTricks = Object.values(newTricks).reduce((a: any, b: any) => (a as number) + (b as number), 0) as number
        const maxTricks = 52 / order.length
        newState = {
          ...newState,
          currentTrick: [],
          ledSuit: null,
          tricks: newTricks,
          currentPlayer: winner.playerId,
          lastWinner: winner.playerId,
          message: `${players.find(p => p.id === winner.playerId)?.nickname} wins the trick!`,
          phase: totalTricks >= maxTricks ? 'round_over' : 'playing',
        }
      } else {
        newState.currentPlayer = order[nextIdx]
      }

      await onUpdateState(newState)
    } catch (e: any) {
      setMessage(e.message)
      setTimeout(() => setMessage(''), 3000)
    }
    setActing(false)
  }

  async function placeBid() {
    if (state.phase !== 'bidding') return
    const { placeBid420 } = await import('@/lib/games/other-games')
    const newState = placeBid420(state, playerId, bidAmount)
    await onUpdateState(newState)
  }

  async function selectTrump(suit: Suit) {
    const newState = { ...state, trump: suit, phase: 'playing', message: `Trump: ${suit}` }
    await onUpdateState(newState)
  }

  async function startNewRound() {
    if (!isHost) return
    const newState = {
      ...state,
      phase: 'playing',
      hands: state.hands,
      currentTrick: [],
      tricks: Object.fromEntries(state.playerOrder.map((id: string) => [id, 0])),
      currentPlayer: state.playerOrder[0],
      ledSuit: null,
      message: 'New round!',
    }
    await onUpdateState(newState)
  }

  return (
    <div className="min-h-screen flex flex-col p-4">
      {/* Game info */}
      <div className="flex justify-center gap-6 mb-4 flex-wrap">
        {state.trump && (
          <div className="bg-black/30 rounded-xl px-4 py-2 text-center">
            <div className="text-white/50 text-xs">Trump</div>
            <div className={`text-2xl font-bold ${state.trump === 'hearts' || state.trump === 'diamonds' ? 'text-red-400' : 'text-white'}`}>
              {SUIT_SYMBOL[state.trump as Suit]} {state.trump}
            </div>
          </div>
        )}
        {state.highestBidder && (
          <div className="bg-black/30 rounded-xl px-4 py-2 text-center">
            <div className="text-white/50 text-xs">Bid</div>
            <div className="text-yellow-400 font-bold">{state.currentBid} tricks</div>
            <div className="text-white/60 text-xs">{players.find(p => p.id === state.highestBidder)?.nickname}</div>
          </div>
        )}
        {Object.entries(state.scores || {}).map(([pid, score]: [string, any]) => (
          <div key={pid} className="bg-black/30 rounded-xl px-4 py-2 text-center">
            <div className="text-white/50 text-xs">{players.find(p => p.id === pid)?.nickname}</div>
            <div className="text-white font-bold">{score} pts</div>
            <div className="text-white/50 text-xs">{state.tricks?.[pid] || 0} tricks</div>
          </div>
        ))}
      </div>

      {/* Current trick */}
      <div className="flex justify-center gap-4 mb-4">
        {(state.currentTrick || []).map((play: any) => (
          <div key={play.card.id} className="text-center">
            <PlayingCard card={play.card} small />
            <div className="text-white/50 text-xs mt-1">{players.find(p => p.id === play.playerId)?.nickname}</div>
          </div>
        ))}
        {(state.currentTrick?.length === 0) && (
          <div className="text-white/20 text-sm py-4">Trick area empty</div>
        )}
      </div>

      {/* Bidding phase for 420 */}
      {isBidding && state.currentPlayer === playerId && (
        <div className="bg-black/40 rounded-2xl p-4 mb-4 text-center border border-yellow-400/30">
          <h3 className="text-yellow-400 font-bold mb-3">Your Bid</h3>
          <div className="flex items-center justify-center gap-4 mb-4">
            <button onClick={() => setBidAmount(b => Math.max(5, b - 1))} className="bg-white/10 hover:bg-white/20 text-white w-10 h-10 rounded-full text-xl">-</button>
            <span className="text-white text-3xl font-bold w-12 text-center">{bidAmount}</span>
            <button onClick={() => setBidAmount(b => Math.min(13, b + 1))} className="bg-white/10 hover:bg-white/20 text-white w-10 h-10 rounded-full text-xl">+</button>
          </div>
          <button onClick={placeBid} className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold px-8 py-2 rounded-xl">
            Place Bid
          </button>
          <p className="text-white/40 text-xs mt-2">Current highest: {state.currentBid}</p>
        </div>
      )}

      {isBidding && state.currentPlayer !== playerId && (
        <div className="text-center text-white/50 mb-4">
          Waiting for {players.find(p => p.id === state.currentPlayer)?.nickname} to bid...
          (Current: {state.currentBid})
        </div>
      )}

      {/* Trump selection */}
      {state.phase === 'trump_selection' && state.highestBidder === playerId && (
        <div className="bg-black/40 rounded-2xl p-4 mb-4 text-center border border-yellow-400/30">
          <h3 className="text-yellow-400 font-bold mb-3">Select Trump Suit</h3>
          <div className="flex justify-center gap-3">
            {SUITS.map(suit => (
              <button
                key={suit}
                onClick={() => selectTrump(suit)}
                className={`text-2xl px-4 py-3 rounded-xl border ${suit === 'hearts' || suit === 'diamonds' ? 'text-red-400 border-red-400/30 hover:bg-red-400/10' : 'text-white border-white/20 hover:bg-white/10'}`}
              >
                {SUIT_SYMBOL[suit]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Turn indicator */}
      <div className="text-center mb-3">
        {message && <div className="text-red-400 text-sm mb-1">{message}</div>}
        {isMyTurn && state.phase === 'playing' && (
          <div className="text-yellow-400 font-medium">
            Your turn! {selectedCard ? 'Click again to confirm' : 'Select a card'}
          </div>
        )}
        {!isMyTurn && state.phase === 'playing' && (
          <div className="text-white/50 text-sm">
            {players.find(p => p.id === state.currentPlayer)?.nickname}'s turn
          </div>
        )}
        {state.message && <div className="text-green-400 text-sm mt-1">{state.message}</div>}
      </div>

      {/* My hand */}
      {state.phase === 'playing' && (
        <div>
          <div className="text-white/40 text-xs text-center mb-2">Your hand ({myHand.length} cards)</div>
          <div className="flex flex-wrap justify-center gap-1">
            {sortedHand.map((card: Card) => (
              <PlayingCard
                key={card.id}
                card={card}
                selected={selectedCard?.id === card.id}
                onClick={() => playCard(card)}
                disabled={!isMyTurn}
              />
            ))}
          </div>
        </div>
      )}

      {/* Round over */}
      {state.phase === 'round_over' && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-felt rounded-2xl p-8 text-center max-w-sm w-full border border-yellow-400/30">
            <div className="text-4xl mb-4">🏆</div>
            <h2 className="text-2xl font-bold text-white mb-4">Round Over!</h2>
            <div className="space-y-2 mb-6">
              {state.playerOrder?.map((pid: string) => {
                const p = players.find(pl => pl.id === pid)
                return (
                  <div key={pid} className="flex justify-between text-white px-4">
                    <span>{p?.nickname}</span>
                    <span className="text-yellow-400">{state.tricks?.[pid] || 0} tricks</span>
                  </div>
                )
              })}
            </div>
            {isHost ? (
              <button onClick={startNewRound} className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold px-8 py-3 rounded-xl w-full">
                Next Round →
              </button>
            ) : (
              <p className="text-white/50 text-sm">Waiting for host...</p>
            )}
            <button onClick={onEndGame} className="mt-3 text-white/40 hover:text-white/60 text-sm block w-full">
              Back to lobby
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
