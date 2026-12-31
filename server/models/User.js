import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
    },

    password: {
      type: String,
      required: true,
    },

    avatar: {
      type: String,
      default: "",
    },

    bio: {
      type: String,
      default: "",
    },

    role: {
      type: String,
      default: "Developer",
    },

    provider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },

    // Bumped to sign out every existing session.
    tokenVersion: {
      type: Number,
      default: 0,
    },

    // Absent on accounts created before verification existed.
    emailVerified: Boolean,

    verifyToken: String,

    verifyExpires: Date,

    resetPasswordToken: String,

    resetPasswordExpires: Date,
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);

export default User;
