'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase, generateRoomCode, getOrCreatePlayerId, getPlayerNickname, setPlayerNickname } from '@/lib/supabase/client'

const GAMES = [
  {
    id: 'mendicot',
    name: 'Mendicot',
    gujarati: 'મેંડીકોટ',
    emoji: '🃏',
    players: '4 players',
    desc: '2 teams. Win tricks. Collect four 10s to sweep!',
    minPlayers: 4,
    maxPlayers: 4,
  },
  {
    id: 'satto',
    name: 'Satto',
    gujarati: 'સત્તો',
    emoji: '7️⃣',
    players: '3–8 players',
    desc: 'Start from 7♠ and build sequences. Empty your hand first!',
    minPlayers: 3,
    maxPlayers: 8,
  },
  {
    id: 'kachu_phool',
    name: 'Kachu Phool',
    gujarati: 'કાચૂ ફૂલ',
    emoji: '💔',
    players: '3–6 players',
    desc: 'Avoid hearts & Queen of Spades. Shoot the moon!',
    minPlayers: 3,
    maxPlayers: 6,
  },
  {
    id: '420',
    name: '420',
    gujarati: 'ચારસો વીસ',
    emoji: '🎯',
    players: '4 players',
    desc: 'Bid your tricks. Choose trump. Race to 420 points!',
    minPlayers: 4,
    maxPlayers: 4,
  },
  {
    id: 'joker',
    name: 'Joker Game',
    gujarati: 'જોકર ગેમ',
    emoji: '🃏',
    players: '4–6 players',
    desc: 'Wild jokers as trump. Team up and dominate!',
    minPlayers: 4,
    maxPlayers: 6,
  },
]

export default function HomePage() {
  const router = useRouter()
  const [nickname, setNickname] = useState('')
  const [nicknameSet, setNicknameSet] = useState(false)
  const [selectedGame, setSelectedGame] = useState<string | null>(null)
  const [joinCode, setJoinCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'create' | 'join'>('create')

  useEffect(() => {
    const saved = getPlayerNickname()
    if (saved) {
      setNickname(saved)
      setNicknameSet(true)
    }
  }, [])

  async function createRoom() {
    if (!nickname.trim()) { setError('Enter your name first'); return }
    if (!selectedGame) { setError('Select a game first'); return }
    
    setLoading(true)
    setError('')
    
    try {
      const playerId = getOrCreatePlayerId()
      setPlayerNickname(nickname.trim())
      const roomCode = generateRoomCode()
      const game = GAMES.find(g => g.id === selectedGame)!

      // Create room
      const { error: roomErr } = await supabase.from('rooms').insert({
        id: roomCode,
        host_id: playerId,
        game_type: selectedGame,
        max_players: game.maxPlayers,
        status: 'waiting',
        game_state: {},
      })
      if (roomErr) throw roomErr

      // Join as first player
      const { error: playerErr } = await supabase.from('players').insert({
        id: playerId,
        room_id: roomCode,
        nickname: nickname.trim(),
        seat_index: 0,
        is_ready: false,
        is_connected: true,
      })
      if (playerErr) throw playerErr

      router.push(`/room/${roomCode}`)
    } catch (e: any) {
      setError(e.message || 'Failed to create room')
      setLoading(false)
    }
  }

  async function joinRoom() {
    if (!nickname.trim()) { setError('Enter your name first'); return }
    const code = joinCode.trim().toUpperCase()
    if (code.length !== 6) { setError('Enter a valid 6-character room code'); return }
    
    setLoading(true)
    setError('')
    
    try {
      const playerId = getOrCreatePlayerId()
      setPlayerNickname(nickname.trim())

      // Check room exists and has space
      const { data: room, error: roomErr } = await supabase
        .from('rooms')
        .select('*, players(*)')
        .eq('id', code)
        .single()
      
      if (roomErr || !room) throw new Error('Room not found. Check the code!')
      if (room.status === 'playing') throw new Error('Game already started')
      if (room.players.length >= room.max_players) throw new Error('Room is full!')

      // Check if already in room
      const alreadyIn = room.players.some((p: any) => p.id === playerId)
      if (!alreadyIn) {
        const { error: playerErr } = await supabase.from('players').insert({
          id: playerId,
          room_id: code,
          nickname: nickname.trim(),
          seat_index: room.players.length,
          is_ready: false,
          is_connected: true,
        })
        if (playerErr) throw playerErr
      }

      router.push(`/room/${code}`)
    } catch (e: any) {
      setError(e.message || 'Failed to join room')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-start py-8 px-4">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-white mb-1" style={{ fontFamily: 'Georgia, serif' }}>
          🃏 Gujarati Card Games
        </h1>
        <p className="text-green-300 text-sm">ગુજરાતી પત્તાં રમત • Free • No login needed</p>
      </div>

      {/* Nickname */}
      <div className="w-full max-w-md mb-6">
        <label className="block text-green-300 text-sm mb-2 font-medium">Your Name</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={nickname}
            onChange={e => setNickname(e.target.value)}
            placeholder="Enter nickname..."
            maxLength={20}
            className="flex-1 bg-black/30 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-yellow-400 text-lg"
            onKeyDown={e => e.key === 'Enter' && setNicknameSet(true)}
          />
          <button
            onClick={() => { setPlayerNickname(nickname.trim()); setNicknameSet(true) }}
            className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold px-5 py-3 rounded-xl transition-colors"
          >
            ✓
          </button>
        </div>
        {nicknameSet && nickname && (
          <p className="text-green-400 text-xs mt-1">Welcome, {nickname}!</p>
        )}
      </div>

      {/* Tab selector */}
      <div className="flex gap-2 mb-6 bg-black/30 rounded-xl p-1">
        <button
          onClick={() => setTab('create')}
          className={`px-6 py-2 rounded-lg font-medium transition-all ${tab === 'create' ? 'bg-yellow-500 text-black' : 'text-white/70 hover:text-white'}`}
        >
          Create Room
        </button>
        <button
          onClick={() => setTab('join')}
          className={`px-6 py-2 rounded-lg font-medium transition-all ${tab === 'join' ? 'bg-yellow-500 text-black' : 'text-white/70 hover:text-white'}`}
        >
          Join Room
        </button>
      </div>

      {tab === 'create' ? (
        <div className="w-full max-w-2xl">
          {/* Game selection */}
          <p className="text-green-300 text-sm mb-3 font-medium">Select a Game</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
            {GAMES.map(game => (
              <button
                key={game.id}
                onClick={() => setSelectedGame(game.id)}
                className={`game-card text-left ${selectedGame === game.id ? 'selected' : ''}`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <span className="text-2xl mr-2">{game.emoji}</span>
                    <span className="font-bold text-white text-lg">{game.name}</span>
                  </div>
                  <span className="text-yellow-400 text-xs bg-yellow-400/10 px-2 py-1 rounded-full whitespace-nowrap">
                    {game.players}
                  </span>
                </div>
                <p className="text-white/60 text-xs">{game.gujarati}</p>
                <p className="text-white/70 text-sm mt-1">{game.desc}</p>
              </button>
            ))}
          </div>

          {error && <p className="text-red-400 text-sm mb-3 text-center">{error}</p>}
          
          <button
            onClick={createRoom}
            disabled={loading || !selectedGame || !nickname.trim()}
            className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold py-4 rounded-xl text-lg transition-colors"
          >
            {loading ? 'Creating...' : '🎮 Create Game Room'}
          </button>
        </div>
      ) : (
        <div className="w-full max-w-md">
          <p className="text-green-300 text-sm mb-3 font-medium">Enter Room Code</p>
          <input
            type="text"
            value={joinCode}
            onChange={e => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            placeholder="e.g. ABC123"
            maxLength={6}
            className="w-full bg-black/30 border border-white/20 rounded-xl px-4 py-4 text-white text-center text-3xl font-mono font-bold tracking-widest placeholder-white/20 focus:outline-none focus:border-yellow-400 mb-4"
          />
          {error && <p className="text-red-400 text-sm mb-3 text-center">{error}</p>}
          <button
            onClick={joinRoom}
            disabled={loading || joinCode.length !== 6 || !nickname.trim()}
            className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold py-4 rounded-xl text-lg transition-colors"
          >
            {loading ? 'Joining...' : '🚪 Join Room'}
          </button>
          <p className="text-white/40 text-xs text-center mt-4">
            Ask the room host for their 6-character code
          </p>
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto pt-12 text-center text-white/30 text-xs">
        <p>No login • No data stored • Rooms auto-close after game</p>
        <p className="mt-1">Free forever ✨</p>
      </div>
    </div>
  )
}
