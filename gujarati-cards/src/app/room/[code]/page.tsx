'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { supabase, getOrCreatePlayerId, getPlayerNickname } from '@/lib/supabase/client'

interface Player {
  id: string
  nickname: string
  seat_index: number
  is_ready: boolean
  is_connected: boolean
}

interface Room {
  id: string
  host_id: string
  game_type: string
  status: string
  max_players: number
  settings: any
  game_state: any
}

const GAME_NAMES: Record<string, string> = {
  mendicot: 'Mendicot (મેંડીકોટ)',
  satto: 'Satto (સત્તો)',
  kachu_phool: 'Kachu Phool (કાચૂ ફૂલ)',
  '420': '420 (ચારસો વીસ)',
  joker: 'Joker Game (જોકર ગેમ)',
}

const GAME_MIN_PLAYERS: Record<string, number> = {
  mendicot: 4, satto: 3, kachu_phool: 3, '420': 4, joker: 4,
}

export default function RoomPage() {
  const params = useParams()
  const roomCode = (params.code as string).toUpperCase()
  const router = useRouter()
  
  const [room, setRoom] = useState<Room | null>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [chatMsg, setChatMsg] = useState('')
  const [messages, setMessages] = useState<any[]>([])

  const playerId = getOrCreatePlayerId()
  const nickname = getPlayerNickname()

  const fetchRoom = useCallback(async () => {
    const { data: roomData, error: roomErr } = await supabase
      .from('rooms')
      .select('*')
      .eq('id', roomCode)
      .single()

    if (roomErr || !roomData) {
      setError('Room not found')
      setLoading(false)
      return
    }

    const { data: playersData } = await supabase
      .from('players')
      .select('*')
      .eq('room_id', roomCode)
      .order('seat_index')

    setRoom(roomData)
    setPlayers(playersData || [])
    setLoading(false)

    // If game started, redirect to game view
    if (roomData.status === 'playing') {
      router.push(`/room/${roomCode}/game`)
    }
  }, [roomCode, router])

  useEffect(() => {
    fetchRoom()

    // Mark self as connected
    supabase.from('players').update({ is_connected: true }).eq('id', playerId).eq('room_id', roomCode)

    // Subscribe to room changes
    const roomSub = supabase
      .channel(`room-${roomCode}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomCode}` }, (payload) => {
        if (payload.new) {
          setRoom(payload.new as Room)
          if ((payload.new as Room).status === 'playing') {
            router.push(`/room/${roomCode}/game`)
          }
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players', filter: `room_id=eq.${roomCode}` }, () => {
        fetchRoom()
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${roomCode}` }, (payload) => {
        setMessages(prev => [...prev.slice(-50), payload.new])
      })
      .subscribe()

    // Load recent messages
    supabase.from('messages').select('*').eq('room_id', roomCode).order('created_at').limit(50)
      .then(({ data }) => { if (data) setMessages(data) })

    return () => {
      supabase.removeChannel(roomSub)
      supabase.from('players').update({ is_connected: false }).eq('id', playerId).eq('room_id', roomCode)
    }
  }, [roomCode, playerId, fetchRoom, router])

  async function toggleReady() {
    const me = players.find(p => p.id === playerId)
    if (!me) return
    await supabase.from('players').update({ is_ready: !me.is_ready }).eq('id', playerId)
  }

  async function startGame() {
    if (!room) return
    const minPlayers = GAME_MIN_PLAYERS[room.game_type]
    if (players.length < minPlayers) {
      setError(`Need at least ${minPlayers} players to start`)
      return
    }
    
    // Initialize game state based on game type
    const { initMendicot } = await import('@/lib/games/mendicot')
    const { initSatto } = await import('@/lib/games/satto')
    const { initKachuPhool, initGame420, initJokerGame } = await import('@/lib/games/other-games')

    const playerIds = players.map(p => p.id)
    let initialState: any = {}

    try {
      if (room.game_type === 'mendicot') initialState = initMendicot(playerIds)
      else if (room.game_type === 'satto') initialState = initSatto(playerIds)
      else if (room.game_type === 'kachu_phool') initialState = initKachuPhool(playerIds)
      else if (room.game_type === '420') initialState = initGame420(playerIds)
      else if (room.game_type === 'joker') initialState = initJokerGame(playerIds)
    } catch (e: any) {
      setError(e.message)
      return
    }

    await supabase.from('rooms').update({
      status: 'playing',
      game_state: initialState,
    }).eq('id', roomCode)
  }

  async function sendChat() {
    if (!chatMsg.trim()) return
    await supabase.from('messages').insert({
      room_id: roomCode,
      player_id: playerId,
      nickname,
      content: chatMsg.trim(),
    })
    setChatMsg('')
  }

  function copyLink() {
    navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const isHost = room?.host_id === playerId
  const me = players.find(p => p.id === playerId)
  const minPlayers = room ? GAME_MIN_PLAYERS[room.game_type] : 2
  const canStart = isHost && players.length >= minPlayers

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-white text-xl animate-pulse">Loading room...</div>
    </div>
  )

  if (error && !room) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <p className="text-red-400 text-xl mb-4">{error}</p>
        <button onClick={() => router.push('/')} className="bg-yellow-500 text-black font-bold px-6 py-3 rounded-xl">
          Go Home
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen p-4 max-w-2xl mx-auto">
      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold text-white">{room ? GAME_NAMES[room.game_type] : 'Loading...'}</h1>
        <p className="text-green-300 text-sm">Waiting for players...</p>
      </div>

      {/* Room code */}
      <div className="bg-black/40 rounded-2xl p-5 mb-4 text-center border border-white/10">
        <p className="text-white/60 text-sm mb-1">Room Code — Share with friends</p>
        <div className="text-5xl font-mono font-bold text-yellow-400 tracking-widest mb-3">{roomCode}</div>
        <button
          onClick={copyLink}
          className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold px-6 py-2 rounded-xl text-sm transition-colors"
        >
          {copied ? '✓ Copied!' : '📋 Copy Link'}
        </button>
      </div>

      {/* Players */}
      <div className="bg-black/30 rounded-2xl p-4 mb-4 border border-white/10">
        <h2 className="text-white font-medium mb-3">
          Players ({players.length}/{room?.max_players})
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {Array.from({ length: room?.max_players || 4 }).map((_, i) => {
            const player = players[i]
            return (
              <div
                key={i}
                className={`player-seat ${!player ? 'empty' : ''} ${player?.id === playerId ? 'active' : ''}`}
              >
                {player ? (
                  <div>
                    <div className="flex items-center justify-center gap-2">
                      <span className="text-white font-medium">{player.nickname}</span>
                      {player.id === room?.host_id && <span className="text-yellow-400 text-xs">👑</span>}
                      {player.id === playerId && <span className="text-green-400 text-xs">(you)</span>}
                    </div>
                    <div className={`text-xs mt-1 ${player.is_ready ? 'text-green-400' : 'text-white/40'}`}>
                      {player.is_ready ? '✓ Ready' : 'Not ready'}
                    </div>
                  </div>
                ) : (
                  <div className="text-white/30 text-sm">Seat {i + 1}</div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {error && <p className="text-red-400 text-sm text-center mb-3">{error}</p>}

      {/* Actions */}
      <div className="flex gap-3 mb-4">
        <button
          onClick={toggleReady}
          className={`flex-1 font-bold py-3 rounded-xl transition-colors ${
            me?.is_ready
              ? 'bg-red-500/20 border border-red-500/50 text-red-300 hover:bg-red-500/30'
              : 'bg-green-500/20 border border-green-500/50 text-green-300 hover:bg-green-500/30'
          }`}
        >
          {me?.is_ready ? '✗ Not Ready' : '✓ Ready'}
        </button>
        {isHost && (
          <button
            onClick={startGame}
            disabled={!canStart}
            className="flex-1 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold py-3 rounded-xl transition-colors"
          >
            🎮 Start Game
          </button>
        )}
      </div>

      {isHost && !canStart && (
        <p className="text-white/50 text-xs text-center mb-4">
          Need at least {minPlayers} players to start
        </p>
      )}

      {/* Chat */}
      <div className="bg-black/30 rounded-2xl p-4 border border-white/10">
        <h3 className="text-white/70 text-sm font-medium mb-3">Chat</h3>
        <div className="h-32 overflow-y-auto mb-3 space-y-1">
          {messages.length === 0 && (
            <p className="text-white/30 text-xs text-center pt-8">No messages yet. Say hello!</p>
          )}
          {messages.map((m: any) => (
            <div key={m.id} className="text-sm">
              <span className="text-yellow-400 font-medium">{m.nickname}: </span>
              <span className="text-white/80">{m.content}</span>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={chatMsg}
            onChange={e => setChatMsg(e.target.value)}
            placeholder="Type a message..."
            maxLength={100}
            className="flex-1 bg-black/30 border border-white/20 rounded-lg px-3 py-2 text-white text-sm placeholder-white/30 focus:outline-none focus:border-yellow-400"
            onKeyDown={e => e.key === 'Enter' && sendChat()}
          />
          <button onClick={sendChat} className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold px-4 py-2 rounded-lg text-sm">
            Send
          </button>
        </div>
      </div>
    </div>
  )
}
