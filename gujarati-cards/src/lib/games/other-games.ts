/**
 * KACHU PHOOL (કાચૂ ફૂલ) - Don't win certain cards!
 * 
 * Rules:
 * - 3-6 players
 * - Must follow suit
 * - Penalty cards: ALL hearts (1pt each) + Queen of spades (13pts)
 * - Shoot the moon: collect ALL penalty cards = 0 pts, others get 26
 * - Lowest score wins after agreed rounds
 */

import { Card, Suit, createDeck, shuffleDeck, dealCards, RANK_VALUE } from './deck'

export interface KachuPhoolState {
  phase: 'waiting' | 'passing' | 'playing' | 'round_over'
  hands: Record<string, Card[]>
  passCards: Record<string, Card[]>  // cards chosen to pass
  currentTrick: { playerId: string; card: Card }[]
  currentPlayer: string
  ledSuit: Suit | null
  heartsBroken: boolean
  penaltyCards: Record<string, Card[]>  // cards won with penalties
  scores: Record<string, number>
  round: number
  playerOrder: string[]
  message: string
}

export function initKachuPhool(playerIds: string[]): KachuPhoolState {
  const deck = shuffleDeck(createDeck())
  const dealtHands = dealCards(deck, playerIds.length)
  const hands: Record<string, Card[]> = {}
  playerIds.forEach((id, i) => { hands[id] = dealtHands[i] })

  // Find who has 2 of clubs - they lead
  let startPlayer = playerIds[0]
  for (const [id, hand] of Object.entries(hands)) {
    if (hand.some(c => c.rank === '2' && c.suit === 'clubs')) {
      startPlayer = id
      break
    }
  }

  return {
    phase: 'passing',
    hands,
    passCards: {},
    currentTrick: [],
    currentPlayer: startPlayer,
    ledSuit: null,
    heartsBroken: false,
    penaltyCards: Object.fromEntries(playerIds.map(id => [id, []])),
    scores: Object.fromEntries(playerIds.map(id => [id, 0])),
    round: 1,
    playerOrder: playerIds,
    message: 'Choose 3 cards to pass to the next player',
  }
}

export function getPenaltyValue(card: Card): number {
  if (card.suit === 'hearts') return 1
  if (card.suit === 'spades' && card.rank === 'Q') return 13
  return 0
}

export function getValidKachuCards(state: KachuPhoolState, playerId: string): Card[] {
  const hand = state.hands[playerId] || []
  
  // First trick: must lead/follow clubs
  if (!state.ledSuit) {
    // Can't lead hearts unless broken, or only hearts left
    if (!state.heartsBroken) {
      const nonHearts = hand.filter(c => c.suit !== 'hearts')
      return nonHearts.length > 0 ? nonHearts : hand
    }
    return hand
  }
  
  const ledSuitCards = hand.filter(c => c.suit === state.ledSuit)
  return ledSuitCards.length > 0 ? ledSuitCards : hand
}

/**
 * 420 GAME (ચારસો વીસ)
 * 
 * Rules:
 * - 4 players, 2 teams OR free-for-all
 * - Bidding phase: players bid how many tricks they'll win
 * - Trump suit selected by highest bidder
 * - Team/player reaching 420 points first wins
 * - Tricks = points, court cards = bonus
 */

export interface Game420State {
  phase: 'bidding' | 'playing' | 'round_over' | 'game_over'
  hands: Record<string, Card[]>
  bids: Record<string, number>
  currentBid: number
  highestBidder: string | null
  trump: Suit | null
  currentTrick: { playerId: string; card: Card }[]
  currentPlayer: string
  ledSuit: Suit | null
  tricks: Record<string, number>
  scores: Record<string, number>
  playerOrder: string[]
  message: string
}

export function initGame420(playerIds: string[]): Game420State {
  const deck = shuffleDeck(createDeck())
  const dealtHands = dealCards(deck, playerIds.length)
  const hands: Record<string, Card[]> = {}
  playerIds.forEach((id, i) => { hands[id] = dealtHands[i] })

  return {
    phase: 'bidding',
    hands,
    bids: {},
    currentBid: 0,
    highestBidder: null,
    trump: null,
    currentTrick: [],
    currentPlayer: playerIds[0],
    ledSuit: null,
    tricks: Object.fromEntries(playerIds.map(id => [id, 0])),
    scores: Object.fromEntries(playerIds.map(id => [id, 0])),
    playerOrder: playerIds,
    message: `Bidding starts! ${playerIds[0]}, place your bid (minimum 5 tricks)`,
  }
}

export function placeBid420(state: Game420State, playerId: string, bid: number): Game420State {
  const order = state.playerOrder
  const idx = order.indexOf(playerId)
  const nextIdx = (idx + 1) % order.length
  const allBid = Object.keys(state.bids).length + 1 === order.length

  const newBids = { ...state.bids, [playerId]: bid }
  const newHighest = bid > state.currentBid ? playerId : state.highestBidder

  if (allBid) {
    const winner = newHighest || playerId
    return {
      ...state,
      bids: newBids,
      highestBidder: winner,
      currentBid: Math.max(state.currentBid, bid),
      phase: 'playing',
      currentPlayer: winner,
      message: `${winner} won bidding with ${Math.max(state.currentBid, bid)} tricks! Choose trump suit.`,
    }
  }

  return {
    ...state,
    bids: newBids,
    highestBidder: newHighest,
    currentBid: Math.max(state.currentBid, bid),
    currentPlayer: order[nextIdx],
    message: `${order[nextIdx]}'s turn to bid (current highest: ${Math.max(state.currentBid, bid)})`,
  }
}

/**
 * JOKER GAME (જોકર ગેમ)
 * 
 * Rules:
 * - Uses Jokers (2 added to deck = 54 cards)
 * - 4-6 players
 * - Jokers are wild/highest trump
 * - Trump chosen each round
 * - Team game: win tricks with jokers = bonus points
 */

export interface JokerGameState {
  phase: 'waiting' | 'trump_selection' | 'playing' | 'round_over'
  hands: Record<string, Card[]>
  trump: Suit | null
  jokerTrump: boolean  // jokers act as trump
  currentTrick: { playerId: string; card: Card }[]
  currentPlayer: string
  ledSuit: Suit | null
  tricks: Record<string, number>
  jokerTricks: Record<string, number>  // tricks won using joker
  scores: { team0: number; team1: number }
  playerOrder: string[]
  teams: { team0: string[]; team1: string[] }
  round: number
  message: string
}

// Create deck with 2 jokers
export function createJokerDeck(): (Card & { isJoker?: boolean })[] {
  const { createDeck } = require('./deck')
  const deck = createDeck()
  return [
    ...deck,
    { suit: 'spades' as Suit, rank: 'A', id: 'joker-1', isJoker: true },
    { suit: 'spades' as Suit, rank: 'A', id: 'joker-2', isJoker: true },
  ]
}

export function initJokerGame(playerIds: string[]): JokerGameState {
  const deck = shuffleDeck(createJokerDeck() as any)
  const dealtHands = dealCards(deck as Card[], playerIds.length)
  const hands: Record<string, Card[]> = {}
  playerIds.forEach((id, i) => { hands[id] = dealtHands[i] })

  return {
    phase: 'trump_selection',
    hands,
    trump: null,
    jokerTrump: true,
    currentTrick: [],
    currentPlayer: playerIds[0],
    ledSuit: null,
    tricks: Object.fromEntries(playerIds.map(id => [id, 0])),
    jokerTricks: Object.fromEntries(playerIds.map(id => [id, 0])),
    scores: { team0: 0, team1: 0 },
    playerOrder: playerIds,
    teams: {
      team0: [playerIds[0], playerIds[2]],
      team1: [playerIds[1], playerIds[3]],
    },
    round: 1,
    message: `${playerIds[0]}, select the trump suit!`,
  }
}

export function selectJokerTrump(state: JokerGameState, suit: Suit): JokerGameState {
  return {
    ...state,
    trump: suit,
    phase: 'playing',
    message: `Trump is ${suit}! ${state.playerOrder[0]} leads first.`,
  }
}
