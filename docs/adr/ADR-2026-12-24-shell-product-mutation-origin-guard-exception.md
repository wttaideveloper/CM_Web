# ADR Exception: Shell Product Mutation Origin Guard

- **Status:** Accepted, time-boxed
- **Approved:** 2026-12-24
- **Expires:** 2027-01-23
- **Scope:** Shell BFF product create, update, and media-upload mutations only

## Context

The coding handbook requires a CSRF token-header pattern for browser state changes. The Shell product client has no signed CSRF token integration or stable server-session binding available to these routes. Blocking the product mutation fix would leave the existing Shell product administration flows unusable.

## Decision

For this narrowly scoped interim change, the product mutation BFF requires an exact allowed `Origin`, uses the existing `access_token` authentication cookie or explicit authorization header, forwards cookies only to the configured backend, and rejects requests without an allowed origin.

This is an approved temporary exception; it does not establish a general alternative to the handbook's token-header standard.

## Follow-up and expiry

Track signed, session-bound CSRF token-header integration for Shell product mutations as a separate follow-up. At expiry, either complete that integration and remove this exception or request a new explicit time-boxed exception before continuing to rely on this decision.
