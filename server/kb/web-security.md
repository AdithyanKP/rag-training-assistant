# Web Security

## Input Validation

Input validation means checking untrusted data before using it. APIs should validate body fields, query parameters, route parameters, uploaded files, and headers when those values influence behavior.

Validation should happen on the server even when the frontend also validates. Client-side checks improve user experience, but attackers can bypass them.

## Authentication

Authentication verifies who a user is. Authorization decides what that verified user is allowed to do. Applications should keep these checks separate and enforce authorization on the server.
