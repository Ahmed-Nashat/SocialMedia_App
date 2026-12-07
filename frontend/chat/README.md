# Gather chat frontend

This standalone frontend does not change the Express backend or the existing Firebase tester.

From the project root, serve the frontend with:

```sh
npx http-server frontend/chat -p 5501
```

Alternatively, use `python -m http.server 5501 --directory frontend/chat`. Open http://localhost:5501. Sign in using the existing backend's `POST /auth/login` (the default URL is `http://localhost:3000`), or choose **Explore the demo** to try the interface without a backend. Demo messages are saved in the current browser only. The access and refresh tokens are stored in sessionStorage. On page refresh, the frontend calls GET /auth/refreshToken with the refresh token and saves both rotated tokens before loading the profile or connecting the socket. Sign out clears the saved session; closing the tab normally ends it. Expired tokens require signing in again. Two-factor login is not implemented in this frontend.

The current backend provides chat history through GET /chat/ and has no dedicated friends-list endpoint or private messaging events. The frontend displays the friends array returned by GET /user/getUser. If it contains only IDs, it labels them with the last six characters because the backend does not provide friend profiles for ordinary users. No sample friends are presented as real account data. The Socket.IO browser client loads from the Socket.IO CDN, so an internet connection is required.

After a real login, `getUserData()` calls `GET /user/getUser` with the access token and displays the signed-in user's name. This endpoint returns the current user, not a friends list.

## Frontend functions

The following functions are available on `window` for connecting future API responses:

- `showUserData(users)` and `showGroupData(groups)` populate the respective lists. Each item needs `id` (or `_id`) and `name`; users may instead provide `firstName` and `lastName`. Optional fields are `initials`, `color`, and `messages` (array of `{ text, mine, time }`).
- `showData({ users, groups })` populates both lists.
- `displayChatUser(userId)` and `showGroupChat(groupId)` open the corresponding chat.
- `sendmessage(event)` handles the form and calls `sendMessage(sendTo, type)` with `type` set to `ovo` or `group`. Demo messages remain local.

## Socket events

After login the frontend connects to the configured backend URL with `auth: { token: accessToken }`. For a direct chat it emits `sendMessage` with `{ content, sendTo }`; for a group it emits `sendGroupMessage` with `{ content, groupId }`. It listens for `successmessage` (the sender's saved message) and `newmessage` (an incoming message). Both listeners expect `{ chatId, chatType: "user" | "group", text, id?, createdAt? }`. `chatId` must match the id passed to the data functions; `id` can prevent duplicate displays. For a direct chat, each client's event must identify the other user's id as `chatId`. For groups, it is the group id. The frontend waits for `successmessage` to show a sent message, rather than assuming it was delivered. These event names and payloads are frontend expectations, not an existing backend contract.

The existing backend currently implements only `helloo` (client to server, `{ message: string }`) and `hellobe` (broadcast, `{ message: { message: string } }`). Its socket authentication middleware is not correctly registered, so token authentication should not be assumed to work yet. Backend implementation must authenticate, authorize chat membership and validate messages before private messaging can work. No backend files were changed.

When a friend is selected, the frontend calls `GET /chat/?friendId=<id>&page=1&limit=20` with the access token, renders `data.messages.data`, and offers additional pages when available.
