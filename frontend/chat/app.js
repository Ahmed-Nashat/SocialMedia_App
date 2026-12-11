const $ = (selector) => document.querySelector(selector);
const storageKey = "gather-demo-conversations-v1";
const sessionKey = "gather-login-session-v1";
const sampleFriends = [
  {
    id: "maya",
    name: "Maya Bennett",
    initials: "MB",
    color: "#e8dcd0",
    messages: [
      { text: "Hey! How has your week been?", mine: false, time: "10:24 AM" },
      {
        text: "Pretty good! It is so nice to hear from you.",
        mine: true,
        time: "10:26 AM",
      },
    ],
  },
  {
    id: "jordan",
    name: "Jordan Lee",
    initials: "JL",
    color: "#dce9e3",
    messages: [
      { text: "We should catch up soon ✨", mine: false, time: "Yesterday" },
    ],
  },
  {
    id: "sam",
    name: "Sam Rivera",
    initials: "SR",
    color: "#eee2d7",
    messages: [
      { text: "That sounds like a plan!", mine: false, time: "Monday" },
    ],
  },
  {
    id: "alex",
    name: "Alex Morgan",
    initials: "AM",
    color: "#e4e2ed",
    messages: [
      { text: "Thanks for sharing that with me.", mine: false, time: "Sunday" },
    ],
  },
];
let friends = [];
let selectedId = null;
let demo = false;
let session = null;
let socket = null;
let groups = [];
let groupsStatus = "loaded";
let selectedType = "user";
let friendsStatus = "loading";
let chatRequest = 0;

async function displayAvatar(element, image, initials, base = session?.base) {
  element.replaceChildren(document.createTextNode(initials || "?"));
  const version = String(Number(element.dataset.avatarVersion || 0) + 1);
  element.dataset.avatarVersion = version;
  if (typeof image !== "string" || !image.trim()) return;
  try {
    let url;
    if (/^https?:\/\//i.test(image)) {
      url = image;
    } else if (base) {
      // The uploads route streams the image for the complete S3 key.
      const key = encodeURIComponent(image);
      url = `${base}/uploads/${key}`;
    }
    if (
      !url ||
      !/^https?:\/\//i.test(url) ||
      element.dataset.avatarVersion !== version
    )
      return;
    const img = document.createElement("img");
    img.alt = "";
    img.addEventListener("error", () => {
      if (element.dataset.avatarVersion === version)
        element.replaceChildren(document.createTextNode(initials || "?"));
    });
    img.src = url;
    element.replaceChildren(img);
  } catch {
    // Keep initials when the image is unavailable.
  }
}

function normalizeChat(item, type) {
  const id = String(item.id ?? item._id ?? "");
  const name =
    item.name ??
    item.groupName ??
    [item.firstName, item.lastName].filter(Boolean).join(" ");
  if (!id || !name) return null;
  return {
    id,
    name,
    type,
    initials:
      item.initials ??
      name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase(),
    color: item.color ?? "#e4edda",
    image: item.image ?? item.groupCover,
    messages: Array.isArray(item.messages) ? item.messages : [],
  };
}
async function getUserData() {
  if (!session) return;
  const currentSession = session;
  const profileError = $("#profile-error");
  profileError.textContent = "";
  try {
    const response = await fetch(`${currentSession.base}/user/getUser`, {
      headers: { Authorization: `Bearer ${currentSession.token}` },
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(
        result.message || result.msg || "Could not load your profile.",
      );
    if (!result.data || typeof result.data !== "object")
      throw new Error("The server did not return user data.");
    if (session !== currentSession) return;
    currentSession.user = result.data;
    const userFriends = result.data.friends;
    if (Array.isArray(userFriends)) {
      friendsStatus = "loaded";
      showUserData(
        userFriends
          .map((friend) => {
            if (typeof friend === "string")
              return { id: friend, name: `Friend ? ${friend.slice(-6)}` };
            if (!friend || typeof friend !== "object") return null;
            const id = friend.id ?? friend._id;
            if (!id) return null;
            return {
              ...friend,
              name:
                friend.name ||
                [friend.firstName, friend.lastName].filter(Boolean).join(" ") ||
                `Friend ? ${String(id).slice(-6)}`,
            };
          })
          .filter(Boolean),
      );
    } else {
      friendsStatus = "unavailable";
      renderFriends();
    }
    const name = [result.data.firstName, result.data.lastName]
      .filter(Boolean)
      .join(" ");
    $("#profile-name").textContent =
      name || result.data.userName || currentSession.email;
    displayAvatar(
      $(".avatar.me"),
      result.data.image,
      (name || currentSession.email).charAt(0).toUpperCase(),
      currentSession.base,
    );
  } catch (error) {
    if (session !== currentSession) return;
    friendsStatus = "error";
    renderFriends();
    profileError.textContent =
      error instanceof TypeError
        ? "Could not reach the backend to load your profile."
        : error.message;
  }
}
async function loadGroups(currentSession) {
  groupsStatus = "loading";
  try {
    const response = await fetch(`${currentSession.base}/chat/group`, {
      headers: { Authorization: `Bearer ${currentSession.token}` },
    });
    if (!response.ok) throw new Error("Could not load your groups.");
    const { data } = await response.json();
    if (!Array.isArray(data)) throw new Error("Invalid group list.");
    if (session === currentSession) showGroupData(data);
  } catch {
    if (session !== currentSession) return;
    groupsStatus = "error";
    renderFriends();
  }
}
function showUserData(users = []) {
  friends = users.map((user) => normalizeChat(user, "user")).filter(Boolean);
  renderFriends();
}
function showGroupData(data = []) {
  groups = data.map((group) => normalizeChat(group, "group")).filter(Boolean);
  groupsStatus = "loaded";
  if (socket?.connected) {
    for (const group of groups) {
      socket.emit("join_room", { roomId: group.id });
    }
  }
  renderFriends();
}
function showData({ users = [], groups: groupData = [] } = {}) {
  showUserData(users);
  showGroupData(groupData);
}
function displayChatUser(id) {
  selectFriend(String(id), "user");
}
function showGroupChat(id) {
  selectFriend(String(id), "group");
}
function activeChat() {
  return (selectedType === "group" ? groups : friends).find(
    (chat) => chat.id === selectedId,
  );
}
function connectSocket() {
  if (typeof window.io !== "function") {
    $("#profile-status").textContent = "Socket.IO client unavailable";
    return;
  }
  socket = window.io(session.base, { auth: { token: session.token } });
  socket.on("connect", () => {
    $("#profile-status").textContent = "Connected";
  });
  socket.on("disconnect", () => {
    $("#profile-status").textContent = "Disconnected";
  });
  socket.on("connect_error", () => {
    $("#profile-status").textContent = "Connection error";
  });
  socket.on("successmessage", (data) => receiveMessage(data, true));
  socket.on("newmessage", (data) => receiveMessage(data, false));
  socket.on("custom-error", (error) => {
    $("#chat-notice").textContent =
      error?.message || "Could not send the message.";
  });
}
function receiveMessage(data, mine) {
  const isGroup = data.chatType === 1; // chatTypeEnum.group
  const chatId = isGroup ? data.chatId : mine ? data.receiverId : data.senderId;

  const friend = (isGroup ? groups : friends).find(
    (item) => item.id === String(chatId),
  );

  if (!friend || typeof data.text !== "string") return;
  if (data.id && friend.messages.some((message) => message.id === data.id)) {
    return;
  }

  const date = new Date(data.createdAt);

  friend.chatId = data.chatId;
  friend.messages.push({
    id: data.id,
    text: data.text,
    mine,
    timestamp: date.valueOf() || 0,
    time: Number.isNaN(date.valueOf())
      ? ""
      : new Intl.DateTimeFormat(undefined, {
          hour: "numeric",
          minute: "2-digit",
        }).format(date),
  });

  renderFriends();

  if (selectedId === friend.id && selectedType === friend.type) {
    renderMessages();
  }
}
function sendMessage(sendTo, type) {
  const input = $("#message-input");
  const content = input.value.trim();
  const chat = activeChat();
  if (!chat || !content || !sendTo || !["ovo", "group"].includes(type)) return;
  if (demo) {
    chat.messages.push({
      text: content,
      mine: true,
      time: new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date()),
    });
    try {
      localStorage.setItem(storageKey, JSON.stringify(friends));
    } catch {
      $("#chat-notice").textContent =
        "Demo mode ? Browser storage is unavailable; messages will disappear when you leave.";
    }
    renderFriends();
    renderMessages();
  } else {
    if (!socket?.connected) {
      $("#chat-notice").textContent =
        "Socket disconnected. Message was not sent.";
      return;
    }
    if (type === "ovo") {
      const data = {
        content,
        sendTo,
      };
      socket.emit("sendMessage", data);
    } else if (type === "group") {
      if (content.length < 5 || content.length > 5000) {
        $("#chat-notice").textContent =
          "Enter a message between 5 and 5,000 characters.";
        return;
      }
      $("#chat-notice").textContent = "";
      const data = {
        content,
        groupId: sendTo,
      };
      socket.emit("sendGroupMessage", data);
    }
  }
  input.value = "";
  input.focus();
}
function sendmessage(event) {
  event?.preventDefault();
  const chat = activeChat();
  if (chat) sendMessage(chat.id, selectedType === "group" ? "group" : "ovo");
}
// Expose data adapters for integration with future API responses.
Object.assign(window, {
  sendmessage,
  sendMessage,
  showData,
  displayChatUser,
  showGroupData,
  showGroupChat,
  showUserData,
});

function loadDemo() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (
      Array.isArray(saved) &&
      saved.every(
        (f) =>
          typeof f.id === "string" &&
          typeof f.name === "string" &&
          Array.isArray(f.messages),
      )
    )
      return saved;
  } catch {
    /* Fall back to the sample conversations. */
  }
  return structuredClone(sampleFriends);
}
function showApp() {
  $("#login-view").classList.add("hidden");
  $("#app-view").classList.remove("hidden");
  $("#profile-name").textContent = demo ? "Demo account" : session.email;
  $("#profile-status").textContent = demo
    ? "Sample conversations"
    : "Signed in";
  if (session && !demo) {
    session.profileRequest = getUserData();
    loadGroups(session);
  }
  renderFriends();
}
function renderFriends() {
  const list = $("#friends");
  list.replaceChildren();
  $("#friend-count").textContent = friends.length + groups.length;
  const search = $("#search").value.trim().toLowerCase();
  const matchesSearch = (chat) => chat.name.toLowerCase().includes(search);
  const visibleFriends = friends.filter(matchesSearch);
  const visibleGroups = groups.filter(matchesSearch);
  if (visibleFriends.length) {
    visibleFriends.forEach((friend) => list.append(renderChatRow(friend)));
  } else {
    const message = friends.length
      ? "No direct chats match your search."
      : friendsStatus === "loading"
        ? "Loading your friends…"
        : friendsStatus === "error"
          ? "Could not load your friends."
          : friendsStatus === "unavailable"
            ? "Your account response did not include a friends list."
            : "No direct chats yet.";
    appendListStatus(list, message);
  }
  if (demo && !groups.length) return;

  const heading = document.createElement("h3");
  heading.className = "list-label";
  heading.textContent = "GROUPS";
  list.append(heading);
  if (visibleGroups.length) {
    visibleGroups.forEach((group) => list.append(renderChatRow(group)));
  } else {
    const message =
      groupsStatus === "loading"
        ? "Loading your groups…"
        : groupsStatus === "error"
          ? "Could not load your groups."
          : groups.length
            ? "No groups match your search."
            : "You don’t belong to any groups yet.";
    appendListStatus(list, message);
  }
}
function appendListStatus(list, message) {
  const status = document.createElement("p");
  status.className = "empty-list";
  status.setAttribute("role", "status");
  status.textContent = message;
  list.append(status);
}
function renderChatRow(friend) {
  const button = document.createElement("button");
  button.className = `friend${friend.id === selectedId && friend.type === selectedType ? " active" : ""}`;
  button.type = "button";
  const avatar = document.createElement("span");
  avatar.className = "avatar";
  displayAvatar(avatar, friend.image, friend.initials);
  avatar.style.background = friend.color;
  const details = document.createElement("span");
  details.className = "friend-text";
  const name = document.createElement("strong");
  name.textContent = friend.name;
  const preview = document.createElement("small");
  const last = friend.messages.at(-1);
  preview.textContent = last
    ? `${last.mine ? "You: " : ""}${last.text}`
    : friend.type === "group"
      ? "Group chat"
      : "Start a conversation";
  details.append(name, preview);
  const time = document.createElement("span");
  time.className = "friend-time";
  time.textContent = last?.time || "";
  button.append(avatar, details, time);
  button.addEventListener("click", () =>
    friend.type === "group"
      ? showGroupChat(friend.id)
      : displayChatUser(friend.id),
  );
  return button;
}
function selectFriend(id, type = "user") {
  const friend = (type === "group" ? groups : friends).find((f) => f.id === id);
  if (!friend) return;
  selectedId = id;
  selectedType = type;
  $("#empty-chat").classList.add("hidden");
  $("#conversation").classList.remove("hidden");
  $("#app-view").classList.add("chat-open");
  $("#chat-title").textContent = friend.name;
  $("#chat-subtitle").textContent = demo
    ? "Demo conversation"
    : type === "group"
      ? "Group chat"
      : "Conversation";
  displayAvatar($("#chat-avatar"), friend.image, friend.initials);
  $("#chat-avatar").style.background = friend.color;
  $("#chat-notice").textContent = demo
    ? "Demo mode · Messages stay in this browser and are not sent to anyone."
    : "";
  $("#message-input").disabled = false;
  $("#message-form button").disabled = false;
  renderFriends();
  renderMessages();
  if (!demo) loadChat(friend, 1);
}
async function loadChat(friend, page) {
  if (!session) return;
  const currentSession = session;
  const requestId = ++chatRequest;
  const isGroup = friend.type === "group";
  const notice = $("#chat-notice");
  notice.textContent = "Loading conversation?";
  try {
    const params = new URLSearchParams({
      page: String(page),
      limit: "20",
    });
    if (!isGroup) params.set("friendId", friend.id);
    const path = isGroup
      ? `/chat/group/${encodeURIComponent(friend.id)}`
      : "/chat/";
    const response = await fetch(`${currentSession.base}${path}?${params}`, {
      method: isGroup ? "POST" : "GET",
      headers: { Authorization: `Bearer ${currentSession.token}` },
    });
    const result = await response.json().catch(() => ({}));
    await currentSession.profileRequest;
    if (
      session !== currentSession ||
      requestId !== chatRequest ||
      activeChat() !== friend
    )
      return;
    if (
      !isGroup &&
      response.status === 404 &&
      (result.msg || result.message) === "Chat not found"
    ) {
      friend.messages = [];
      friend.chatId = null;
      friend.hasNextPage = false;
      notice.textContent = "No conversation found with this friend yet.";
      renderMessages();
      renderFriends();
      return;
    }
    if (!response.ok)
      throw new Error(
        result.message || result.msg || "Could not load the conversation.",
      );
    const payload = result.data;
    const history = isGroup ? payload : payload?.messages;
    if (!Array.isArray(history?.data))
      throw new Error("The server returned an unexpected chat response.");
    const currentUserId = String(
      currentSession.user?._id ?? currentSession.user?.id ?? "",
    );
    const loaded = history.data.map((message) => {
      const sender = message.createdBy;
      const senderId = String(
        sender && typeof sender === "object"
          ? (sender._id ?? sender.id ?? "")
          : (sender ?? ""),
      );
      const date = new Date(message.createdAt);
      return {
        id: String(message._id ?? message.id ?? ""),
        text:
          message.content || (message.attachments?.length ? "Attachment" : ""),
        mine: Boolean(currentUserId && senderId === currentUserId),
        timestamp: date.valueOf() || 0,
        time: Number.isNaN(date.valueOf())
          ? ""
          : new Intl.DateTimeFormat(undefined, {
              hour: "numeric",
              minute: "2-digit",
            }).format(date),
      };
    });
    const existing = friend.messages;
    const combined = [...existing, ...loaded];
    const ids = new Set();
    friend.messages = combined.filter(
      (message) => !message.id || (!ids.has(message.id) && ids.add(message.id)),
    );
    if (isGroup) {
      friend.messages.sort(
        (a, b) =>
          (a.timestamp ?? 0) - (b.timestamp ?? 0) ||
          String(a.id ?? "").localeCompare(String(b.id ?? "")),
      );
    }
    friend.chatId = isGroup
      ? friend.id
      : (payload.chat?._id ?? payload.chat?.id ?? null);
    friend.page = page;
    friend.hasNextPage = Boolean(
      history.meta?.hasNextPage ?? payload.meta?.hasNextPage,
    );
    notice.textContent = "";
    renderMessages();
    renderFriends();
  } catch (error) {
    if (
      session !== currentSession ||
      requestId !== chatRequest ||
      activeChat() !== friend
    )
      return;
    notice.textContent =
      error instanceof TypeError
        ? "Could not reach the backend to load this conversation."
        : error.message;
  }
}
function renderMessages() {
  const friend = activeChat();
  if (!friend) return;
  const container = $("#messages");
  container.replaceChildren();
  const day = document.createElement("div");
  day.className = "day-label";
  day.textContent = "YOUR CONVERSATION ✦";
  container.append(day);
  if (!demo && friend.hasNextPage) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "load-more";
    more.textContent = "Load more messages";
    more.addEventListener("click", () => {
      more.disabled = true;
      loadChat(friend, friend.page + 1).finally(() => {
        more.disabled = false;
      });
    });
    container.append(more);
  }
  friend.messages.forEach((message) => {
    const item = document.createElement("div");
    item.className = `message${message.mine ? " mine" : ""}`;
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = message.text;
    const time = document.createElement("time");
    time.textContent = message.time;
    item.append(bubble, time);
    container.append(item);
  });
  container.scrollTop = container.scrollHeight;
}
$("#demo-button").addEventListener("click", () => {
  demo = true;
  session = null;
  selectedId = null;
  friendsStatus = "loaded";
  friends = loadDemo();
  groups = [];
  showApp();
});
$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("[type=submit]");
  const error = $("#login-error");
  error.textContent = "";
  button.disabled = true;
  try {
    const email = $("#email").value.trim();
    const base = $("#api-url").value.trim().replace(/\/+$/, "");
    const response = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: $("#password").value }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(
        result.message ||
          result.msg ||
          "Could not sign in. Please check your details.",
      );
    if (result.data?.require2FA)
      throw new Error(
        "This account requires two-factor authentication, which is not supported by this screen yet.",
      );
    if (!result.data?.accessToken || !result.data?.refreshToken)
      throw new Error(
        "The server did not return both access and refresh tokens.",
      );
    session = {
      email,
      token: result.data.accessToken,
      refreshToken: result.data.refreshToken,
      base,
    };
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify(session));
    } catch {
      /* Login still works until this tab is refreshed. */
    }
    demo = false;
    friendsStatus = "loading";
    friends = [];
    groups = [];
    selectedId = null;
    $("#password").value = "";
    showApp();
    connectSocket();
  } catch (err) {
    error.textContent =
      err instanceof TypeError
        ? "Could not reach the backend. Check the URL and that the server is running."
        : err.message;
  } finally {
    button.disabled = false;
  }
});
$("#toggle-password").addEventListener("click", (event) => {
  const input = $("#password");
  const visible = input.type === "password";
  input.type = visible ? "text" : "password";
  event.currentTarget.textContent = visible ? "Hide" : "Show";
  event.currentTarget.setAttribute(
    "aria-label",
    visible ? "Hide password" : "Show password",
  );
});
$("#search").addEventListener("input", renderFriends);
$("#message-form").addEventListener("submit", sendmessage);
$("#back").addEventListener("click", () =>
  $("#app-view").classList.remove("chat-open"),
);
$("#logout").addEventListener("click", () => {
  chatRequest++;
  socket?.disconnect();
  socket = null;
  try {
    sessionStorage.removeItem(sessionKey);
  } catch {
    /* Storage may be unavailable. */
  }
  groups = [];
  session = null;
  $("#profile-error").textContent = "";
  displayAvatar($(".avatar.me"), null, "Y");
  demo = false;
  friends = [];
  selectedId = null;
  $("#search").value = "";
  $("#app-view").classList.add("hidden");
  $("#app-view").classList.remove("chat-open");
  $("#conversation").classList.add("hidden");
  $("#empty-chat").classList.remove("hidden");
  $("#login-view").classList.remove("hidden");
});

// Rotate tokens before restoring the profile and socket after a page refresh.
async function restoreSession() {
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem(sessionKey));
  } catch {
    return;
  }
  if (!saved) return;
  if (
    typeof saved.email !== "string" ||
    typeof saved.base !== "string" ||
    typeof saved.refreshToken !== "string"
  ) {
    $("#login-error").textContent =
      "Please sign in again to enable session refresh.";
    return;
  }
  try {
    const url = new URL(saved.base);
    if (url.protocol !== "http:" && url.protocol !== "https:")
      throw new Error("Invalid backend URL.");
    const loginButton = $("#login-form button[type=submit]");
    const demoButton = $("#demo-button");
    loginButton.disabled = true;
    demoButton.disabled = true;
    try {
      $("#login-error").textContent = "Restoring your session?";
      const response = await fetch(`${saved.base}/auth/refreshToken`, {
        headers: { Authorization: `Bearer ${saved.refreshToken}` },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          result.message ||
            result.msg ||
            "Could not refresh your session. Please sign in again.",
        );
      if (!result.data?.accessToken || !result.data?.refreshToken)
        throw new Error(
          "The server did not return both refreshed tokens. Please sign in again.",
        );
      session = {
        email: saved.email,
        base: saved.base,
        token: result.data.accessToken,
        refreshToken: result.data.refreshToken,
      };
      try {
        sessionStorage.setItem(sessionKey, JSON.stringify(session));
      } catch {
        /* Session works until this tab refreshes. */
      }
      $("#login-error").textContent = "";
      showApp();
      connectSocket();
    } finally {
      loginButton.disabled = false;
      demoButton.disabled = false;
    }
  } catch (error) {
    $("#login-error").textContent =
      error instanceof TypeError
        ? "Could not reach the backend to refresh your session. Reload to retry or sign in."
        : error.message ||
          "Could not refresh your session. Please sign in again.";
  }
}
restoreSession();
