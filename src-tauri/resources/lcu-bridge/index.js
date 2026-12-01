/**
 * @name VinciSkin Bridge
 * @description Reports the champ-select pick to the VinciSkin manager.
 */

const ENDPOINT = 'http://127.0.0.1:__PORT__/state?token=__TOKEN__'
const EVENT = 'OnJsonApiEvent_lol-champ-select_v1_session'
const PHASE_EVENT = 'OnJsonApiEvent_lol-gameflow_v1_phase'

const FLOW_EVENT = 'OnJsonApiEvent_lol-gameflow_v1_session'
let queueId = null
let currentSession = null

let retry = 1000
let last = ''

/** Send the pick when it changes, never on a clock. */
function post(championId, skinId, enemies = [0, 0, 0, 0, 0], inSelect = false) {
  const body = JSON.stringify({ championId, skinId, enemies, inSelect, queueId: inSelect ? (currentSession?.queueId || queueId) : null })
  if (body === last) return

  last = body
  fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', body }).catch(() => {})
}

function report(eventType, session) {
  currentSession = eventType === 'Delete' ? null : session
  if (!currentSession) {
    post(0, 0)
    return
  }

  const me = (session.myTeam || []).find(player => player.cellId === session.localPlayerCellId)
  const enemies = Array.from({ length: 5 }, (_, i) => {
    const id = session.theirTeam?.[i]?.championId
    return Number.isInteger(id) && id > 0 ? id : 0
  })
  post(Number(me?.championId) || 0, Number(me?.selectedSkinId) || 0, enemies, true)
}

/**
 * Follow the session over the client's own event stream.
 *
 * The page is served by the local API, so the socket rides the credentials the
 * page already has. Nothing here runs on a timer: a tick per second is what
 * made the previous bridge leak a handle per request.
 */
function connect() {
  const socket = new WebSocket(`wss://${location.host}/`)

  let sessionEvents = 0
  let flowEvents = 0
  function updateFlow(flow) {
    queueId = flow?.gameData?.queue?.id || null
    if (currentSession) report('Update', currentSession)
  }

  socket.onopen = () => {
    currentSession = null
    queueId = null
    socket.send(JSON.stringify([5, FLOW_EVENT]))
    fetch('/lol-gameflow/v1/session')
      .then(response => response.ok ? response.json() : null)
      .then(flow => { if (!flowEvents && socket.readyState === WebSocket.OPEN) updateFlow(flow) })
      .catch(() => {})
    retry = 1000
    socket.send(JSON.stringify([5, EVENT]))
    socket.send(JSON.stringify([5, PHASE_EVENT]))

    // Events only arrive on a change, so read once to seed the current pick.
    fetch('/lol-champ-select/v1/session')
      .then(response => (response.ok ? response.json() : response.text().then(() => null)))
      .then(session => { if (!sessionEvents && socket.readyState === WebSocket.OPEN) report('Update', session) })
      .catch(() => {})
  }

  socket.onmessage = event => {
    let message

    try {
      message = JSON.parse(event.data)
    } catch {
      return
    }

    if (!Array.isArray(message) || message[0] !== 8) return

    if (message[1] === FLOW_EVENT) {
      flowEvents++
      updateFlow(message[2]?.eventType === 'Delete' ? null : message[2]?.data)
      return
    }

    if (message[1] === PHASE_EVENT) {
      const phase = (message[2] || {}).data
      if (phase === 'GameStart' || phase === 'InProgress' || phase === 'Reconnect') {
        sessionEvents++
        report('Delete', null)
      }
      return
    }

    if (message[1] !== EVENT) return

    sessionEvents++
    const payload = message[2] || {}
    report(payload.eventType, payload.data)
  }

  socket.onclose = () => {
    setTimeout(connect, retry)
    retry = Math.min(retry * 2, 30000)
  }
}

connect()
