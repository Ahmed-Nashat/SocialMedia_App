# Gather chat frontend

This standalone frontend does not change the Express backend or the existing Firebase tester.

From the project root, serve the frontend with:

```sh
npx http-server frontend/chat -p 5501
```

Alternatively, use `python -m http.server 5501 --directory frontend/chat`. Open http://localhost:5501. Sign in using the existing backend's `POST /auth/login` (the default URL is `http://localhost:3000`), or choose **Explore the demo** to try the interface without a backend. Demo messages are saved in the current browser only. Sign out clears the in-memory login session. Two-factor login is not implemented in this frontend.

The current backend has no friends-list endpoint, chat history endpoint, or private messaging events. A real login therefore shows an empty friends list until those features are implemented. No sample friends are presented as real account data. The UI does not currently connect to Socket.IO or emit proposed events.

## Socket events

The current server registers `helloo` (client to server, `{ message: string }`, minimum three characters) and broadcasts `hellobe` (server to clients, `{ message: { message: string } }`). These are a broadcast test, not private chat. The socket gateway's authentication middleware is not correctly registered, so token authentication should not be assumed to work yet.

A suggested contract for implementing private chat later:

- Connection authentication: `io(serverUrl, { auth: { token: accessToken } })`; validate the token before accepting the connection.
- `conversation:join` client → server: `{ conversationId }`, with an acknowledgement `{ ok: true }` or `{ ok: false, error }`. Check membership before joining.
- `message:send` client → server: `{ conversationId, text, clientMessageId }`, acknowledged with the persisted message or an error. Check membership, validate input, and deduplicate by client message ID.
- `message:new` server → conversation members: `{ id, conversationId, senderId, text, createdAt, clientMessageId }`.
- `typing:start` and `typing:stop` client → server: `{ conversationId }`; relay to other members with `userId` after checking membership.
- `conversation:leave` client → server: `{ conversationId }`.

The server also needs authenticated APIs to list friends and fetch conversation history. These names and payloads are proposals, not events implemented by the current backend or frontend.
