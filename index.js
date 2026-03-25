import express from "express";
import cors from "cors";
import cookieparser from "cookie-parser";
import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

import authroutes from "./routes/authroutes.js";
import productroutes from "./routes/productroutes.js";
import orderroutes from "./routes/orderroutes.js";
import { isCloudinaryConfigured } from "./utils/cloudinaryClient.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cors({ origin: "*", credentials: true }));
app.use(cookieparser());

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (_req, res) => {
  res.json({ ok: true, name: "waterappapi" });
});

app.use("/api/auth", authroutes);
app.use("/api/products", productroutes);
app.use("/api/orders", orderroutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(400).json({ error: err.message || "Bad request" });
});

const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/waterapp";

mongoose
  .connect(mongoUri)
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`API http://0.0.0.0:${PORT}`);
      console.log(
        `Product images: ${isCloudinaryConfigured() ? "Cloudinary" : "MISSING — set CLOUDINARY_* in .env"}`
      );
    });
  })
  .catch((e) => {
    console.error("MongoDB connection failed:", e.message);
    process.exit(1);
  });
