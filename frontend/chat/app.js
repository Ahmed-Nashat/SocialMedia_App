const $ = (selector) => document.querySelector(selector);
const storageKey = "gather-demo-conversations-v1";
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
let selectedType = "user";

// These data shapes are the frontend contract until the backend is implemented.
function normalizeChat(item, type) {
  const id = String(item.id ?? item._id ?? "");
  const name = item.name ?? [item.firstName, item.lastName].filter(Boolean).join(" ");
  if (!id || !name) return null;
  return { id, name, type, initials: item.initials ?? name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase(), color: item.color ?? "#e4edda", messages: Array.isArray(item.messages) ? item.messages : [] };
}
function showUserData(users = []) {
  friends = users.map(user => normalizeChat(user, "user")).filter(Boolean);
  renderFriends();
}
function showGroupData(data = []) {
  groups = data.map(group => normalizeChat(group, "group")).filter(Boolean);
  renderFriends();
}
function showData({ users = [], groups: groupData = [] } = {}) {
  showUserData(users);
  showGroupData(groupData);
}
function displayChatUser(id) { selectFriend(String(id), "user"); }
function showGroupChat(id) { selectFriend(String(id), "group"); }
function activeChat() {
  return (selectedType === "group" ? groups : friends).find(chat => chat.id === selectedId);
}
function connectSocket() {
  if (typeof window.io !== "function") {
    $("#profile-status").textContent = "Socket.IO client unavailable";
    return;
  }
  socket = window.io(session.base, { auth: { token: session.token } });
  socket.on("connect", () => { $("#profile-status").textContent = "Connected"; });
  socket.on("disconnect", () => { $("#profile-status").textContent = "Disconnected"; });
  socket.on("connect_error", () => { $("#profile-status").textContent = "Connection error"; });
  socket.on("successmessage", data => receiveMessage(data, true));
  socket.on("newmessage", data => receiveMessage(data, false));
}
function receiveMessage(data, mine) {
  // Expected payload: { chatId, chatType: "user" | "group", text, id?, createdAt? }.
  const type = data?.chatType === "group" ? "group" : "user";
  const chat = (type === "group" ? groups : friends).find(item => item.id === String(data?.chatId));
  if (!chat || typeof data?.text !== "string") return;
  if (data.id && chat.messages.some(message => message.id === data.id)) return;
  const date = data.createdAt ? new Date(data.createdAt) : new Date();
  chat.messages.push({ id: data.id, text: data.text, mine, time: Number.isNaN(date.valueOf()) ? "" : new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date) });
  renderFriends();
  if (selectedId === chat.id && selectedType === type) renderMessages();
}
function sendmessage(event) {
  event?.preventDefault();
  const input = $("#message-input");
  const text = input.value.trim();
  const chat = activeChat();
  if (!chat || !text) return;
  if (demo) {
    chat.messages.push({ text, mine: true, time: new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date()) });
    try { localStorage.setItem(storageKey, JSON.stringify(friends)); }
    catch { $("#chat-notice").textContent = "Demo mode ? Browser storage is unavailable; messages will disappear when you leave."; }
    renderFriends(); renderMessages();
  } else {
    if (!socket?.connected) { $("#chat-notice").textContent = "Socket disconnected. Message was not sent."; return; }
    socket.emit("sendmessage", { chatId: chat.id, chatType: selectedType, text });
  }
  input.value = "";
  input.focus();
}
// Expose data adapters for integration with future API responses.
Object.assign(window, { sendmessage, showData, displayChatUser, showGroupData, showGroupChat, showUserData });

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
  renderFriends();
}
function renderFriends() {
  const list = $("#friends");
  list.replaceChildren();
  $("#friend-count").textContent = friends.length + groups.length;
  const chats = [...friends.map(f => ({ ...f, type: "user" })), ...groups.map(g => ({ ...g, type: "group" }))];
  const filtered = chats.filter((f) =>
    f.name.toLowerCase().includes($("#search").value.trim().toLowerCase()),
  );
  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "empty-list";
    empty.textContent = chats.length
      ? "No conversations match your search."
      : "Your friends list will appear here when a friends endpoint is available.";
    list.append(empty);
    return;
  }
  filtered.forEach((friend) => {
    const button = document.createElement("button");
    button.className = `friend${friend.id === selectedId && friend.type === selectedType ? " active" : ""}`;
    button.type = "button";
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.textContent = friend.initials;
    avatar.style.background = friend.color;
    const details = document.createElement("span");
    details.className = "friend-text";
    const name = document.createElement("strong");
    name.textContent = friend.name;
    const preview = document.createElement("small");
    const last = friend.messages.at(-1);
    preview.textContent = last
      ? `${last.mine ? "You: " : ""}${last.text}`
      : "Start a conversation";
    details.append(name, preview);
    const time = document.createElement("span");
    time.className = "friend-time";
    time.textContent = last?.time || "";
    button.append(avatar, details, time);
    button.addEventListener("click", () => friend.type === "group" ? showGroupChat(friend.id) : displayChatUser(friend.id));
    list.append(button);
  });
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
  $("#chat-subtitle").textContent = demo ? "Demo conversation" : "Conversation";
  $("#chat-avatar").textContent = friend.initials;
  $("#chat-avatar").style.background = friend.color;
  $("#chat-notice").textContent = demo
    ? "Demo mode · Messages stay in this browser and are not sent to anyone."
    : "Messages require compatible socket events on the backend.";
  $("#message-input").disabled = false;
  $("#message-form button").disabled = false;
  renderFriends();
  renderMessages();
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
    if (!result.data?.accessToken)
      throw new Error("The server did not return an access token.");
    session = { email, token: result.data.accessToken, base };
    demo = false;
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
  socket?.disconnect();
  socket = null;
  groups = [];
  session = null;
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
