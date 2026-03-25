import mongoose from "mongoose";

const ProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    brand: { type: String, default: "" },
    category: {
      type: String,
      required: true,
      enum: ["can_water", "mineral_water"],
    },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    sizeLabel: { type: String, default: "" },
    description: { type: String, default: "" },
    imagePath: { type: String, default: "" },
    cloudinaryPublicId: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("Product", ProductSchema);
