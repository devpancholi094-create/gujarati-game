'use client'
import { useState, useEffect } from 'react'
import PlayingCard from './PlayingCard'
import { MendicotState, playMendicotCard, getValidMendicotCards, initMendicot } from '@/lib/games/mendicot'
import { Card } from '@/lib/games/deck'

interface Props {
  roomCode: string
  playerId: string
  nickname: string
  players: { id: string; nickname: string; seat_index: number }[]
  gameState: MendicotState
  isHost: boolean
  onUpdateState: (state: any) => Promise<void>
  onEndGame: () => void
}

const SEAT_POSITIONS = [
  'bottom', 'right', 'top', 'left'
]

export default function MendicotTable({ playerId, players, gameState, onUpdateState, onEndGame, isHost }: Props) {
  const [selectedCard, setSelectedCard] = useState<Card | null>(null)
  const [message, setMessage] = useState('')
  const [acting, setActing] = useState(false)

  const state = gameState as MendicotState
  const myHand = state.hands?.[playerId] || []
  const validCards = state.phase === 'playing' ? getValidMendicotCards(state, playerId) : []
  const isMyTurn = state.currentPlayer === playerId && state.phase === 'playing'
  const myTeam = state.teams?.team0?.includes(playerId) ? 'A' : 'B'

  // Sort hand: by suit then rank
  const sortedHand = [...myHand].sort((a, b) => {
    if (a.suit !== b.suit) return a.suit.localeCompare(b.suit)
    return (a.rank === 'A' ? 14 : parseInt(a.rank) || { J: 11, Q: 12, K: 13 }[a.rank as string] || 0) -
      (b.rank === 'A' ? 14 : parseInt(b.rank) || { J: 11, Q: 12, K: 13 }[b.rank as string] || 0)
  })

  // Get player at relative seat (bottom = me, then clockwise)
  function getPlayerAtSeat(seatOffset: number) {
    const myIndex = players.findIndex(p => p.id === playerId)
    if (myIndex === -1) return null
    const targetIndex = (myIndex + seatOffset) % players.length
    return players[targetIndex] || null
  }

  async function playCard(card: Card) {
    if (!isMyTurn || acting) return
    if (card.id !== selectedCard?.id) {
      setSelectedCard(card)
      return
    }
    // Second click = confirm play
    setActing(true)
    setSelectedCard(null)
    try {
      const newState = playMendicotCard(state, playerId, card)
      await onUpdateState(newState)
    } catch (e: any) {
      setMessage(e.message)
      setTimeout(() => setMessage(''), 3000)
    }
    setActing(false)
  }

  async function startNewRound() {
    if (!isHost) return
    const playerIds = players.map(p => p.id)
    const newState = initMendicot(playerIds)
    newState.scores = state.scores // preserve scores
    newState.round = (state.round || 1) + 1
    await onUpdateState(newState)
  }

  const team0Players = state.teams?.team0 || []
  const team1Players = state.teams?.team1 || []

  function getTeamTricks(teamPlayers: string[]) {
    return teamPlayers.reduce((sum, id) => sum + (state.tricks?.[id] || 0), 0)
  }

  const team0Tricks = getTeamTricks(team0Players)
  const team1Tricks = getTeamTricks(team1Players)

  return (
    <div className="min-h-screen flex flex-col" style={{ position: 'relative' }}>
      {/* Scores */}
      <div className="flex justify-center gap-8 py-2 px-4">
        <div className="text-center">
          <div className="text-xs text-white/50">Team A (seats 1,3)</div>
          <div className="text-yellow-400 font-bold text-lg">{state.scores?.team0 || 0} rounds</div>
          <div className="text-white/70 text-sm">{team0Tricks} tricks</div>
        </div>
        <div className="text-center">
          <div className="text-white/50 text-xs">Round {state.round || 1}</div>
          <div className="text-white/70 text-sm">{state.ledSuit ? `Led: ${state.ledSuit}` : 'No led suit'}</div>
        </div>
        <div className="text-center">
          <div className="text-xs text-white/50">Team B (seats 2,4)</div>
          <div className="text-yellow-400 font-bold text-lg">{state.scores?.team1 || 0} rounds</div>
          <div className="text-white/70 text-sm">{team1Tricks} tricks</div>
        </div>
      </div>

      {/* Main table area */}
      <div className="flex-1 flex flex-col items-center justify-between px-4 py-2" style={{ minHeight: '60vh' }}>
        {/* Top player */}
        <PlayerArea player={getPlayerAtSeat(2)} state={state} isActive={state.currentPlayer === getPlayerAtSeat(2)?.id} position="top" />

        {/* Middle row: left player, trick area, right player */}
        <div className="flex items-center justify-between w-full max-w-xl gap-4 my-2">
          <PlayerArea player={getPlayerAtSeat(3)} state={state} isActive={state.currentPlayer === getPlayerAtSeat(3)?.id} position="left" />

          {/* Trick area */}
          <div className="flex-1 flex flex-col items-center">
            <div className="text-white/40 text-xs mb-2">Current Trick</div>
            <div className="relative" style={{ width: 180, height: 140 }}>
              {state.currentTrick?.map((play, i) => {
                const offsets = [
                  { top: 40, left: 60 },   // bottom
                  { top: 40, left: 100 },  // right
                  { top: 0, left: 60 },    // top
                  { top: 40, left: 20 },   // left
                ]
                const off = offsets[i] || { top: 40, left: 60 }
                const pName = players.find(p => p.id === play.playerId)?.nickname || '?'
                return (
                  <div key={play.card.id} style={{ position: 'absolute', top: off.top, left: off.left }}>
                    <PlayingCard card={play.card} small />
                    <div className="text-white/40 text-xs text-center mt-1" style={{ fontSize: 9 }}>{pName}</div>
                  </div>
                )
              })}
              {(state.currentTrick?.length === 0) && (
                <div className="absolute inset-0 flex items-center justify-center text-white/20 text-sm">
                  Waiting...
                </div>
              )}
            </div>
            {state.lastTrickWinner && (
              <div className="text-green-400 text-xs mt-1 text-center">
                Last: {players.find(p => p.id === state.lastTrickWinner)?.nickname} won
              </div>
            )}
          </div>

          <PlayerArea player={getPlayerAtSeat(1)} state={state} isActive={state.currentPlayer === getPlayerAtSeat(1)?.id} position="right" />
        </div>

        {/* Turn indicator / message */}
        <div className="text-center mb-2">
          {message && <div className="text-red-400 text-sm mb-1">{message}</div>}
          {isMyTurn ? (
            <div className="text-yellow-400 font-medium pulse-gold px-4 py-1 rounded-full bg-yellow-400/10">
              Your turn! {selectedCard ? 'Click again to play' : 'Select a card'}
            </div>
          ) : (
            <div className="text-white/50 text-sm">
              {players.find(p => p.id === state.currentPlayer)?.nickname || '?'}'s turn
            </div>
          )}
        </div>

        {/* My hand */}
        <div className="w-full">
          <div className="text-white/40 text-xs text-center mb-2">
            Your hand ({myHand.length} cards) · Team {myTeam}
          </div>
          <div className="flex flex-wrap justify-center gap-1" style={{ gap: '4px' }}>
            {sortedHand.map(card => {
              const isValid = validCards.some(c => c.id === card.id)
              return (
                <PlayingCard
                  key={card.id}
                  card={card}
                  selected={selectedCard?.id === card.id}
                  valid={isMyTurn && isValid}
                  disabled={isMyTurn && !isValid}
                  onClick={() => isMyTurn ? playCard(card) : undefined}
                />
              )
            })}
          </div>
        </div>
      </div>

      {/* Round over overlay */}
      {state.phase === 'round_over' && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-felt rounded-2xl p-8 text-center max-w-sm w-full border border-yellow-400/30">
            <div className="text-4xl mb-4">🏆</div>
            <h2 className="text-2xl font-bold text-white mb-2">Round Over!</h2>
            <p className="text-yellow-300 mb-4">{state.message}</p>
            <div className="flex justify-around mb-6">
              <div>
                <div className="text-white/60 text-sm">Team A</div>
                <div className="text-3xl font-bold text-white">{state.scores?.team0}</div>
                <div className="text-white/50 text-xs">{team0Tricks} tricks</div>
              </div>
              <div>
                <div className="text-white/60 text-sm">Team B</div>
                <div className="text-3xl font-bold text-white">{state.scores?.team1}</div>
                <div className="text-white/50 text-xs">{team1Tricks} tricks</div>
              </div>
            </div>
            {isHost ? (
              <button onClick={startNewRound} className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold px-8 py-3 rounded-xl w-full">
                Next Round →
              </button>
            ) : (
              <p className="text-white/50">Waiting for host to start next round...</p>
            )}
            <button onClick={onEndGame} className="mt-3 text-white/40 hover:text-white/60 text-sm">
              Back to lobby
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function PlayerArea({ player, state, isActive, position }: {
  player: { id: string; nickname: string } | null
  state: MendicotState
  isActive: boolean
  position: string
}) {
  if (!player) return <div style={{ width: 80 }} />
  const tricks = state.tricks?.[player.id] || 0
  const mendis = state.mendis?.[player.id] || 0
  const handSize = state.hands?.[player.id]?.length || 0

  return (
    <div className={`player-seat ${isActive ? 'active' : ''} text-center`} style={{ minWidth: 90 }}>
      <div className="text-white text-sm font-medium truncate">{player.nickname}</div>
      <div className="flex justify-center gap-1 mt-1">
        {Array.from({ length: Math.min(handSize, 8) }).map((_, i) => (
          <div key={i} className="w-2 h-3 bg-blue-800 rounded-sm border border-blue-600" />
        ))}
      </div>
      <div className="text-white/60 text-xs mt-1">{tricks} tricks {mendis > 0 && `· ${mendis} 🎴`}</div>
    </div>
  )
}
