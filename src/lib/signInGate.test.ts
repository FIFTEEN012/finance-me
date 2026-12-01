import { describe, expect, it } from 'vitest'
import { afterSignIn, gateFor, loginUrlFor } from './signInGate'

describe('gateFor', () => {
  it('sends a signed-out visitor of any app page to the login page', () => {
    for (const path of ['/', '/dashboard', '/transactions', '/workouts', '/settings']) {
      expect(gateFor(path, false)).toBe('to-login')
    }
  })

  it('answers signed-out API calls with 401 instead of a redirect', () => {
    for (const path of ['/api/transactions', '/api/sync/changes', '/api/exchange-rates', '/api/workouts/coach-plan']) {
      expect(gateFor(path, false)).toBe('unauthorized')
    }
  })

  it('lets anyone reach the login page and sign-in itself', () => {
    expect(gateFor('/login', false)).toBe('allow')
    expect(gateFor('/api/auth/sign-in/email', false)).toBe('allow')
    expect(gateFor('/api/auth/get-session', false)).toBe('allow')
  })

  it('leaves agent ingestion to its own bearer key', () => {
    expect(gateFor('/api/agent/records', false)).toBe('allow')
  })

  it('lets a signed-in user through and sends them away from the login page', () => {
    expect(gateFor('/dashboard', true)).toBe('allow')
    expect(gateFor('/api/transactions', true)).toBe('allow')
    expect(gateFor('/login', true)).toBe('to-home')
  })

  it('does not treat look-alike paths as public', () => {
    expect(gateFor('/login-help', false)).toBe('to-login')
    expect(gateFor('/api/authx', false)).toBe('unauthorized')
  })
})

describe('afterSignIn', () => {
  it('returns to the page the user asked for', () => {
    expect(afterSignIn('/workouts')).toBe('/workouts')
    expect(afterSignIn('/transactions?month=2026-11')).toBe('/transactions?month=2026-11')
  })

  it('never leaves the app or loops back to login', () => {
    for (const next of ['https://evil.example', '//evil.example', '/\\evil.example', '/login', '/login?next=/x', '/api/transactions', '', null, undefined]) {
      expect(afterSignIn(next)).toBe('/dashboard')
    }
  })
})

describe('loginUrlFor', () => {
  it('carries the page to come back to', () => {
    expect(loginUrlFor('/workouts')).toBe('/login?next=%2Fworkouts')
    expect(loginUrlFor('/dashboard')).toBe('/login')
    expect(loginUrlFor('/')).toBe('/login?next=%2F')
  })
})
