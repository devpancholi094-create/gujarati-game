/**
 * MENDICOT (મેંડીકોટ) - Gujarati card game
 * 
 * Rules:
 * - 4 players, 2 teams (0,2 vs 1,3)
 * - 52 cards dealt 13 each
 * - No trump initially. First player leads any card.
 * - Must follow suit if possible.
 * - Highest card of led suit wins the trick.
 * - 10s are special "mendis" - collecting all four 10s wins bonus.
 * - Team with more tricks wins (7+ tricks = win, all 13 = clean sweep)
 */

import { Card, SUITS, createDeck, shuffleDeck, dealCards, MENDICOT_RANK_VALUE } from './deck'

export interface MendicotState {
  phase: 'waiting' | 'playing' | 'round_over' | 'game_over'
  hands: Record<string, Card[]>       // playerId -> cards in hand
  currentTrick: { playerId: string; card: Card }[]
  currentPlayer: string               // playerId whose turn it is
  ledSuit: string | null
  tricks: Record<string, number>      // playerId -> tricks won
  mendis: Record<string, number>      // playerId -> 10s collected
  scores: { team0: number; team1: number }  // rounds won
  round: number
  playerOrder: string[]               // [p0, p1, p2, p3]
  teams: { team0: string[]; team1: string[] }
  lastTrickWinner: string | null
  message: string
}

export function initMendicot(playerIds: string[]): MendicotState {
  if (playerIds.length !== 4) throw new Error('Mendicot requires exactly 4 players')
  
  const deck = shuffleDeck(createDeck())
  const dealtHands = dealCards(deck, 4)
  const hands: Record<string, Card[]> = {}
  playerIds.forEach((id, i) => { hands[id] = dealtHands[i] })

  return {
    phase: 'playing',
    hands,
    currentTrick: [],
    currentPlayer: playerIds[0],
    ledSuit: null,
    tricks: Object.fromEntries(playerIds.map(id => [id, 0])),
    mendis: Object.fromEntries(playerIds.map(id => [id, 0])),
    scores: { team0: 0, team1: 0 },
    round: 1,
    playerOrder: playerIds,
    teams: {
      team0: [playerIds[0], playerIds[2]],
      team1: [playerIds[1], playerIds[3]],
    },
    lastTrickWinner: null,
    message: `${playerIds[0]}'s turn to lead`,
  }
}

export function playMendicotCard(
  state: MendicotState,
  playerId: string,
  card: Card
): MendicotState {
  if (state.currentPlayer !== playerId) throw new Error('Not your turn')
  if (state.phase !== 'playing') throw new Error('Game not in playing phase')

  const hand = state.hands[playerId]
  const cardIndex = hand.findIndex(c => c.id === card.id)
  if (cardIndex === -1) throw new Error('Card not in hand')

  // Check must-follow-suit rule
  if (state.ledSuit && state.currentTrick.length > 0) {
    const hasLedSuit = hand.some(c => c.suit === state.ledSuit)
    if (hasLedSuit && card.suit !== state.ledSuit) {
      throw new Error(`Must follow suit: ${state.ledSuit}`)
    }
  }

  const newHand = hand.filter((_, i) => i !== cardIndex)
  const newTrick = [...state.currentTrick, { playerId, card }]
  const newLedSuit = state.currentTrick.length === 0 ? card.suit : state.ledSuit

  const playerOrder = state.playerOrder
  const currentIdx = playerOrder.indexOf(playerId)
  const nextIdx = (currentIdx + 1) % playerOrder.length

  let newState: MendicotState = {
    ...state,
    hands: { ...state.hands, [playerId]: newHand },
    currentTrick: newTrick,
    ledSuit: newLedSuit,
    currentPlayer: playerOrder[nextIdx],
  }

  // Trick complete when all 4 players have played
  if (newTrick.length === playerOrder.length) {
    newState = resolveMendicotTrick(newState)
  }

  return newState
}

function resolveMendicotTrick(state: MendicotState): MendicotState {
  const trick = state.currentTrick
  const ledSuit = state.ledSuit!

  // Winner = highest card of led suit
  let winner = trick[0]
  for (const play of trick.slice(1)) {
    if (play.card.suit === ledSuit &&
      MENDICOT_RANK_VALUE[play.card.rank] > MENDICOT_RANK_VALUE[winner.card.rank]) {
      winner = play
    }
  }

  // Count 10s (mendis) in this trick
  const mendisInTrick = trick.filter(p => p.card.rank === '10').length

  const newTricks = {
    ...state.tricks,
    [winner.playerId]: state.tricks[winner.playerId] + 1,
  }
  const newMendis = {
    ...state.mendis,
    [winner.playerId]: state.mendis[winner.playerId] + mendisInTrick,
  }

  // Check if round is over (all 13 tricks played)
  const totalTricks = Object.values(newTricks).reduce((a, b) => a + b, 0)
  
  if (totalTricks === 13) {
    return endMendicotRound({ ...state, tricks: newTricks, mendis: newMendis, currentTrick: [], ledSuit: null, lastTrickWinner: winner.playerId })
  }

  return {
    ...state,
    tricks: newTricks,
    mendis: newMendis,
    currentTrick: [],
    ledSuit: null,
    currentPlayer: winner.playerId,
    lastTrickWinner: winner.playerId,
    message: `${winner.playerId} wins the trick!`,
  }
}

function endMendicotRound(state: MendicotState): MendicotState {
  const { teams, tricks } = state
  
  const team0Tricks = teams.team0.reduce((sum, id) => sum + tricks[id], 0)
  const team1Tricks = teams.team1.reduce((sum, id) => sum + tricks[id], 0)
  
  const team0Mendis = teams.team0.reduce((sum, id) => sum + state.mendis[id], 0)
  const team1Mendis = teams.team1.reduce((sum, id) => sum + state.mendis[id], 0)

  let team0Score = state.scores.team0
  let team1Score = state.scores.team1
  let message = ''

  if (team0Tricks >= 7) {
    team0Score++
    message = `Team A wins the round! (${team0Tricks} tricks)`
    if (team0Tricks === 13) {
      team0Score++ // Bonus for clean sweep
      message = '🏆 Team A wins ALL tricks! Clean sweep +2!'
    }
  } else {
    team1Score++
    message = `Team B wins the round! (${team1Tricks} tricks)`
    if (team1Tricks === 13) {
      team1Score++
      message = '🏆 Team B wins ALL tricks! Clean sweep +2!'
    }
  }

  if (team0Mendis === 4) message += ' + All mendis bonus!'
  if (team1Mendis === 4) message += ' + All mendis bonus!'

  return {
    ...state,
    phase: 'round_over',
    scores: { team0: team0Score, team1: team1Score },
    message,
  }
}

export function getValidMendicotCards(state: MendicotState, playerId: string): Card[] {
  const hand = state.hands[playerId] || []
  if (!state.ledSuit || state.currentTrick.length === 0) return hand
  
  const ledSuitCards = hand.filter(c => c.suit === state.ledSuit)
  return ledSuitCards.length > 0 ? ledSuitCards : hand
}
