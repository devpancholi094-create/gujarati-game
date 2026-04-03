'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { supabase, getOrCreatePlayerId, getPlayerNickname } from '@/lib/supabase/client'
import MendicotTable from '@/components/game/MendicotTable'
import SattoTable from '@/components/game/SattoTable'
import GenericGameTable from '@/components/game/GenericGameTable'

interface Room {
  id: string
  host_id: string
  game_type: string
  status: string
  game_state: any
  max_players: number
}

interface Player {
  id: string
  nickname: string
  seat_index: number
}

export default function GamePage() {
  const params = useParams()
  const roomCode = (params.code as string).toUpperCase()
  const router = useRouter()

  const [room, setRoom] = useState<Room | null>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const playerId = getOrCreatePlayerId()
  const nickname = getPlayerNickname()

  const fetchData = useCallback(async () => {
    const { data: roomData } = await supabase.from('rooms').select('*').eq('id', roomCode).single()
    const { data: playersData } = await supabase.from('players').select('*').eq('room_id', roomCode).order('seat_index')
    if (roomData) setRoom(roomData)
    if (playersData) setPlayers(playersData)
    setLoading(false)
  }, [roomCode])

  useEffect(() => {
    fetchData()

    const channel = supabase
      .channel(`game-${roomCode}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomCode}`
      }, (payload) => {
        setRoom(payload.new as Room)
        if ((payload.new as Room).status === 'waiting') {
          router.push(`/room/${roomCode}`)
        }
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [roomCode, fetchData, router])

  // Update game state in Supabase (called by game components)
  async function updateGameState(newState: any) {
    await supabase.from('rooms').update({ game_state: newState }).eq('id', roomCode)
  }

  async function endGame() {
    await supabase.from('rooms').update({ status: 'waiting', game_state: {} }).eq('id', roomCode)
    router.push(`/room/${roomCode}`)
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-white text-xl animate-pulse">🃏 Dealing cards...</div>
    </div>
  )

  if (!room || !room.game_state || Object.keys(room.game_state).length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-white text-xl mb-4">Game not started yet</p>
          <button onClick={() => router.push(`/room/${roomCode}`)} className="bg-yellow-500 text-black font-bold px-6 py-3 rounded-xl">
            Back to Lobby
          </button>
        </div>
      </div>
    )
  }

  const gameProps = {
    roomCode,
    playerId,
    nickname,
    players,
    gameState: room.game_state,
    isHost: room.host_id === playerId,
    onUpdateState: updateGameState,
    onEndGame: endGame,
  }

  return (
    <div className="min-h-screen felt-bg">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-black/40">
        <div className="text-yellow-400 font-mono font-bold text-lg">{roomCode}</div>
        <div className="text-white/70 text-sm">{nickname}</div>
        {room.host_id === playerId && (
          <button onClick={endGame} className="text-red-400 hover:text-red-300 text-xs border border-red-400/30 px-3 py-1 rounded-lg">
            End Game
          </button>
        )}
      </div>

      {/* Game table */}
      {room.game_type === 'mendicot' && <MendicotTable {...gameProps} />}
      {room.game_type === 'satto' && <SattoTable {...gameProps} />}
      {(room.game_type === 'kachu_phool' || room.game_type === '420' || room.game_type === 'joker') && (
        <GenericGameTable {...gameProps} />
      )}
    </div>
  )
}
