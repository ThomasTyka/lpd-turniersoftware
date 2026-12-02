/**
 * P1-34: Tablet ohne Adresszeile und ohne Android-Statusleiste.
 *
 * Die installierte App (manifest.json, display: fullscreen) nimmt die
 * Adresszeile weg; die Statusleiste lässt Chrome auf manchen Tablets aber
 * stehen. Echtes Vollbild darf eine Seite nur nach einem Tipp anfordern –
 * deshalb prüft jeder Tipp, ob das Tablet noch im Vollbild ist, und schaltet
 * es sonst wieder ein. Wischt jemand die Leisten vom Rand herein, sind sie
 * beim nächsten Tipp wieder weg.
 *
 * `pointerup` statt `pointerdown`: bei Fingern zählt erst das Loslassen als
 * Nutzer-Geste, die der Browser für Vollbild verlangt. Capture-Phase, damit
 * es auch greift, wenn eine Taste das Ereignis selbst abfängt.
 */
export function keepTabletFullscreen(): void {
  const root = document.documentElement
  if (typeof root.requestFullscreen !== 'function') return

  const ensure = () => {
    if (document.fullscreenElement) return
    root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {
      // Abgelehnt (z. B. keine gültige Geste) – beim nächsten Tipp erneut.
    })
  }

  document.addEventListener('pointerup', ensure, true)
}
