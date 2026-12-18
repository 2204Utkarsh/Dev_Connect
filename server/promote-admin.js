import "dotenv/config";
import mongoose from "mongoose";
import { User } from "./models.js";
const email = process.argv[2];
if (!email) throw Error("Usage: npm run admin -- user@example.com");
await mongoose.connect(process.env.MONGO_URI);
const r = await User.updateOne(
  { email: email.toLowerCase() },
  { $set: { role: "admin" } },
);
console.log(r.matchedCount ? "Admin role granted" : "Account not found");
await mongoose.disconnect();
