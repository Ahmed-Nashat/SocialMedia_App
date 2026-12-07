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
  $("#friend-count").textContent = friends.length;
  const filtered = friends.filter((f) =>
    f.name.toLowerCase().includes($("#search").value.trim().toLowerCase()),
  );
  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "empty-list";
    empty.textContent = friends.length
      ? "No conversations match your search."
      : "Your friends list will appear here when a friends endpoint is available.";
    list.append(empty);
    return;
  }
  filtered.forEach((friend) => {
    const button = document.createElement("button");
    button.className = `friend${friend.id === selectedId ? " active" : ""}`;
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
    button.addEventListener("click", () => selectFriend(friend.id));
    list.append(button);
  });
}
function selectFriend(id) {
  selectedId = id;
  const friend = friends.find((f) => f.id === id);
  if (!friend) return;
  $("#empty-chat").classList.add("hidden");
  $("#conversation").classList.remove("hidden");
  $("#app-view").classList.add("chat-open");
  $("#chat-title").textContent = friend.name;
  $("#chat-subtitle").textContent = demo ? "Demo conversation" : "Conversation";
  $("#chat-avatar").textContent = friend.initials;
  $("#chat-avatar").style.background = friend.color;
  $("#chat-notice").textContent = demo
    ? "Demo mode · Messages stay in this browser and are not sent to anyone."
    : "Messaging will be available when the chat backend is connected.";
  $("#message-input").disabled = !demo;
  $("#message-form button").disabled = !demo;
  renderFriends();
  renderMessages();
}
function renderMessages() {
  const friend = friends.find((f) => f.id === selectedId);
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
    selectedId = null;
    $("#password").value = "";
    showApp();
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
$("#message-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("#message-input");
  const value = input.value.trim();
  const friend = friends.find((f) => f.id === selectedId);
  if (!demo || !friend || !value) return;
  friend.messages.push({
    text: value,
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
      "Demo mode · Browser storage is unavailable; messages will disappear when you leave.";
  }
  input.value = "";
  renderFriends();
  renderMessages();
  input.focus();
});
$("#back").addEventListener("click", () =>
  $("#app-view").classList.remove("chat-open"),
);
$("#logout").addEventListener("click", () => {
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
