"""Security services: API key storage via Windows Credential Manager, permission
policy evaluation, and the append-only audit log.

Not implemented in M0; lands in M3/M7. HTTP bearer-token middleware lives in
``app.core.security`` because it is core request plumbing.
"""
