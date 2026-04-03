'use client'
import { Card, SUIT_SYMBOL, SUIT_COLOR } from '@/lib/games/deck'

interface PlayingCardProps {
  card: Card
  selected?: boolean
  valid?: boolean
  faceDown?: boolean
  onClick?: () => void
  small?: boolean
  disabled?: boolean
}

export default function PlayingCard({ card, selected, valid, faceDown, onClick, small, disabled }: PlayingCardProps) {
  if (faceDown) {
    return (
      <div className={`playing-card card-back ${small ? 'small' : ''}`} style={small ? { width: 40, height: 60 } : {}} />
    )
  }

  const symbol = SUIT_SYMBOL[card.suit]
  const color = SUIT_COLOR[card.suit]
  const colorClass = color === 'red' ? 'card-red' : 'card-black'

  return (
    <div
      className={`playing-card ${selected ? 'selected' : ''} ${valid ? 'valid-play' : ''} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      style={small ? { width: 40, height: 60, cursor: onClick ? 'pointer' : 'default' } : { cursor: onClick && !disabled ? 'pointer' : 'default' }}
      onClick={!disabled ? onClick : undefined}
    >
      <div className={`card-corner ${colorClass}`}>
        <div style={{ fontSize: small ? 9 : 12, fontWeight: 'bold' }}>{card.rank}</div>
        <div style={{ fontSize: small ? 9 : 12 }}>{symbol}</div>
      </div>
      <div className={`card-center ${colorClass}`} style={{ fontSize: small ? 16 : 26 }}>
        {symbol}
      </div>
      <div className={`card-corner card-corner-bottom ${colorClass}`}>
        <div style={{ fontSize: small ? 9 : 12, fontWeight: 'bold' }}>{card.rank}</div>
        <div style={{ fontSize: small ? 9 : 12 }}>{symbol}</div>
      </div>
    </div>
  )
}
