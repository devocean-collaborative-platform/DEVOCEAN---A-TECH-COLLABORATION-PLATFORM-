// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/logger.ts
//
// Structured logger — timestamps, worker PID, log levels.
// In production, outputs JSON lines for log aggregation tools.
// In development, outputs human-readable colourised text.
// ─────────────────────────────────────────────────────────────────────────────

import { config } from './config'

type LogLevel = 'info' | 'warn' | 'error' | 'debug'

function formatMessage(level: LogLevel, message: string, meta?: Record<string, unknown>): string {
  const timestamp = new Date().toISOString()
  const pid = process.pid

  if (config.isProduction) {
    // Machine-readable JSON for log aggregation (e.g. OCI Logging, Datadog)
    return JSON.stringify({ timestamp, pid, level, message, ...meta })
  }

  // Human-readable dev output
  const colours: Record<LogLevel, string> = {
    info:  '\x1b[36m',  // cyan
    warn:  '\x1b[33m',  // yellow
    error: '\x1b[31m',  // red
    debug: '\x1b[90m',  // grey
  }
  const reset = '\x1b[0m'
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : ''
  return `${colours[level]}[${timestamp}] [PID:${pid}] [${level.toUpperCase()}]${reset} ${message}${metaStr}`
}

export const logger = {
  info:  (msg: string, meta?: Record<string, unknown>) => console.log(formatMessage('info', msg, meta)),
  warn:  (msg: string, meta?: Record<string, unknown>) => console.warn(formatMessage('warn', msg, meta)),
  error: (msg: string, meta?: Record<string, unknown>) => console.error(formatMessage('error', msg, meta)),
  debug: (msg: string, meta?: Record<string, unknown>) => {
    if (!config.isProduction) console.debug(formatMessage('debug', msg, meta))
  },
}
