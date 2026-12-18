// Run against a dedicated, disposable test database only. Creates test users/content.
import assert from "node:assert/strict";
const base = process.env.SMOKE_API_URL || "http://localhost:4000";
if (process.env.SMOKE_CONFIRM !== "disposable")
  throw new Error(
    "Set SMOKE_CONFIRM=disposable only when your backend uses a dedicated test database.",
  );
const call = async (path, method = "GET", body, token, status = 200) => {
  const r = await fetch(base + "/api" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const d = await r.json();
  assert.equal(r.status, status, path + " " + JSON.stringify(d));
  return d;
};
const suffix = Date.now().toString(36),
  password = "SmokeTest-123456!";
const register = async (n) =>
  call(
    "/register",
    "POST",
    {
      name: "Test " + n,
      username: "test_" + n + "_" + suffix,
      email: n + suffix + "@example.test",
      password,
    },
    null,
    201,
  );
const a = await register("a"),
  b = await register("b");
const A = a.token,
  B = b.token,
  aid = a.user._id,
  bid = b.user._id;
assert.equal((await call("/health")).database, true);
await call(
  "/me",
  "PATCH",
  { bio: "Testing DevConnect", skills: ["React", "Node.js"], years: 2 },
  A,
);
const post = await call(
  "/content",
  "POST",
  { kind: "post", body: "A test post", tags: ["react"] },
  A,
  201,
);
await call("/content/" + post._id + "/like", "POST", {}, B);
await call("/content/" + post._id + "/comment", "POST", { body: "Working" }, B);
await call("/content/" + post._id + "/save", "POST", {}, B);
await call("/content/" + post._id + "/repost", "POST", {}, B);
const stored = await call("/content?kind=post&saved=true", "GET", undefined, B);
assert(
  stored.some(
    (x) =>
      x._id === post._id && x.likes.length === 1 && x.comments.length === 1,
  ),
);
await call("/content/" + post._id, "PATCH", { body: "Unauthorized" }, B, 404);
await call("/users/" + bid + "/request", "POST", {}, A);
await call("/users/" + aid + "/accept", "POST", {}, B);
await call("/messages/" + bid, "POST", { body: "Hello!" }, A);
assert.equal(
  (await call("/messages/" + aid, "GET", undefined, B))[0].body,
  "Hello!",
);
assert((await call("/notices", "GET", undefined, B)).length > 0);
const project = await call(
  "/content",
  "POST",
  {
    kind: "project",
    title: "Test project",
    body: "Build",
    tags: ["test"],
    open: true,
  },
  A,
  201,
);
await call("/content/" + project._id + "/apply", "POST", {}, B);
await call("/content/" + project._id + "/approve", "POST", { user: bid }, A);
assert(
  (
    await call("/content/" + project._id, "GET", undefined, B)
  ).collaborators.some((x) => x._id === bid),
);
const question = await call(
  "/content",
  "POST",
  { kind: "discussion", title: "Test question", body: "How?", tags: ["test"] },
  A,
  201,
);
await call(
  "/content/" + question._id + "/comment",
  "POST",
  { body: "Answer" },
  B,
);
const c = (await call("/content/" + question._id, "GET", undefined, A))
  .comments[0];
await call(
  "/content/" + question._id + "/comments/" + c._id + "/vote",
  "POST",
  { vote: "up" },
  A,
);
assert.equal(
  (await call("/content/" + question._id, "GET", undefined, A)).comments[0]
    .upvotes.length,
  1,
);
await call(
  "/report",
  "POST",
  { targetType: "content", target: post._id, reason: "Test report" },
  B,
);
await call("/admin", "GET", undefined, B, 403);
await call("/users/" + aid + "/remove", "POST", {}, B);
await call("/me", "PATCH", { private: true }, A);
assert.equal((await call("/users/" + aid, "GET", undefined, B)).private, true);
assert(!(await call("/content?author=" + aid, "GET", undefined, B)).length);
await call("/users/" + aid + "/block", "POST", {}, B);
await call("/messages/" + aid, "GET", undefined, B, 403);
await call("/logout-all", "POST", {}, A);
await call("/me", "GET", undefined, A, 401);
await call("/logout", "POST", {}, B);
await call("/me", "GET", undefined, B, 401);
console.log(
  "PASS: registration, profile editing, feed, likes, comments, bookmarks, reposts, authorization, connections, messaging, project approval, votes, reporting, privacy, blocking, and session revocation",
);
