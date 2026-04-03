/**
 * SATTO (સત્તો) - Gujarati card game
 * 
 * Rules:
 * - 3-8 players
 * - 7 of spades starts the game (satto = seven)
 * - Players extend sequences on the table: 6♠-7♠-8♠... in all 4 suits
 * - On your turn: play a card adjacent to existing sequences, OR pass
 * - Goal: be first to empty your hand
 * - Players who can play but pass get penalty points
 */

import { Card, Suit, SUITS, Rank, RANKS, createDeck, shuffleDeck, dealCards, RANK_VALUE } from './deck'

type TableSuit = {
  low: number  // lowest rank index placed (index in RANKS array)
  high: number // highest rank index placed
}

export interface SattoState {
  phase: 'waiting' | 'playing' | 'round_over'
  hands: Record<string, Card[]>
  table: Record<Suit, TableSuit>  // what's been played per suit
  currentPlayer: string
  playerOrder: string[]
  passCount: Record<string, number>  // penalty passes
  finished: string[]  // order of players who emptied hands
  message: string
  lastAction: string
}

const SEVEN_INDEX = RANKS.indexOf('7')

export function initSatto(playerIds: string[]): SattoState {
  if (playerIds.length < 3) throw new Error('Satto needs 3+ players')
  
  const deck = shuffleDeck(createDeck())
  const dealtHands = dealCards(deck, playerIds.length)
  const hands: Record<string, Card[]> = {}
  playerIds.forEach((id, i) => { hands[id] = dealtHands[i] })

  // Find who has 7 of spades - they go first
  let startPlayer = playerIds[0]
  for (const [id, hand] of Object.entries(hands)) {
    if (hand.some(c => c.rank === '7' && c.suit === 'spades')) {
      startPlayer = id
      break
    }
  }

  const table: Record<Suit, TableSuit> = {
    spades: { low: -1, high: -1 },
    hearts: { low: -1, high: -1 },
    diamonds: { low: -1, high: -1 },
    clubs: { low: -1, high: -1 },
  }

  return {
    phase: 'playing',
    hands,
    table,
    currentPlayer: startPlayer,
    playerOrder: playerIds,
    passCount: Object.fromEntries(playerIds.map(id => [id, 0])),
    finished: [],
    message: `${startPlayer} has 7♠ and goes first!`,
    lastAction: '',
  }
}

export function playSattoCard(
  state: SattoState,
  playerId: string,
  card: Card | null  // null = pass
): SattoState {
  if (state.currentPlayer !== playerId) throw new Error('Not your turn')

  const playerOrder = state.playerOrder
  const currentIdx = playerOrder.indexOf(playerId)
  const nextIdx = (currentIdx + 1) % playerOrder.length
  let nextPlayer = playerOrder[nextIdx]
  // Skip finished players
  let skipCount = 0
  while (state.finished.includes(nextPlayer) && skipCount < playerOrder.length) {
    const ni = (playerOrder.indexOf(nextPlayer) + 1) % playerOrder.length
    nextPlayer = playerOrder[ni]
    skipCount++
  }

  // Pass
  if (!card) {
    const validCards = getValidSattoCards(state, playerId)
    const newPassCount = { ...state.passCount }
    if (validCards.length > 0) {
      newPassCount[playerId]++ // Penalty for passing when you could play
    }
    return {
      ...state,
      passCount: newPassCount,
      currentPlayer: nextPlayer,
      lastAction: `${playerId} passed`,
      message: `${nextPlayer}'s turn`,
    }
  }

  // Validate play
  const hand = state.hands[playerId]
  if (!hand.some(c => c.id === card.id)) throw new Error('Card not in hand')
  if (!isValidSattoPlay(state, card)) throw new Error('Invalid play')

  const rankIdx = RANKS.indexOf(card.rank)
  const suit = card.suit
  const newTable = { ...state.table, [suit]: { ...state.table[suit] } }

  if (state.table[suit].low === -1) {
    // First card of this suit (must be 7)
    newTable[suit] = { low: SEVEN_INDEX, high: SEVEN_INDEX }
  } else if (rankIdx === state.table[suit].low - 1) {
    newTable[suit].low = rankIdx
  } else if (rankIdx === state.table[suit].high + 1) {
    newTable[suit].high = rankIdx
  }

  const newHand = hand.filter(c => c.id !== card.id)
  const newHands = { ...state.hands, [playerId]: newHand }
  
  let newFinished = [...state.finished]
  if (newHand.length === 0) {
    newFinished.push(playerId)
  }

  // Game over when all players finished (or only 1 left)
  const activePlayers = playerOrder.filter(id => !newFinished.includes(id))
  const phase = activePlayers.length <= 1 ? 'round_over' : 'playing'
  if (activePlayers.length === 1) newFinished.push(activePlayers[0])

  return {
    ...state,
    hands: newHands,
    table: newTable,
    currentPlayer: nextPlayer,
    finished: newFinished,
    phase,
    lastAction: `${playerId} played ${card.rank}${card.suit}`,
    message: phase === 'round_over' ? 'Round over!' : `${nextPlayer}'s turn`,
  }
}

function isValidSattoPlay(state: SattoState, card: Card): boolean {
  const suit = card.suit
  const rankIdx = RANKS.indexOf(card.rank)
  const suitState = state.table[suit]

  // 7 of spades must be first play ever
  if (Object.values(state.table).every(s => s.low === -1)) {
    return card.rank === '7' && card.suit === 'spades'
  }

  // If this suit hasn't started, can only play 7
  if (suitState.low === -1) {
    return card.rank === '7'
  }

  // Can extend down or up
  return rankIdx === suitState.low - 1 || rankIdx === suitState.high + 1
}

export function getValidSattoCards(state: SattoState, playerId: string): Card[] {
  const hand = state.hands[playerId] || []
  return hand.filter(card => isValidSattoPlay(state, card))
}

export function getSattoTableDisplay(state: SattoState): Record<Suit, string[]> {
  const display: Record<Suit, string[]> = { spades: [], hearts: [], diamonds: [], clubs: [] }
  for (const suit of SUITS) {
    const { low, high } = state.table[suit]
    if (low === -1) continue
    for (let i = low; i <= high; i++) {
      display[suit].push(RANKS[i])
    }
  }
  return display
}
