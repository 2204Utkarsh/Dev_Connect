import mongoose from "mongoose";
const { Schema, model } = mongoose;
const ref = { type: Schema.Types.ObjectId, ref: "User" };
const opts = { timestamps: true };
const userSchema = new Schema(
  {
    name: { type: String, required: true },
    username: { type: String, unique: true, required: true },
    email: { type: String, unique: true, required: true, select: false },
    password: { type: String, select: false },
    bio: { type: String, default: "" },
    skills: [String],
    location: String,
    github: String,
    linkedin: String,
    portfolio: String,
    avatar: String,
    cover: String,
    experience: [
      { company: String, title: String, period: String, description: String },
    ],
    education: [{ school: String, degree: String, period: String }],
    years: { type: Number, default: 0 },
    followers: [ref],
    following: [ref],
    connections: [ref],
    requests: [ref],
    saved: [Schema.Types.ObjectId],
    blocked: [ref],
    role: { type: String, enum: ["user", "admin"], default: "user" },
    version: { type: Number, default: 0 },
    private: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["active", "suspended", "deactivated"],
      default: "active",
    },
    emailVerified: { type: Boolean, default: false },
    emailNotifications: { type: Boolean, default: true },
    oauth: { google: String, github: String },
  },
  opts,
);
const commentSchema = new Schema(
  {
    author: ref,
    body: String,
    parent: Schema.Types.ObjectId,
    upvotes: [ref],
    downvotes: [ref],
  },
  { timestamps: true },
);
const contentSchema = new Schema(
  {
    author: ref,
    kind: {
      type: String,
      enum: ["post", "project", "discussion", "resource"],
      required: true,
    },
    title: String,
    body: String,
    tags: [String],
    link: String,
    image: String,
    code: String,
    likes: [ref],
    comments: [commentSchema],
    collaborators: [ref],
    applications: [ref],
    invites: [ref],
    open: { type: Boolean, default: true },
    repost: { type: Schema.Types.ObjectId, ref: "Content" },
    views: { type: Number, default: 0 },
    community: { type: Schema.Types.ObjectId, ref: "Community" },
  },
  opts,
);
contentSchema.index({ kind: 1, createdAt: -1 });
contentSchema.index({ author: 1, createdAt: -1 });
contentSchema.index({ tags: 1 });
const messageSchema = new Schema(
  {
    sender: ref,
    recipient: ref,
    body: String,
    attachment: String,
    read: { type: Boolean, default: false },
    hiddenBy: [ref],
  },
  opts,
);
messageSchema.index({ sender: 1, recipient: 1, createdAt: -1 });
const noticeSchema = new Schema(
  {
    recipient: ref,
    actor: ref,
    body: String,
    read: { type: Boolean, default: false },
  },
  opts,
);
noticeSchema.index({ recipient: 1, createdAt: -1 });
const sessionSchema = new Schema(
  {
    user: ref,
    jti: { type: String, unique: true },
    agent: String,
    expiresAt: { type: Date, index: { expireAfterSeconds: 0 } },
    lastSeen: Date,
  },
  opts,
);
sessionSchema.index({ user: 1 });
const actionSchema = new Schema(
  {
    user: ref,
    digest: { type: String, unique: true },
    kind: String,
    data: Schema.Types.Mixed,
    expiresAt: { type: Date, index: { expireAfterSeconds: 0 } },
  },
  opts,
);
const reportSchema = new Schema(
  {
    reporter: ref,
    targetType: { type: String, enum: ["user", "content", "comment"] },
    target: String,
    contentId: String,
    reason: String,
    status: {
      type: String,
      enum: ["open", "dismissed", "resolved"],
      default: "open",
    },
  },
  opts,
);
const visitSchema = new Schema(
  { profile: ref, visitor: ref, day: String },
  opts,
);
visitSchema.index({ profile: 1, visitor: 1, day: 1 }, { unique: true });
const communitySchema = new Schema(
  {
    name: String,
    slug: { type: String, unique: true },
    description: String,
    owner: ref,
    members: [ref],
    tags: [String],
  },
  opts,
);
export const User = model("User", userSchema),
  Content = model("Content", contentSchema),
  Message = model("Message", messageSchema),
  Notice = model("Notice", noticeSchema),
  Session = model("Session", sessionSchema),
  Action = model("Action", actionSchema),
  Report = model("Report", reportSchema),
  Visit = model("Visit", visitSchema),
  Community = model("Community", communitySchema);
