import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { User, Content, Message, Notice, Session, Action } from "../models.js";
test("legacy collection names stay unchanged", () => {
  assert.equal(User.collection.name, "users");
  assert.equal(Content.collection.name, "contents");
  assert.equal(Message.collection.name, "messages");
  assert.equal(Notice.collection.name, "notices");
});
test("older user documents hydrate with new defaults", () => {
  const u = User.hydrate({
    _id: new mongoose.Types.ObjectId(),
    name: "Sample Developer",
    username: "sample",
    email: "sample@example.test",
    version: 0,
  });
  assert.equal(u.status, "active");
  assert.equal(u.private, false);
  assert.equal(u.role, "user");
  assert.equal(u.blocked.length, 0);
  assert.equal(u.experience.length, 0);
});
test("sessions and action tokens have expiry indexes", () => {
  for (const model of [Session, Action])
    assert(
      model.schema
        .indexes()
        .some(
          ([keys, options]) =>
            keys.expiresAt === 1 && options.expireAfterSeconds === 0,
        ),
    );
});
