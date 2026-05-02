import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import axios from "axios";
import User from "../models/User.js";
import asyncHandler from "express-async-handler";

// Utils
const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "30d" });

const getGoogleProfileFromToken = async (idToken) => {
  const response = await axios.get("https://oauth2.googleapis.com/tokeninfo", {
    params: { id_token: idToken },
    timeout: 10000,
    proxy: false,
  });

  const payload = response.data;
  const configuredAudience = process.env.GOOGLE_CLIENT_ID;

  if (configuredAudience && payload.aud !== configuredAudience) {
    throw new Error("Google token audience mismatch.");
  }

  if (!payload.email || payload.email_verified !== "true") {
    throw new Error("Google account email is not verified.");
  }

  return payload;
};

// ==========================
// @desc    Register User (Send OTP)
// @route   POST /api/auth/register
// @access  Public
// ==========================
export const registerUser = asyncHandler(async (req, res) => {
  const { username, email, password, role } = req.body;

  if (!username || !email || !password) {
    res.status(400);
    throw new Error("All fields are required");
  }

  const userExists = await User.findOne({ email });
  if (userExists) {
    res.status(400);
    throw new Error("User already exists");
  }

  // OTP mechanism is intentionally disabled for now.
  // Create verified user directly.
  const user = await User.create({
    username,
    email,
    password,
    role: role || "user",
    isVerified: true,
  });

  res.status(201).json({
    message: "Registration successful",
    user,
    token: generateToken(user._id),
  });
});

// ==========================
// @desc    Verify OTP and Complete Registration
// @route   POST /api/auth/verify-otp
// @access  Public
// ==========================
export const verifyOTP = asyncHandler(async (req, res) => {
  res.status(410).json({
    message: "OTP verification is disabled.",
  });
});

// ==========================
// @desc    Resend OTP
// @route   POST /api/auth/resend-otp
// @access  Public
// ==========================
export const resendOTP = asyncHandler(async (req, res) => {
  res.status(410).json({
    message: "OTP resend is disabled.",
  });
});

// ==========================
// @desc    Login/Register with Google ID token
// @route   POST /api/auth/google
// @access  Public
// ==========================
export const googleAuth = asyncHandler(async (req, res) => {
  const { credential, role } = req.body;

  if (!credential) {
    res.status(400);
    throw new Error("Google credential is required.");
  }

  const googleProfile = await getGoogleProfileFromToken(credential);
  const email = googleProfile.email.toLowerCase();
  const preferredUsername =
    (googleProfile.name || email.split("@")[0] || "user")
      .replace(/\s+/g, "")
      .slice(0, 20) || `user${Date.now().toString().slice(-6)}`;

  let user = await User.findOne({ email });
  let isNewUser = false;

  if (!user) {
    isNewUser = true;
    const randomPassword = `google_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2)}`;

    let usernameCandidate = preferredUsername;
    let suffix = 1;
    while (await User.findOne({ username: usernameCandidate })) {
      usernameCandidate = `${preferredUsername.slice(0, 16)}${suffix}`;
      suffix += 1;
    }

    user = await User.create({
      username: usernameCandidate,
      email,
      password: randomPassword,
      role: role || "user",
      isVerified: true,
      avatar: googleProfile.picture || "",
    });
  } else if (!user.isVerified) {
    user.isVerified = true;
    await user.save();
  }

  res.status(200).json({
    message: isNewUser ? "Google registration successful" : "Google login successful",
    user,
    token: generateToken(user._id),
    isNewUser,
  });
});

// ==========================
// @desc    Login User
// @route   POST /api/auth/login
// @access  Public
// ==========================
export const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Check if user exists and include the password explicitly
  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    res.status(401);
    throw new Error("User not found");
  }
  if (user.isBlocked) {
    res.status(403);
    throw new Error("Your account has been blocked by an administrator.");
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    res.status(401);
    throw new Error("Password is incorrect");
  }

  res.status(200).json({
    user,
    token: generateToken(user._id),
  });
});
// ==========================
// @desc    Get Logged In User Profile
// @route   GET /api/auth/profile
// @access  Private
// ==========================
export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select("-password");
  if (user) {
    res.json(user);
  } else {
    res.status(404);
    throw new Error("User not found");
  }
});

// ==========================
// @desc    Update Profile
// @route   PUT /api/auth/profile
// @access  Private
// ==========================
// ==========================
// @desc    Update Profile
// @route   PUT /api/auth/profile
// @access  Private
// ==========================
export const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  // Update scalar fields (username/email/bio remain the same names used elsewhere)
  user.username = req.body.name || user.username;
  user.email = req.body.email || user.email;
  user.bio = req.body.bio || user.bio;

  // ✅ Handle uploaded avatar and store full URL (matches userController behavior)
  if (req.file) {
    const avatarPath = req.file.path.replace(/\\/g, "/"); // windows compatibility
    user.avatar = `${req.protocol}://${req.get("host")}/${avatarPath}`;
  }

  // Password update
  if (req.body.password) {
    const salt = await bcrypt.genSalt(12);
    user.password = await bcrypt.hash(req.body.password, salt);
  }

  const updatedUser = await user.save();

  // return consistent field names – avatar instead of image
  res.json({
    user: {
      _id: updatedUser._id,
      username: updatedUser.username,
      email: updatedUser.email,
      bio: updatedUser.bio,
      avatar: updatedUser.avatar,
      role: updatedUser.role,
    },
    // token kept for backwards compatibility, but front‑end update may skip it
    token: generateToken(updatedUser._id),
  });
});


// ==========================
// @desc    Get All Users (Admin only)
// @route   GET /api/auth/users
// @access  Private/Admin
// ==========================
export const getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find().select("-password");
  res.json(users);
});

// ==========================
// @desc    Delete User (Admin only)
// @route   DELETE /api/auth/users/:id
// @access  Private/Admin
// ==========================
export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (user) {
    await user.remove();
    res.json({ message: "User removed successfully" });
  } else {
    res.status(404);
    throw new Error("User not found");
  }
});

// ==========================
// @desc    Update User Role (Admin only)
// @route   PUT /api/auth/users/:id/role
// @access  Private/Admin
// ==========================
export const updateUserRole = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (user) {
    user.role = req.body.role || user.role;
    await user.save();
    res.json({ message: "User role updated", role: user.role });
  } else {
    res.status(404);
    throw new Error("User not found");
  }
});
