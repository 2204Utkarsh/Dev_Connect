import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createMailer, buildActionMessage } from "./email.js";
import swaggerUi from "swagger-ui-express";
import { openapi } from "./openapi.js";
import { createHash } from "node:crypto";
import { createAuthLimiters } from "./auth-limits.js";
import {
  User,
  Content,
  Message,
  Notice,
  Session,
  Action,
  Report,
  Visit,
  Community,
} from "./models.js";
import {
  str,
  same,
  has,
  regex,
  digest,
  random,
  validPassword,
  validEmail,
  httpUrl,
  tags,
  pageNumber,
} from "./utils.js";
const app = express(),
  server = createServer(app),
  origin = (process.env.CLIENT_URL || "http://localhost:5173").replace(
    /\/$/,
    "",
  );
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32 || secret.startsWith("replace-"))
  throw Error("Set a strong JWT_SECRET in server/.env");
const io = new Server(server, { cors: { origin }, maxHttpBufferSize: 100000 });
const online = new Map();
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
app.use(
  helmet(),
  cors({ origin }),
  express.json({ limit: "8mb" }),
  rateLimit({
    windowMs: 60000,
    limit: 240,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
const wrap = (fn) => (q, r, n) => Promise.resolve(fn(q, r, n)).catch(n);
const fail = (r, error, status = 400) => r.status(status).json({ error });
const ok = (r) => r.json({ ok: true });
const active = (u) => u && (!u.status || u.status === "active");
const userFields =
  "name username avatar bio skills location years followers following connections private role status";
const authLimit = rateLimit({
  windowMs: 60000,
  limit: 12,
  standardHeaders: true,
  legacyHeaders: false,
});
const {
  loginIpLimit,
  loginEmailLimit,
  forgotIpLimit,
  forgotEmailLimit,
  verifyUserLimit,
  registerIpLimit,
} = createAuthLimiters();
const getToken = (q) =>
  q.headers.authorization?.startsWith("Bearer ")
    ? q.headers.authorization.slice(7)
    : "";
async function authenticate(t) {
  const p = jwt.verify(t, secret, { algorithms: ["HS256"] });
  const [u, s] = await Promise.all([
    User.findById(p.sub),
    Session.findOne({
      user: p.sub,
      jti: p.jti,
      expiresAt: { $gt: new Date() },
    }),
  ]);
  if (!active(u) || !s || u.version !== p.v) throw Error("Invalid session");
  return { u, s };
}
const auth = async (q, r, n) => {
  try {
    const { u, s } = await authenticate(getToken(q));
    q.user = u;
    q.session = s;
    n();
  } catch {
    return fail(r, "Please sign in again", 401);
  }
};
async function issue(u, q) {
  const jti = random(),
    expiresAt = new Date(Date.now() + 7 * 864e5);
  await Session.create({
    user: u.id,
    jti,
    expiresAt,
    lastSeen: new Date(),
    agent: str(q.headers["user-agent"], 300),
  });
  return {
    token: jwt.sign({ sub: u.id, v: u.version, jti }, secret, {
      algorithm: "HS256",
      expiresIn: "7d",
    }),
    user: { _id: u.id, name: u.name, username: u.username, role: u.role },
  };
}
const publicAvatar = (x) => x?.avatar || "";
async function exclusions(u) {
  const blockedBy = await User.find({ blocked: u.id }).select("_id");
  return [...u.blocked, ...blockedBy.map((x) => x._id)];
}
async function canInteract(u, id) {
  if (same(u.id, id) || has(u.blocked, id)) return null;
  const other = await User.findById(id);
  return active(other) && !has(other.blocked, u.id) ? other : null;
}
async function allowedAuthors(u) {
  const excluded = await exclusions(u);
  return (
    await User.find({
      _id: { $nin: excluded },
      status: { $nin: ["suspended", "deactivated"] },
      $or: [
        { private: { $ne: true } },
        { _id: u.id },
        { _id: { $in: u.connections } },
      ],
    }).select("_id")
  ).map((x) => x._id);
}
async function visibleContent(u, id) {
  return Content.findOne({ _id: id, author: { $in: await allowedAuthors(u) } });
}
const mailer = createMailer();
const mailConfigured = Boolean(mailer);

async function actionMail(u, kind) {
  const raw = random();

  await Action.deleteMany({
    user: u.id,
    kind,
  });

  await Action.create({
    user: u.id,
    kind,
    digest: digest(raw),
    expiresAt: new Date(Date.now() + 3600000),
  });

  const url = new URL("/", origin);

  url.searchParams.set("action", kind);
  url.searchParams.set("token", raw);

  await mailer.sendMail({
    to: u.email,
    ...buildActionMessage(kind, url.toString()),
  });
}
async function notify(recipient, actor, body) {
  if (
    same(recipient, actor) ||
    !(await User.exists({
      _id: recipient,
      status: { $nin: ["deactivated", "suspended"] },
      blocked: { $ne: actor },
    }))
  )
    return;
  const n = await Notice.create({ recipient, actor, body });
  io.to(String(recipient)).emit("notice", n);
}
app.get("/api/health", (q, r) =>
  r.json({ ok: true, database: mongoose.connection.readyState === 1 }),
);
app.get("/api/auth-cookie-probe", (q, r) => {
  const received = (q.headers.cookie || "")
    .split(";")
    .some((part) => part.trim() === "dc-probe=1");

  const options = {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "strict",
    path: "/api/auth-cookie-probe",
  };

  r.set("Cache-Control", "private, no-store");
  r.set("CDN-Cache-Control", "no-store");
  r.set("Vercel-CDN-Cache-Control", "no-store");

  if (received) {
    r.clearCookie("dc-probe", options);
  } else {
    r.cookie("dc-probe", "1", {
      ...options,
      maxAge: 120000,
    });
  }

  r.json({
    ok: true,
    cookieReceived: received,
  });
});
app.get("/api/config", (q, r) =>
  r.json({
    email: mailConfigured,
    upload: !!(
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
    ),
    oauth: ["google", "github"].filter(
      (p) =>
        process.env[p.toUpperCase() + "_CLIENT_ID"] &&
        process.env[p.toUpperCase() + "_CLIENT_SECRET"] &&
        process.env.API_URL,
    ),
  }),
);
app.post(
  "/api/register",
  authLimit,
  registerIpLimit,
  wrap(async (q, r) => {
    const { name, username, email, password } = q.body;
    if (
      !str(name, 80) ||
      !/^\w{3,30}$/.test(username || "") ||
      !validEmail(email) ||
      !validPassword(password)
    )
      return fail(
        r,
        "Enter a valid name, username (3–30 characters), email and password (8–72 bytes)",
      );
    const u = await User.create({
      name: str(name, 80),
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password: await bcrypt.hash(password, 12),
    });
    if (mailConfigured)
      try {
        await actionMail(u, "verify");
      } catch (e) {
        console.error("Verification mail failed:", e.message);
      }
    r.status(201).json(await issue(u, q));
  }),
);
app.post(
  "/api/login",
  authLimit,
  loginIpLimit,
  loginEmailLimit,
  wrap(async (q, r) => {
    const u = await User.findOne({
      email: str(q.body.email, 254).toLowerCase(),
    }).select("+password");
    if (
      !active(u) ||
      !u.password ||
      typeof q.body.password !== "string" ||
      !(await bcrypt.compare(q.body.password, u.password))
    )
      return fail(r, "Invalid credentials or unavailable account", 401);
    r.json(await issue(u, q));
  }),
);
app.post(
  "/api/forgot",
  forgotIpLimit,
  forgotEmailLimit,
  authLimit,
  wrap(async (q, r) => {
    if (!mailer) return fail(r, "Email delivery is not configured", 503);
    const u = await User.findOne({
      email: str(q.body.email, 254).toLowerCase(),
    }).select("+email");
    if (active(u))
      try {
        await actionMail(u, "reset");
      } catch (e) {
        console.error("Reset mail failed:", e.message);
      }
    ok(r);
  }),
);
app.post(
  "/api/action",
  authLimit,
  wrap(async (q, r) => {
    const { kind, token, password } = q.body;
    if (
      !["verify", "reset"].includes(kind) ||
      typeof token !== "string" ||
      (kind === "reset" && !validPassword(password))
    )
      return fail(r, "Invalid or expired link, or invalid password");
    const a = await Action.findOneAndDelete({
      kind,
      digest: digest(token),
      expiresAt: { $gt: new Date() },
    });
    if (!a) return fail(r, "Invalid or expired link");
    if (kind === "verify")
      await User.updateOne({ _id: a.user }, { emailVerified: true });
    else {
      await User.updateOne(
        { _id: a.user },
        {
          $set: { password: await bcrypt.hash(password, 12) },
          $inc: { version: 1 },
        },
      );
      await Session.deleteMany({ user: a.user });
      io.in(String(a.user)).disconnectSockets();
    }
    ok(r);
  }),
);
app.use(
  "/docs",
  helmet({ contentSecurityPolicy: false }),
  swaggerUi.serve,
  swaggerUi.setup(openapi),
);
app.get("/api/openapi.json", (q, r) => r.json(openapi));
const providers = {
  google: {
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    scope: "openid email profile",
  },
  github: {
    authorize: "https://github.com/login/oauth/authorize",
    token: "https://github.com/login/oauth/access_token",
    scope: "read:user user:email",
  },
};
const providerSettings = (p) => {
  const config = providers[p];
  if (!config) return null;
  const client_id = process.env[p.toUpperCase() + "_CLIENT_ID"],
    client_secret = process.env[p.toUpperCase() + "_CLIENT_SECRET"];
  return client_id && client_secret && process.env.API_URL
    ? {
        ...config,
        client_id,
        client_secret,
        redirect_uri:
          process.env.API_URL.replace(/\/$/, "") +
          "/api/oauth/" +
          p +
          "/callback",
      }
    : null;
};
app.get(
  "/api/oauth/:provider/start",
  authLimit,
  wrap(async (q, r) => {
    const p = q.params.provider,
      config = providerSettings(p);
    if (!config) return fail(r, "OAuth not configured", 503);
    const state = random(),
      verifier = random() + random();
    await Action.create({
      kind: "oauth-state",
      digest: digest(state),
      data: { p, verifier },
      expiresAt: new Date(Date.now() + 600000),
    });
    r.cookie("dc_oauth", state, {
      httpOnly: true,
      secure: config.redirect_uri.startsWith("https:"),
      sameSite: "lax",
      maxAge: 600000,
      path: "/api/oauth",
    });
    const params = new URLSearchParams({
      client_id: config.client_id,
      redirect_uri: config.redirect_uri,
      scope: config.scope,
      state,
      response_type: "code",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    });
    r.redirect(config.authorize + "?" + params);
  }),
);
app.get(
  "/api/oauth/:provider/callback",
  authLimit,
  wrap(async (q, r) => {
    try {
      const p = q.params.provider,
        config = providerSettings(p),
        state = str(q.query.state, 200),
        cookie = q.headers.cookie
          ?.split(";")
          .map((v) => v.trim())
          .find((v) => v.startsWith("dc_oauth="))
          ?.slice(9);
      r.clearCookie("dc_oauth", { path: "/api/oauth" });
      if (!config || !state || state !== cookie || !q.query.code)
        throw Error("Invalid OAuth state");
      const a = await Action.findOneAndDelete({
        kind: "oauth-state",
        digest: digest(state),
        expiresAt: { $gt: new Date() },
      });
      if (!a || a.data.p !== p) throw Error("Expired OAuth state");
      const response = await fetch(config.token, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: new URLSearchParams({
          client_id: config.client_id,
          client_secret: config.client_secret,
          code: str(q.query.code, 2000),
          code_verifier: a.data.verifier,
          redirect_uri: config.redirect_uri,
          grant_type: "authorization_code",
        }),
        signal: AbortSignal.timeout(20000),
      });
      const t = await response.json();
      if (!response.ok || !t.access_token) throw Error("OAuth exchange failed");
      const headers = {
        Authorization: "Bearer " + t.access_token,
        Accept: "application/json",
        "User-Agent": "DevConnect",
      };
      const get = async (url) => {
        const r = await fetch(url, {
          headers,
          signal: AbortSignal.timeout(15000),
        });
        if (!r.ok) throw Error("OAuth profile unavailable");
        return r.json();
      };
      let profile, email, id, name, avatar;
      if (p === "google") {
        profile = await get("https://openidconnect.googleapis.com/v1/userinfo");
        if (!profile.email_verified) throw Error("Email not verified");
        email = profile.email;
        id = profile.sub;
        name = profile.name;
        avatar = profile.picture;
      } else {
        profile = await get("https://api.github.com/user");
        const emails = await get("https://api.github.com/user/emails");
        email = emails.find((e) => e.primary && e.verified)?.email;
        id = String(profile.id);
        name = profile.name || profile.login;
        avatar = profile.avatar_url;
      }
      if (!id || !validEmail(email)) throw Error("Verified email unavailable");
      let u = await User.findOne({ ["oauth." + p]: id });
      if (!u) {
        if (await User.exists({ email: email.toLowerCase() }))
          throw Error("Use your existing password account");
        const username =
          (str(name, 15)
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "") || "developer") +
          "_" +
          random().slice(0, 10);
        u = await User.create({
          name: str(name, 80) || "Developer",
          username,
          email: email.toLowerCase(),
          emailVerified: true,
          avatar: httpUrl(avatar),
          oauth: { [p]: id },
        });
      }
      if (!active(u)) throw Error("Account unavailable");
      const code = random();
      await Action.create({
        kind: "oauth-exchange",
        user: u.id,
        digest: digest(code),
        expiresAt: new Date(Date.now() + 120000),
      });
      r.redirect(origin + "/?oauth=" + code);
    } catch (e) {
      console.error("OAuth:", e.message);
      r.redirect(origin + "/?oauthError=Sign-in+could+not+be+completed");
    }
  }),
);
app.post(
  "/api/oauth/exchange",
  authLimit,
  wrap(async (q, r) => {
    const raw = str(q.body.code, 200);
    if (!raw) return fail(r, "Invalid code");
    const a = await Action.findOneAndDelete({
      kind: "oauth-exchange",
      digest: digest(raw),
      expiresAt: { $gt: new Date() },
    });
    const u = a && (await User.findById(a.user));
    if (!active(u)) return fail(r, "Sign-in expired", 401);
    r.json(await issue(u, q));
  }),
);
app.use("/api", auth);
app.get(
  "/api/me",
  wrap(async (q, r) => r.json(await User.findById(q.user.id).select("+email"))),
);
app.post(
  "/api/verify",
  authLimit,
  verifyUserLimit,
  wrap(async (q, r) => {
    if (!mailer) return fail(r, "Email delivery is not configured", 503);
    const u = await User.findById(q.user.id).select("+email");
    await actionMail(u, "verify");
    ok(r);
  }),
);
app.post(
  "/api/logout",
  wrap(async (q, r) => {
    await Session.deleteOne({ _id: q.session.id });
    io.in(q.session.jti).disconnectSockets();
    ok(r);
  }),
);
app.post(
  "/api/logout-all",
  wrap(async (q, r) => {
    await Session.deleteMany({ user: q.user.id });
    await User.updateOne({ _id: q.user.id }, { $inc: { version: 1 } });
    io.in(q.user.id).disconnectSockets();
    ok(r);
  }),
);
app.get(
  "/api/sessions",
  wrap(async (q, r) =>
    r.json(
      (
        await Session.find({ user: q.user.id })
          .sort({ createdAt: -1 })
          .select("-jti")
      ).map((s) => ({ ...s.toObject(), current: same(s.id, q.session.id) })),
    ),
  ),
);
app.delete(
  "/api/sessions/:id",
  wrap(async (q, r) => {
    const s = await Session.findOneAndDelete({
      _id: q.params.id,
      user: q.user.id,
    });
    if (s) io.in(s.jti).disconnectSockets();
    ok(r);
  }),
);
app.patch(
  "/api/me",
  wrap(async (q, r) => {
    const f = {};
    for (const k of ["name", "bio", "location"])
      if (k in q.body) f[k] = str(q.body[k], k === "bio" ? 1500 : 100);
    for (const k of ["github", "linkedin", "portfolio", "avatar", "cover"])
      if (k in q.body) f[k] = httpUrl(q.body[k]);
    if ("name" in f && !f.name) return fail(r, "Name required");
    if (Array.isArray(q.body.skills)) f.skills = tags(q.body.skills);
    for (const k of ["experience", "education"])
      if (Array.isArray(q.body[k]))
        f[k] = q.body[k]
          .slice(0, 15)
          .map((x) =>
            Object.fromEntries(
              (k === "experience"
                ? ["company", "title", "period", "description"]
                : ["school", "degree", "period"]
              ).map((key) => [key, str(x?.[key], 500)]),
            ),
          );
    if ("years" in q.body)
      f.years = Math.max(0, Math.min(60, Number(q.body.years) || 0));
    for (const k of ["private", "emailNotifications"])
      if (typeof q.body[k] === "boolean") f[k] = q.body[k];
    r.json(
      await User.findByIdAndUpdate(q.user.id, f, { new: true }).select(
        "+email",
      ),
    );
  }),
);
app.patch(
  "/api/email",
  authLimit,
  wrap(async (q, r) => {
    const u = await User.findById(q.user.id).select("+email +password");
    const email = str(q.body.email, 254).toLowerCase();
    if (
      !validEmail(email) ||
      !u.password ||
      typeof q.body.password !== "string" ||
      !(await bcrypt.compare(q.body.password, u.password))
    )
      return fail(r, "Valid email and current password required");
    if (email === u.email) return ok(r);
    u.email = email;
    u.emailVerified = false;
    await u.save();
    await Action.deleteMany({ user: u.id, kind: { $in: ["verify", "reset"] } });
    if (mailer)
      try {
        await actionMail(u, "verify");
      } catch (e) {
        console.error("Verification mail failed:", e.message);
      }
    ok(r);
  }),
);
app.post(
  "/api/password",
  authLimit,
  wrap(async (q, r) => {
    const u = await User.findById(q.user.id).select("+password");
    if (
      !u.password ||
      typeof q.body.old !== "string" ||
      !(await bcrypt.compare(q.body.old, u.password)) ||
      !validPassword(q.body.password)
    )
      return fail(r, "Current password incorrect or new password invalid");
    await User.updateOne(
      { _id: u.id },
      {
        $set: { password: await bcrypt.hash(q.body.password, 12) },
        $inc: { version: 1 },
      },
    );
    await Session.deleteMany({ user: u.id });
    io.in(u.id).disconnectSockets();
    r.json(
      await issue({ ...u.toObject(), id: u.id, version: u.version + 1 }, q),
    );
  }),
);
async function eraseUser(u) {
  await Promise.all([
    Content.deleteMany({ author: u.id }),
    Content.updateMany(
      {},
      {
        $pull: {
          likes: u.id,
          comments: { author: u.id },
          applications: u.id,
          collaborators: u.id,
          invites: u.id,
        },
      },
    ),
    User.updateMany(
      {},
      {
        $pull: {
          followers: u.id,
          following: u.id,
          connections: u.id,
          requests: u.id,
          blocked: u.id,
        },
      },
    ),
    Message.deleteMany({ $or: [{ sender: u.id }, { recipient: u.id }] }),
    Notice.deleteMany({ $or: [{ recipient: u.id }, { actor: u.id }] }),
    Session.deleteMany({ user: u.id }),
    Action.deleteMany({ user: u.id }),
    Visit.deleteMany({ $or: [{ profile: u.id }, { visitor: u.id }] }),
    Community.updateMany({}, { $pull: { members: u.id } }),
  ]);
  await u.deleteOne();
  io.in(u.id).disconnectSockets();
}
app.delete(
  "/api/me",
  authLimit,
  wrap(async (q, r) => {
    const u = await User.findById(q.user.id).select("+password");
    if (
      !u.password ||
      typeof q.body.password !== "string" ||
      !(await bcrypt.compare(q.body.password, u.password))
    )
      return fail(r, "Enter your current password");
    if (q.body.deactivate) {
      await User.updateOne({ _id: u.id }, { status: "deactivated" });
      await Session.deleteMany({ user: u.id });
      io.in(u.id).disconnectSockets();
      return ok(r);
    }
    await eraseUser(u);
    ok(r);
  }),
);
app.get(
  "/api/users",
  wrap(async (q, r) => {
    const re = regex(q.query.q);
    const filter = {
      _id: { $nin: [q.user._id, ...(await exclusions(q.user))] },
      status: { $nin: ["suspended", "deactivated"] },
      $or: [{ name: re }, { username: re }, { skills: re }],
    };
    if (q.query.skill) filter.skills = regex(q.query.skill);
    if (q.query.years)
      filter.years = { $gte: Math.max(0, Number(q.query.years) || 0) };
    if (q.query.connections === "true") filter._id.$in = q.user.connections;
    const users = await User.find(filter)
      .select(userFields)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    r.json(
      users.map((u) => ({
        ...u,
        mutual: u.connections.filter((x) => has(q.user.connections, x)).length,
        online: has(q.user.connections, u._id) && online.has(String(u._id)),
        ...(u.private && !has(q.user.connections, u._id)
          ? {
              bio: "",
              location: "",
              years: 0,
              connections: [],
              following: [],
              followers: [],
            }
          : {}),
      })),
    );
  }),
);
app.get(
  "/api/network",
  wrap(async (q, r) => {
    const outgoing = await User.find({ requests: q.user.id }).select(
      "name username avatar",
    );
    const u = await User.findById(q.user.id).populate(
      "requests connections following followers blocked",
      "name username avatar",
    );
    r.json({
      outgoing,
      incoming: u.requests,
      connections: u.connections,
      following: u.following,
      followers: u.followers,
      blocked: u.blocked,
    });
  }),
);
app.get(
  "/api/users/:id",
  wrap(async (q, r) => {
    const u = same(q.params.id, q.user.id)
      ? q.user
      : await canInteract(q.user, q.params.id);
    if (!u) return fail(r, "Profile not found", 404);
    if (u.private && !same(u.id, q.user.id) && !has(q.user.connections, u.id))
      return r.json({
        _id: u.id,
        name: u.name,
        username: u.username,
        avatar: u.avatar,
        private: true,
      });
    if (!same(u.id, q.user.id))
      await Visit.updateOne(
        {
          profile: u.id,
          visitor: q.user.id,
          day: new Date().toISOString().slice(0, 10),
        },
        {
          $setOnInsert: {
            profile: u.id,
            visitor: q.user.id,
            day: new Date().toISOString().slice(0, 10),
          },
        },
        { upsert: true },
      );
    const {
      name,
      username,
      bio,
      skills,
      location,
      github,
      linkedin,
      portfolio,
      avatar,
      cover,
      experience,
      education,
      years,
      followers,
      following,
      connections,
    } = u;
    const projects = await Content.find({
      author: u.id,
      kind: "project",
    }).limit(20);
    r.json({
      _id: u.id,
      name,
      username,
      bio,
      skills,
      location,
      github,
      linkedin,
      portfolio,
      avatar,
      cover,
      experience,
      education,
      years,
      followers,
      following,
      connections,
      projects,
    });
  }),
);
app.get(
  "/api/users/:id/relationships",
  wrap(async (q, r) => {
    const u = same(q.params.id, q.user.id)
      ? q.user
      : await canInteract(q.user, q.params.id);
    if (
      !u ||
      (u.private && !same(u.id, q.user.id) && !has(q.user.connections, u.id))
    )
      return fail(r, "Profile unavailable", 403);
    const type = q.query.type;
    if (!["followers", "following", "connections"].includes(type))
      return fail(r, "Invalid relationship");
    const exclude = await exclusions(q.user);
    r.json(
      await User.find({
        _id: { $in: u[type], $nin: exclude },
        status: { $nin: ["suspended", "deactivated"] },
      })
        .select("name username avatar")
        .limit(200),
    );
  }),
);
app.post(
  "/api/users/:id/:action",
  wrap(async (q, r) => {
    const me = q.user.id,
      id = q.params.id,
      op = q.params.action;
    if (same(id, me)) return fail(r, "Invalid user");
    if (op === "unblock") {
      await User.updateOne({ _id: me }, { $pull: { blocked: id } });
      return ok(r);
    }
    const u = await canInteract(q.user, id);
    if (!u) return fail(r, "User not available", 404);
    switch (op) {
      case "follow": {
        const on = !has(q.user.following, id),
          key = on ? "$addToSet" : "$pull";
        await User.updateOne({ _id: me }, { [key]: { following: id } });
        await User.updateOne({ _id: id }, { [key]: { followers: me } });
        if (on) await notify(id, me, "followed you");
        break;
      }
      case "request":
        if (has(q.user.connections, id) || has(q.user.requests, id))
          return fail(r, "Already connected or incoming request exists");
        if (!has(u.requests, me)) {
          await User.updateOne({ _id: id }, { $addToSet: { requests: me } });
          await notify(id, me, "sent a connection request");
        }
        break;
      case "cancel":
        await User.updateOne({ _id: id }, { $pull: { requests: me } });
        break;
      case "accept":
        if (!has(q.user.requests, id)) return fail(r, "No incoming request");
        await User.updateOne(
          { _id: me },
          { $pull: { requests: id }, $addToSet: { connections: id } },
        );
        await User.updateOne(
          { _id: id },
          { $pull: { requests: me }, $addToSet: { connections: me } },
        );
        await notify(id, me, "accepted your connection request");
        break;
      case "reject":
        await User.updateOne({ _id: me }, { $pull: { requests: id } });
        break;
      case "remove":
      case "block": {
        const fields = { connections: id, requests: id };
        if (op === "block")
          Object.assign(fields, { following: id, followers: id });
        await User.updateOne(
          { _id: me },
          {
            $pull: fields,
            ...(op === "block" ? { $addToSet: { blocked: id } } : {}),
          },
        );
        await User.updateOne(
          { _id: id },
          {
            $pull: Object.fromEntries(Object.keys(fields).map((k) => [k, me])),
          },
        );
        break;
      }
      default:
        return fail(r, "Unknown action");
    }
    ok(r);
  }),
);
const contentFields = (b) => ({
  title: str(b.title, 150),
  body: str(b.body, 10000),
  link: httpUrl(b.link),
  image: httpUrl(b.image),
  code: str(b.code, 10000),
  tags: tags(b.tags),
  ...(typeof b.open === "boolean" ? { open: b.open } : {}),
  ...(b.community ? { community: b.community } : {}),
});
const populated = (q) =>
  q
    .populate(
      "author comments.author collaborators applications invites",
      "name username avatar",
    )
    .populate({
      path: "repost",
      select: "title body author kind code image",
      populate: { path: "author", select: "name username avatar" },
    });
async function sanitizeContent(u, items) {
  const authors = new Set((await allowedAuthors(u)).map(String));
  return items.map((x) => {
    const c = x.toObject();
    if (c.repost && !authors.has(String(c.repost.author?._id))) c.repost = null;
    c.comments = c.comments.filter((c) => authors.has(String(c.author?._id)));
    if (!same(c.author?._id, u.id))
      c.applications = c.applications.filter((x) => same(x._id, u.id));
    return c;
  });
}
app.get(
  "/api/content",
  wrap(async (q, r) => {
    const f = { author: { $in: await allowedAuthors(q.user) } };
    if (q.query.kind) f.kind = q.query.kind;
    if (q.query.q) {
      const re = regex(q.query.q);
      f.$or = [{ title: re }, { body: re }, { tags: re }, { code: re }];
    }
    if (q.query.tag) f.tags = regex(q.query.tag);
    if (q.query.saved === "true") f._id = { $in: q.user.saved };
    if (q.query.author) {
      if (!has(f.author.$in, q.query.author)) return r.json([]);
      f.author = q.query.author;
    }
    if (q.query.community) f.community = q.query.community;
    if (q.query.open === "true") f.open = true;
    if (q.query.feed === "following")
      f.author.$in = f.author.$in.filter(
        (x) =>
          same(x, q.user.id) ||
          has(q.user.following, x) ||
          has(q.user.connections, x),
      );
    const p = pageNumber(q.query.page);
    let list;
    if (q.query.sort === "trending") {
      const ids = await Content.aggregate([
        { $match: await castFilter(f) },
        {
          $addFields: {
            score: {
              $add: [
                { $size: { $ifNull: ["$likes", []] } },
                { $multiply: [2, { $size: { $ifNull: ["$comments", []] } }] },
              ],
            },
          },
        },
        { $sort: { score: -1, createdAt: -1 } },
        { $skip: p * 20 },
        { $limit: 20 },
        { $project: { _id: 1 } },
      ]);
      const found = await populated(
        Content.find({ _id: { $in: ids.map((x) => x._id) } }),
      );
      list = ids
        .map((x) => found.find((c) => same(x._id, c.id)))
        .filter(Boolean);
    } else
      list = await populated(
        Content.find(f)
          .sort({ createdAt: -1 })
          .skip(p * 20)
          .limit(20),
      );
    r.json(await sanitizeContent(q.user, list));
  }),
);
async function castFilter(f) {
  const tmp = Content.find(f);
  return tmp.cast(Content);
}
app.get(
  "/api/content/:id",
  wrap(async (q, r) => {
    const c = await visibleContent(q.user, q.params.id);
    if (!c) return fail(r, "Content not found", 404);
    if (
      c.kind === "project" &&
      !same(c.author, q.user.id) &&
      q.query.view !== "false"
    )
      await Content.updateOne({ _id: c.id }, { $inc: { views: 1 } });
    const item = await populated(Content.findById(c.id));
    r.json((await sanitizeContent(q.user, [item]))[0]);
  }),
);
app.post(
  "/api/content",
  wrap(async (q, r) => {
    if (!str(q.body.body, 10000)) return fail(r, "Content required");
    if (
      !["post", "project", "discussion", "resource"].includes(
        q.body.kind || "post",
      )
    )
      return fail(r, "Invalid kind");
    if (
      q.body.community &&
      !(await Community.exists({ _id: q.body.community, members: q.user.id }))
    )
      return fail(r, "Join the community first", 403);
    const c = await Content.create({
      ...contentFields(q.body),
      kind: q.body.kind || "post",
      author: q.user.id,
    });
    r.status(201).json(c);
  }),
);
app.patch(
  "/api/content/:id",
  wrap(async (q, r) => {
    if (
      q.body.community &&
      !(await Community.exists({ _id: q.body.community, members: q.user.id }))
    )
      return fail(r, "Join the community first", 403);
    const c = await Content.findOneAndUpdate(
      { _id: q.params.id, author: q.user.id },
      contentFields(q.body),
      { new: true, runValidators: true },
    );
    c ? r.json(c) : fail(r, "Content not found", 404);
  }),
);
app.delete(
  "/api/content/:id",
  wrap(async (q, r) => {
    const c = await Content.findOneAndDelete({
      _id: q.params.id,
      ...(q.user.role === "admin" ? {} : { author: q.user.id }),
    });
    if (!c) return fail(r, "Content not found", 404);
    await User.updateMany({}, { $pull: { saved: c.id } });
    ok(r);
  }),
);
app.post(
  "/api/content/:id/:action",
  wrap(async (q, r) => {
    const c = await visibleContent(q.user, q.params.id);
    if (!c) return fail(r, "Content not found", 404);
    const me = q.user.id;
    switch (q.params.action) {
      case "like": {
        const on = !has(c.likes, me);
        await Content.updateOne(
          { _id: c.id },
          { [on ? "$addToSet" : "$pull"]: { likes: me } },
        );
        if (on) await notify(c.author, me, "liked your " + c.kind);
        break;
      }
      case "save":
        await User.updateOne(
          { _id: me },
          {
            [has(q.user.saved, c.id) ? "$pull" : "$addToSet"]: { saved: c.id },
          },
        );
        break;
      case "repost":
        if (c.kind !== "post" || c.repost)
          return fail(r, "Only original posts can be reposted");
        await Content.create({
          author: me,
          kind: "post",
          body: str(q.body.body, 1000) || "Shared a post",
          repost: c.id,
          tags: c.tags,
        });
        await notify(c.author, me, "reposted your post");
        break;
      case "comment": {
        if (!str(q.body.body, 2000)) return fail(r, "Comment required");
        if (q.body.parent && !c.comments.id(q.body.parent))
          return fail(r, "Parent comment not found");
        await Content.updateOne(
          { _id: c.id },
          {
            $push: {
              comments: {
                author: me,
                body: str(q.body.body, 2000),
                parent: q.body.parent || undefined,
              },
            },
          },
        );
        await notify(c.author, me, "commented on your " + c.kind);
        break;
      }
      case "apply":
        if (
          c.kind !== "project" ||
          same(c.author, me) ||
          !c.open ||
          has(c.collaborators, me)
        )
          return fail(r, "Project is unavailable for applications");
        if (!has(c.applications, me)) {
          await Content.updateOne(
            { _id: c.id },
            { $addToSet: { applications: me } },
          );
          await notify(c.author, me, "requested collaboration on " + c.title);
        }
        break;
      case "withdraw":
        await Content.updateOne({ _id: c.id }, { $pull: { applications: me } });
        break;
      case "approve":
      case "decline":
        if (!same(c.author, me) || !has(c.applications, q.body.user))
          return fail(r, "Application not found", 403);
        await Content.updateOne(
          { _id: c.id },
          {
            $pull: { applications: q.body.user },
            ...(q.params.action === "approve"
              ? { $addToSet: { collaborators: q.body.user } }
              : {}),
          },
        );
        await notify(
          q.body.user,
          me,
          q.params.action === "approve"
            ? "approved your collaboration request"
            : "declined your collaboration request",
        );
        break;
      case "invite":
        if (
          !same(c.author, me) ||
          !has(q.user.connections, q.body.user) ||
          !(await canInteract(q.user, q.body.user))
        )
          return fail(r, "Invite a connected developer", 403);
        await Content.updateOne(
          { _id: c.id },
          { $addToSet: { invites: q.body.user } },
        );
        await notify(
          q.body.user,
          me,
          "invited you to collaborate on " + c.title,
        );
        break;
      case "accept-invite":
      case "decline-invite":
        if (!has(c.invites, me)) return fail(r, "Invitation not found", 403);
        await Content.updateOne(
          { _id: c.id },
          {
            $pull: { invites: me },
            ...(q.params.action === "accept-invite"
              ? { $addToSet: { collaborators: me } }
              : {}),
          },
        );
        await notify(
          c.author,
          me,
          q.params.action === "accept-invite"
            ? "accepted your project invitation"
            : "declined your project invitation",
        );
        break;
      case "remove-member":
        if (!same(c.author, me)) return fail(r, "Owner only", 403);
        await Content.updateOne(
          { _id: c.id },
          { $pull: { collaborators: q.body.user } },
        );
        break;
      default:
        return fail(r, "Unknown action");
    }
    ok(r);
  }),
);
app.patch(
  "/api/content/:id/comments/:comment",
  wrap(async (q, r) => {
    const c = await visibleContent(q.user, q.params.id);
    const comment = c?.comments.id(q.params.comment);
    if (!comment || !same(comment.author, q.user.id))
      return fail(r, "Comment not found", 404);
    const body = str(q.body.body, 2000);
    if (!body) return fail(r, "Comment required");
    comment.body = body;
    await c.save();
    ok(r);
  }),
);
app.delete(
  "/api/content/:id/comments/:comment",
  wrap(async (q, r) => {
    const c = await visibleContent(q.user, q.params.id),
      comment = c?.comments.id(q.params.comment);
    if (
      !comment ||
      (!same(comment.author, q.user.id) &&
        !same(c.author, q.user.id) &&
        q.user.role !== "admin")
    )
      return fail(r, "Comment not found", 404);
    comment.deleteOne();
    await c.save();
    ok(r);
  }),
);
app.post(
  "/api/content/:id/comments/:comment/vote",
  wrap(async (q, r) => {
    const c = await visibleContent(q.user, q.params.id),
      comment = c?.comments.id(q.params.comment);
    if (!comment || c.kind !== "discussion")
      return fail(r, "Answer not found", 404);
    const k =
      q.body.vote === "up"
        ? "upvotes"
        : q.body.vote === "down"
          ? "downvotes"
          : null;
    if (!k) return fail(r, "Invalid vote");
    const on = !has(comment[k], q.user.id);
    comment.upvotes.pull(q.user.id);
    comment.downvotes.pull(q.user.id);
    if (on) comment[k].addToSet(q.user.id);
    await c.save();
    ok(r);
  }),
);
app.get(
  "/api/trending",
  wrap(async (q, r) => {
    const ids = await allowedAuthors(q.user);
    r.json(
      await Content.aggregate([
        {
          $match: {
            author: { $in: ids },
            createdAt: { $gte: new Date(Date.now() - 30 * 864e5) },
          },
        },
        { $unwind: "$tags" },
        { $group: { _id: "$tags", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 12 },
      ]),
    );
  }),
);
app.get(
  "/api/communities",
  wrap(async (q, r) =>
    r.json(
      await Community.find()
        .sort({ createdAt: -1 })
        .limit(100)
        .populate("owner", "name username"),
    ),
  ),
);
app.post(
  "/api/communities",
  wrap(async (q, r) => {
    const name = str(q.body.name, 80),
      slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    if (!slug) return fail(r, "Community name required");
    r.status(201).json(
      await Community.create({
        name,
        slug,
        description: str(q.body.description, 500),
        tags: tags(q.body.tags),
        owner: q.user.id,
        members: [q.user.id],
      }),
    );
  }),
);
app.post(
  "/api/communities/:id/join",
  wrap(async (q, r) => {
    const c = await Community.findById(q.params.id);
    if (!c) return fail(r, "Community not found", 404);
    await Community.updateOne(
      { _id: c.id },
      {
        [has(c.members, q.user.id) ? "$pull" : "$addToSet"]: {
          members: q.user.id,
        },
      },
    );
    ok(r);
  }),
);
app.get(
  "/api/notices",
  wrap(async (q, r) =>
    r.json(
      await Notice.find({
        recipient: q.user.id,
        actor: { $nin: await exclusions(q.user) },
      })
        .sort({ createdAt: -1 })
        .limit(100)
        .populate("actor", "name username avatar"),
    ),
  ),
);
app.post(
  "/api/notices/read",
  wrap(async (q, r) => {
    await Notice.updateMany({ recipient: q.user.id }, { read: true });
    ok(r);
  }),
);
app.patch(
  "/api/notices/:id",
  wrap(async (q, r) => {
    await Notice.updateOne(
      { _id: q.params.id, recipient: q.user.id },
      { read: q.body.read === true },
    );
    ok(r);
  }),
);
app.delete(
  "/api/notices",
  wrap(async (q, r) => {
    await Notice.deleteMany({ recipient: q.user.id });
    ok(r);
  }),
);
app.get(
  "/api/messages/:id",
  wrap(async (q, r) => {
    const a = q.user.id,
      b = q.params.id;
    if (!(await canInteract(q.user, b)))
      return fail(r, "Conversation unavailable", 403);
    await Message.updateMany({ sender: b, recipient: a }, { read: true });
    io.to(b).emit("read", { by: a });
    r.json(
      (
        await Message.find({
          hiddenBy: { $ne: a },
          $or: [
            { sender: a, recipient: b },
            { sender: b, recipient: a },
          ],
        })
          .sort({ createdAt: -1 })
          .skip(pageNumber(q.query.page) * 100)
          .limit(100)
      ).reverse(),
    );
  }),
);
app.post(
  "/api/messages/:id",
  wrap(async (q, r) => {
    if (
      !has(q.user.connections, q.params.id) ||
      !(await canInteract(q.user, q.params.id))
    )
      return fail(r, "Connect first", 403);
    const body = str(q.body.body, 3000),
      attachment = httpUrl(q.body.attachment);
    if (!body && !attachment) return fail(r, "Message required");
    const m = await Message.create({
      sender: q.user.id,
      recipient: q.params.id,
      body,
      attachment,
    });
    io.to(q.params.id).emit("message", m);
    io.to(q.user.id).emit("message", m);
    await notify(q.params.id, q.user.id, "sent you a message");
    r.json(m);
  }),
);
app.delete(
  "/api/messages/:id",
  wrap(async (q, r) => {
    const a = q.user.id,
      b = q.params.id;
    await Message.updateMany(
      {
        $or: [
          { sender: a, recipient: b },
          { sender: b, recipient: a },
        ],
      },
      { $addToSet: { hiddenBy: a } },
    );
    ok(r);
  }),
);
app.get(
  "/api/stats",
  wrap(async (q, r) => {
    const items = await Content.find({ author: q.user.id });
    const profileVisits = await Visit.countDocuments({ profile: q.user.id });
    r.json({
      posts: items.filter((x) => x.kind === "post").length,
      projects: items.filter((x) => x.kind === "project").length,
      likes: items.reduce((s, x) => s + x.likes.length, 0),
      comments: items.reduce((s, x) => s + x.comments.length, 0),
      projectViews: items
        .filter((x) => x.kind === "project")
        .reduce((s, x) => s + x.views, 0),
      profileVisits,
      followers: q.user.followers.length,
      connections: q.user.connections.length,
    });
  }),
);
app.post(
  "/api/report",
  authLimit,
  wrap(async (q, r) => {
    const { targetType, target, contentId } = q.body;
    const reason = str(q.body.reason, 1000);
    if (
      !["user", "content", "comment"].includes(targetType) ||
      !mongoose.isValidObjectId(target) ||
      !reason
    )
      return fail(r, "Valid report target and reason required");
    if (targetType === "user" && !(await canInteract(q.user, target)))
      return fail(r, "User unavailable");
    if (targetType === "content" && !(await visibleContent(q.user, target)))
      return fail(r, "Content unavailable");
    if (targetType === "comment") {
      const c = await visibleContent(q.user, contentId);
      if (!c?.comments.id(target)) return fail(r, "Comment unavailable");
    }
    await Report.create({
      reporter: q.user.id,
      targetType,
      target,
      contentId,
      reason,
    });
    ok(r);
  }),
);
app.post(
  "/api/upload",
  rateLimit({ windowMs: 60000, limit: 10 }),
  wrap(async (q, r) => {
    const cloud = process.env.CLOUDINARY_CLOUD_NAME,
      key = process.env.CLOUDINARY_API_KEY,
      secret = process.env.CLOUDINARY_API_SECRET;
    if (!cloud || !key || !secret)
      return fail(r, "Cloudinary is not configured", 503);
    const file = q.body.file;
    if (
      typeof file !== "string" ||
      !/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(file) ||
      file.length > 7e6
    )
      return fail(r, "Select a JPEG, PNG, WebP or GIF under 5 MB");
    const timestamp = Math.floor(Date.now() / 1000),
      folder = "devconnect";
    const signature = createHash("sha1")
      .update("folder=" + folder + "&timestamp=" + timestamp + secret)
      .digest("hex");
    const form = new FormData();
    for (const [k, v] of Object.entries({
      file,
      timestamp,
      folder,
      signature,
      api_key: key,
    }))
      form.append(k, String(v));
    const result = await fetch(
      "https://api.cloudinary.com/v1_1/" +
        encodeURIComponent(cloud) +
        "/image/upload",
      { method: "POST", body: form, signal: AbortSignal.timeout(30000) },
    );
    if (!result.ok) return fail(r, "Image upload failed", 502);
    const data = await result.json();
    r.json({ url: data.secure_url });
  }),
);
const admin = (q, r, n) =>
  q.user.role === "admin" ? n() : fail(r, "Admin access required", 403);
app.use("/api/admin", admin);
app.get(
  "/api/admin",
  wrap(async (q, r) => {
    const [users, content, reports, messages, projects] = await Promise.all([
      User.countDocuments(),
      Content.countDocuments(),
      Report.countDocuments({ status: "open" }),
      Message.countDocuments(),
      Content.countDocuments({ kind: "project" }),
    ]);
    r.json({ users, content, reports, messages, projects });
  }),
);
app.get(
  "/api/admin/users",
  wrap(async (q, r) =>
    r.json(
      await User.find({
        $or: [{ name: regex(q.query.q) }, { username: regex(q.query.q) }],
      })
        .select("name username avatar role status emailVerified")
        .limit(100),
    ),
  ),
);
app.patch(
  "/api/admin/users/:id",
  wrap(async (q, r) => {
    if (same(q.params.id, q.user.id))
      return fail(r, "Cannot modify your own admin account");
    const fields = {};
    if (["active", "suspended", "deactivated"].includes(q.body.status))
      fields.status = q.body.status;
    if (["user", "admin"].includes(q.body.role)) fields.role = q.body.role;
    await User.updateOne({ _id: q.params.id }, fields);
    if (fields.status && fields.status !== "active") {
      await Session.deleteMany({ user: q.params.id });
      io.in(q.params.id).disconnectSockets();
    }
    ok(r);
  }),
);
app.delete(
  "/api/admin/users/:id",
  wrap(async (q, r) => {
    if (same(q.params.id, q.user.id))
      return fail(r, "Cannot delete your own admin account");
    const u = await User.findById(q.params.id);
    if (!u) return fail(r, "User not found", 404);
    await eraseUser(u);
    ok(r);
  }),
);
app.get(
  "/api/admin/content",
  wrap(async (q, r) =>
    r.json(
      await Content.find()
        .sort({ createdAt: -1 })
        .limit(100)
        .populate("author", "name username"),
    ),
  ),
);
app.delete(
  "/api/admin/content/:id",
  wrap(async (q, r) => {
    await Content.deleteOne({ _id: q.params.id });
    await User.updateMany({}, { $pull: { saved: q.params.id } });
    ok(r);
  }),
);
app.get(
  "/api/admin/reports",
  wrap(async (q, r) =>
    r.json(
      await Report.find()
        .sort({ createdAt: -1 })
        .limit(100)
        .populate("reporter", "name username"),
    ),
  ),
);
app.patch(
  "/api/admin/reports/:id",
  wrap(async (q, r) => {
    const report = await Report.findById(q.params.id);
    if (!report) return fail(r, "Report not found", 404);
    if (q.body.remove) {
      if (report.targetType === "content")
        await Content.deleteOne({ _id: report.target });
      else if (report.targetType === "comment")
        await Content.updateOne(
          { _id: report.contentId },
          { $pull: { comments: { _id: report.target } } },
        );
      else if (!same(report.target, q.user.id)) {
        await User.updateOne({ _id: report.target }, { status: "suspended" });
        await Session.deleteMany({ user: report.target });
        io.in(report.target).disconnectSockets();
      }
      report.status = "resolved";
    } else report.status = "dismissed";
    await report.save();
    ok(r);
  }),
);
app.use((q, r) => fail(r, "Not found", 404));
app.use((e, q, r, n) => {
  console.error(e.name, e.message);
  r.status(
    e.code === 11000
      ? 409
      : ["CastError", "ValidationError", "SyntaxError"].includes(e.name)
        ? 400
        : e.status === 413
          ? 413
          : 500,
  ).json({
    error:
      e.code === 11000
        ? "An entry with this name or email already exists"
        : e.status === 413
          ? "File or request too large"
          : ["CastError", "ValidationError", "SyntaxError"].includes(e.name)
            ? "Invalid input"
            : "Server error",
  });
});
io.use(async (s, next) => {
  try {
    const { u, s: session } = await authenticate(s.handshake.auth.token);
    s.user = u;
    s.session = session;
    next();
  } catch {
    next(Error("Unauthorized"));
  }
});
io.on("connection", (s) => {
  const id = s.user.id;
  s.join(id);
  s.join(s.session.jti);
  online.set(id, (online.get(id) || 0) + 1);
  for (const friend of s.user.connections)
    io.to(String(friend)).emit("presence", { id, online: true });
  const expiry = setTimeout(
    () => s.disconnect(),
    Math.max(0, s.session.expiresAt - Date.now()),
  );
  s.on("typing", async (data) => {
    try {
      const u = await User.findById(id);
      if (
        active(u) &&
        has(u.connections, data?.to) &&
        (await canInteract(u, data.to))
      )
        io.to(String(data.to)).emit("typing", {
          from: id,
          typing: data.typing === true,
        });
    } catch {}
  });
  s.on("disconnect", () => {
    clearTimeout(expiry);
    const count = (online.get(id) || 1) - 1;
    if (count <= 0) {
      online.delete(id);
      for (const friend of s.user.connections)
        io.to(String(friend)).emit("presence", { id, online: false });
    } else online.set(id, count);
  });
});
await mongoose.connect(process.env.MONGO_URI, {
  serverSelectionTimeoutMS: 15000,
});
server.listen(process.env.PORT || 4000, () =>
  console.log("DevConnect API ready"),
);
