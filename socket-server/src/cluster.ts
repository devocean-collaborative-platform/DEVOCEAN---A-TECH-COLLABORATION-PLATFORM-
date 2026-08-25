// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/cluster.ts
//
// Multi-core cluster entry point for production on OCI ARM VM.
//
// The OCI Ampere A1 free tier gives you 2 OCPUs (4 threads on ARM).
// This file spawns N worker processes (auto-detected from os.cpus()),
// each running the full Socket.IO server with a shared Redis adapter.
//
// Why cluster + Redis adapter?
//   - Each worker is an independent Node.js process with its own event loop.
//   - The Redis pub/sub adapter bridges messages between workers so that
//     a message sent by a socket in Worker 1 is received by a socket in Worker 2.
//   - This gives true horizontal scaling without external orchestration.
//
// Monitoring:
//   - If a worker crashes, the primary respawns it automatically.
//   - All worker exits are logged with exit codes for debugging.
// ─────────────────────────────────────────────────────────────────────────────

import cluster from 'cluster'
import 'dotenv/config'
import { logger } from './logger'

const WORKER_COUNT = (() => {
  const envCount = parseInt(process.env.WORKER_COUNT ?? '0', 10)
  if (envCount > 0) return envCount
  // Engine.IO keeps polling session IDs in process memory. The Redis adapter
  // relays Socket.IO events but does not share those session IDs, so workers
  // cannot safely be auto-scaled without a sticky-session layer.
  return 1
})()

if (cluster.isPrimary) {
  logger.info(`[Cluster] Primary PID ${process.pid} — spawning ${WORKER_COUNT} workers`)

  // Spawn workers
  for (let i = 0; i < WORKER_COUNT; i++) {
    cluster.fork()
  }

  // Auto-respawn on crash
  cluster.on('exit', (worker, code, signal) => {
    const reason = signal ?? `exit code ${code}`
    logger.error(`[Cluster] Worker PID ${worker.process.pid} died (${reason}) — respawning`)
    cluster.fork()
  })

  cluster.on('online', (worker) => {
    logger.info(`[Cluster] Worker PID ${worker.process.pid} is online`)
  })

  // Graceful shutdown: forward SIGTERM to all workers
  process.on('SIGTERM', () => {
    logger.info('[Cluster] SIGTERM received — shutting down all workers')
    for (const id in cluster.workers) {
      cluster.workers[id]?.send('SHUTDOWN')
    }
    setTimeout(() => process.exit(0), 5000)
  })
} else {
  // Worker process — import and run the server
  // Each worker has its own Socket.IO instance, connected via Redis adapter
  require('./server')
}
