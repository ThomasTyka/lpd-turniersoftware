import { useEffect, useState } from 'react'
import { api, type KoGame, type KoState } from './api'
import { createLiveConnection } from './realtime'
import logo from './assets/logo-full-transparent.svg'
import { brandingColors, useBranding } from './LiveGameView'

/**
 * Siegerehrung: static 1./2./3.-Platz podium for the Leinwand, matching the
 * old system's scoreboard/[eventId]/siegerehrung page - a plain, unanimated
 * result screen, opened manually by the Regie once a tournament has
 * finished (there was no auto-trigger in the old system either). Derives
 * placements from the existing KO-bracket data rather than a dedicated
 * endpoint: the final match's winner/loser are 1st/2nd, the "Spiel um
 * Platz 3" match's winner is 3rd. Reached via ?siegerehrung=<eventId>, with
 * an optional &tournament=<tournamentId> for events running several
 * tournaments side by side.
 */
export function SiegerehrungView({ eventId }: { eventId: string; requestedTournamentId?: string }) {
  const [ko, setKo] = useState<KoState | null | undefined>(undefined)
  const branding = useBranding(eventId)
  const { primary, secondary } = brandingColors(branding)

  // Paket 5: Plätze aus dem K.O.-Baum – Finale 1./2. (bzw. 3. bei einem
  // Finale zu dritt), sonst der Sieger des Spiels um Platz 3.
  useEffect(() => {
    let cancelled = false
    const load = () =>
      api
        .getKo(eventId)
        .then((result) => !cancelled && setKo(result))
        .catch(() => {})
    load()
    const interval = setInterval(load, 10000)
    const stop = createLiveConnection({
      setup: (connection) => connection.on('koUpdated', load),
      onConnected: async (connection) => {
        await connection.invoke('JoinEvent', eventId)
        load()
      },
    })
    return () => {
      cancelled = true
      clearInterval(interval)
      stop()
    }
  }, [eventId])

  const matches = ko === undefined ? null : ko
  const lastRound = ko?.rounds[ko.rounds.length - 1]
  const finalGame = lastRound?.games.find((g) => !g.isThirdPlace)
  const thirdGame = lastRound?.games.find((g) => g.isThirdPlace)
  const nameOf = (game: KoGame | undefined, place: number) => {
    const id = game?.result[place - 1]
    return id ? (game!.slots.find((s) => s.playerId === id)?.name ?? null) : null
  }
  const first = finalGame?.decided ? { name: nameOf(finalGame, 1) } : null
  const second = first ? { name: nameOf(finalGame, 2) } : null
  const third = thirdGame ? (thirdGame.decided ? { name: nameOf(thirdGame, 1) } : null) : first ? { name: nameOf(finalGame, 3) } : null

  return (
    <main
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        boxSizing: 'border-box',
        padding: '2rem',
        background: secondary,
        color: primary,
        fontFamily: 'var(--lpd-font)',
      }}
    >
      <img
        src={branding?.hasLogo ? api.logoUrl(eventId, branding.logoVersion) : logo}
        alt="Logo"
        height={40}
        style={{ alignSelf: 'center', marginBottom: '1.5rem' }}
      />

      {matches === null && <p style={{ textAlign: 'center' }}>Lädt…</p>}
      {matches !== null && !first && <p style={{ textAlign: 'center', opacity: 0.7 }}>Turnier noch nicht abgeschlossen.</p>}

      {first && (
        <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: '1.5rem' }}>
          <PodiumPlace place={2} name={second?.name ?? null} medal="🥈" height="60%" color={primary} />
          <PodiumPlace place={1} name={first.name} medal="🏆" height="85%" color={primary} />
          <PodiumPlace place={3} name={third?.name ?? null} medal="🥉" height="42%" color={primary} />
        </div>
      )}
    </main>
  )
}

function PodiumPlace({ place, name, medal, height, color }: { place: number; name: string | null; medal: string; height: string; color: string }) {
  return (
    <div data-testid={`podium-${place}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem', width: '16rem' }}>
      <span style={{ fontSize: '2.5rem' }}>{medal}</span>
      <span style={{ fontSize: '1.3rem', fontWeight: 700, textAlign: 'center' }}>{name ?? '—'}</span>
      <div
        style={{
          width: '100%',
          height,
          borderRadius: '0.5rem 0.5rem 0 0',
          background: `color-mix(in srgb, ${color} 22%, transparent)`,
          border: `1px solid ${color}`,
          borderBottom: 'none',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          paddingTop: '0.6rem',
          fontSize: '2rem',
          fontWeight: 700,
        }}
      >
        {place}
      </div>
    </div>
  )
}
