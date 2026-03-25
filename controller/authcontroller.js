import jwt from "jsonwebtoken";
import User from "../model/userschema.js";
import Otp from "../model/otpschema.js";
import { sendOtpEmail } from "../utils/email.js";

const OTP_TTL_MS = 10 * 60 * 1000;

function normalizeEmail(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function isAdminEmail(email) {
  const raw = process.env.ADMIN_EMAIL || "";
  const list = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email);
}

function simpleEmailValid(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export const requestOtp = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!simpleEmailValid(email)) {
      return res.status(400).json({ error: "Valid email is required" });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    await Otp.deleteMany({ email });

    await Otp.create({
      email,
      code,
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    await sendOtpEmail(email, code);

    return res.status(200).json({ message: "OTP sent to your email" });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

export const verifyOtp = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const code = String(req.body.code || "").trim();

    if (!simpleEmailValid(email) || code.length !== 6) {
      return res.status(400).json({ error: "Email and 6-digit code required" });
    }

    const record = await Otp.findOne({
      email,
      code,
      expiresAt: { $gt: new Date() },
    });

    if (!record) {
      return res.status(400).json({ error: "Invalid or expired code" });
    }

    await Otp.deleteMany({ email });

    const admin = isAdminEmail(email);
    let user = await User.findOne({ email });

    if (!user) {
      user = await User.create({
        email,
        name: email.split("@")[0],
        role: admin ? "admin" : "user",
      });
    } else if (admin && user.role !== "admin") {
      user.role = "admin";
      await user.save();
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ error: "JWT_SECRET not set" });
    }

    const token = jwt.sign(
      {
        sub: user._id.toString(),
        email: user.email,
        role: user.role,
      },
      secret,
      { expiresIn: "30d" }
    );

    return res.status(200).json({
      message: "Logged in",
      token,
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        role: user.role,
        phoneno: user.phoneno || "",
        address: user.address || "",
      },
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-__v");
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    return res.json({
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        role: user.role,
        phoneno: user.phoneno,
        address: user.address,
      },
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

export const updateMe = async (req, res) => {
  try {
    const { name, phoneno, address } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        ...(name != null && { name: String(name) }),
        ...(phoneno != null && { phoneno: String(phoneno) }),
        ...(address != null && { address: String(address) }),
      },
      { new: true }
    ).select("-__v");

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.json({
      message: "Profile updated",
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        role: user.role,
        phoneno: user.phoneno,
        address: user.address,
      },
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
