
import mongoose from "mongoose";

const loungeMessageSchema = new mongoose.Schema(
  {
    loungeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lounge",
      required: true,
      index: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    senderName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

loungeMessageSchema.index({ loungeId: 1, createdAt: -1 });

export default mongoose.model("LoungeMessage", loungeMessageSchema);
