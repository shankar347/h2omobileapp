import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import Product from "../model/productschema.js";
import { fullImageUrl } from "../utils/publicUrl.js";
import {
  uploadProductImageBuffer,
  destroyCloudinaryImage,
} from "../utils/cloudinaryClient.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.join(__dirname, "..", "uploads");

function toPublicProduct(doc) {
  const o = doc.toObject ? doc.toObject() : doc;
  const { cloudinaryPublicId: _c, __v, _id, ...rest } = o;
  return {
    ...rest,
    id: _id?.toString(),
    imageUrl: fullImageUrl(o.imagePath),
  };
}

function unlinkIfExists(relPath) {
  if (!relPath || !relPath.startsWith("/uploads/")) return;
  const filePath = path.join(uploadsDir, path.basename(relPath));
  fs.unlink(filePath, () => {});
}

export const listProducts = async (req, res) => {
  try {
    const { category } = req.query;
    const filter = {};
    if (category === "can_water" || category === "mineral_water") {
      filter.category = category;
    }
    const items = await Product.find(filter).sort({ updatedAt: -1 });
    return res.json({ data: items.map(toPublicProduct) });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

export const getProduct = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Not found" });
    }
    const p = await Product.findById(req.params.id);
    if (!p) return res.status(404).json({ error: "Not found" });
    return res.json({ data: toPublicProduct(p) });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

export const createProduct = async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ error: "Image file is required" });
    }

    const {
      name,
      category,
      price,
      quantity,
      sizeLabel,
      description,
      brand,
    } = req.body;

    if (!name || !category) {
      return res.status(400).json({ error: "name and category required" });
    }

    if (category !== "can_water" && category !== "mineral_water") {
      return res.status(400).json({ error: "Invalid category" });
    }

    const priceNum = Number(price);
    const qtyNum = Number(quantity ?? 0);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      return res.status(400).json({ error: "Valid price required" });
    }
    if (Number.isNaN(qtyNum) || qtyNum < 0) {
      return res.status(400).json({ error: "Valid quantity required" });
    }

    const { secure_url, public_id } = await uploadProductImageBuffer(req.file.buffer);

    const doc = await Product.create({
      name: String(name).trim(),
      brand: brand != null ? String(brand) : "",
      category,
      price: priceNum,
      quantity: qtyNum,
      sizeLabel: sizeLabel != null ? String(sizeLabel) : "",
      description: description != null ? String(description) : "",
      imagePath: secure_url,
      cloudinaryPublicId: public_id,
    });

    return res.status(201).json({
      message: "Product created",
      data: toPublicProduct(doc),
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

export const updateProduct = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Not found" });
    }
    const p = await Product.findById(req.params.id);
    if (!p) return res.status(404).json({ error: "Not found" });

    const {
      name,
      category,
      price,
      quantity,
      sizeLabel,
      description,
      brand,
    } = req.body;

    if (category && category !== "can_water" && category !== "mineral_water") {
      return res.status(400).json({ error: "Invalid category" });
    }

    if (name != null) p.name = String(name).trim();
    if (brand != null) p.brand = String(brand);
    if (category != null) p.category = category;
    if (price != null) {
      const priceNum = Number(price);
      if (Number.isNaN(priceNum) || priceNum < 0) {
        return res.status(400).json({ error: "Valid price required" });
      }
      p.price = priceNum;
    }
    if (quantity != null) {
      const qtyNum = Number(quantity);
      if (Number.isNaN(qtyNum) || qtyNum < 0) {
        return res.status(400).json({ error: "Valid quantity required" });
      }
      p.quantity = qtyNum;
    }
    if (sizeLabel != null) p.sizeLabel = String(sizeLabel);
    if (description != null) p.description = String(description);

    if (req.file?.buffer) {
      if (p.cloudinaryPublicId) {
        await destroyCloudinaryImage(p.cloudinaryPublicId);
      } else {
        unlinkIfExists(p.imagePath);
      }
      const { secure_url, public_id } = await uploadProductImageBuffer(req.file.buffer);
      p.imagePath = secure_url;
      p.cloudinaryPublicId = public_id;
    }

    await p.save();
    return res.json({ message: "Product updated", data: toPublicProduct(p) });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Not found" });
    }
    const p = await Product.findByIdAndDelete(req.params.id);
    if (!p) return res.status(404).json({ error: "Not found" });

    if (p.cloudinaryPublicId) {
      await destroyCloudinaryImage(p.cloudinaryPublicId);
    } else {
      unlinkIfExists(p.imagePath);
    }

    return res.json({ message: "Deleted" });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
