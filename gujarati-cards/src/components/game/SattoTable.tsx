'use client'
import { useState } from 'react'
import PlayingCard from './PlayingCard'
import { SattoState, playSattoCard, getValidSattoCards, getSattoTableDisplay, initSatto } from '@/lib/games/satto'
import { Card, SUITS, SUIT_SYMBOL, Suit } from '@/lib/games/deck'

interface Props {
  roomCode: string
  playerId: string
  players: { id: string; nickname: string; seat_index: number }[]
  gameState: SattoState
  isHost: boolean
  onUpdateState: (state: any) => Promise<void>
  onEndGame: () => void
  nickname: string
}

export default function SattoTable({ playerId, players, gameState, onUpdateState, onEndGame, isHost }: Props) {
  const [message, setMessage] = useState('')
  const [acting, setActing] = useState(false)

  const state = gameState as SattoState
  const myHand = state.hands?.[playerId] || []
  const validCards = getValidSattoCards(state, playerId)
  const isMyTurn = state.currentPlayer === playerId && state.phase === 'playing'
  const tableDisplay = getSattoTableDisplay(state)

  const sortedHand = [...myHand].sort((a, b) => {
    if (a.suit !== b.suit) return SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit)
    return 0
  })

  async function playCard(card: Card) {
    if (!isMyTurn || acting) return
    setActing(true)
    try {
      const newState = playSattoCard(state, playerId, card)
      await onUpdateState(newState)
    } catch (e: any) {
      setMessage(e.message)
      setTimeout(() => setMessage(''), 3000)
    }
    setActing(false)
  }

  async function pass() {
    if (!isMyTurn || acting) return
    setActing(true)
    try {
      const newState = playSattoCard(state, playerId, null)
      await onUpdateState(newState)
    } catch (e: any) {
      setMessage(e.message)
    }
    setActing(false)
  }

  async function startNewRound() {
    if (!isHost) return
    const playerIds = players.map(p => p.id)
    const newState = initSatto(playerIds)
    await onUpdateState(newState)
  }

  const finishOrder = state.finished || []

  return (
    <div className="min-h-screen flex flex-col p-4">
      {/* Table display */}
      <div className="bg-black/40 rounded-2xl p-4 mb-4 border border-white/10">
        <h2 className="text-white/60 text-sm mb-3 text-center">Cards on Table</h2>
        <div className="grid grid-cols-2 gap-3">
          {SUITS.map(suit => (
            <div key={suit} className="bg-black/30 rounded-xl p-3">
              <div className="flex items-center gap-2 mb-2">
                <span className={`text-lg ${suit === 'hearts' || suit === 'diamonds' ? 'text-red-400' : 'text-white'}`}>
                  {SUIT_SYMBOL[suit]}
                </span>
                <span className="text-white/60 text-xs capitalize">{suit}</span>
              </div>
              {tableDisplay[suit].length === 0 ? (
                <div className="text-white/20 text-xs">Not started</div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {tableDisplay[suit].map(rank => (
                    <span
                      key={rank}
                      className={`text-xs font-bold px-1.5 py-0.5 rounded ${rank === '7' ? 'bg-yellow-500 text-black' : 'bg-white/20 text-white'}`}
                    >
                      {rank}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Players list with finish order */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {players.map((p, i) => {
          const finishPos = finishOrder.indexOf(p.id)
          const handSize = state.hands?.[p.id]?.length || 0
          const passes = state.passCount?.[p.id] || 0
          const isActive = state.currentPlayer === p.id
          const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣']
          return (
            <div key={p.id} className={`player-seat flex-1 min-w-24 ${isActive ? 'active' : ''} ${finishPos >= 0 ? 'opacity-70' : ''}`}>
              <div className="text-white text-sm font-medium truncate">
                {finishPos >= 0 && medals[finishPos]} {p.nickname}
                {p.id === playerId && ' (you)'}
              </div>
              <div className="text-white/50 text-xs">{finishPos >= 0 ? 'Finished!' : `${handSize} cards`}</div>
              {passes > 0 && <div className="text-orange-400 text-xs">{passes} ⚠ pass</div>}
            </div>
          )
        })}
      </div>

      {/* Turn / message */}
      <div className="text-center mb-3">
        {message && <div className="text-red-400 text-sm mb-1">{message}</div>}
        {isMyTurn ? (
          <div className="text-yellow-400 font-medium">
            {validCards.length > 0 ? 'Your turn! Play a valid card or pass' : 'Your turn! No valid cards — pass'}
          </div>
        ) : (
          <div className="text-white/50 text-sm">
            {state.phase === 'playing'
              ? `${players.find(p => p.id === state.currentPlayer)?.nickname}'s turn`
              : state.message}
          </div>
        )}
      </div>

      {/* My hand */}
      <div className="flex-1">
        <div className="text-white/40 text-xs text-center mb-2">Your hand ({myHand.length} cards)</div>
        <div className="flex flex-wrap justify-center gap-1">
          {sortedHand.map(card => {
            const isValid = validCards.some(c => c.id === card.id)
            return (
              <PlayingCard
                key={card.id}
                card={card}
                valid={isMyTurn && isValid}
                disabled={isMyTurn && !isValid}
                onClick={() => isMyTurn && isValid ? playCard(card) : undefined}
              />
            )
          })}
        </div>

        {isMyTurn && (
          <div className="flex justify-center mt-4">
            <button
              onClick={pass}
              disabled={acting}
              className="bg-white/10 hover:bg-white/20 text-white px-6 py-2 rounded-xl border border-white/20 text-sm"
            >
              Pass {validCards.length > 0 ? '(penalty!)' : ''}
            </button>
          </div>
        )}
      </div>

      {/* Round over overlay */}
      {state.phase === 'round_over' && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-felt rounded-2xl p-8 text-center max-w-sm w-full border border-yellow-400/30">
            <div className="text-4xl mb-4">🏆</div>
            <h2 className="text-2xl font-bold text-white mb-4">Round Over!</h2>
            <div className="space-y-2 mb-6">
              {finishOrder.map((pid, i) => {
                const p = players.find(pl => pl.id === pid)
                const passes = state.passCount?.[pid] || 0
                const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣']
                return (
                  <div key={pid} className="flex justify-between text-white px-4">
                    <span>{medals[i]} {p?.nickname}</span>
                    <span className="text-white/50">{passes > 0 ? `${passes} penalty passes` : 'Clean!'}</span>
                  </div>
                )
              })}
            </div>
            {isHost ? (
              <button onClick={startNewRound} className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold px-8 py-3 rounded-xl w-full">
                Play Again →
              </button>
            ) : (
              <p className="text-white/50">Waiting for host...</p>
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
