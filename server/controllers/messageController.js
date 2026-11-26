import mongoose from 'mongoose';
import Message from '../models/Message.js';
import User from '../models/User.js';
import cloudinary from '../config/cloudinary.js';
import { io, userSocketMap } from "../socket/socket.js";
import { 
  getCachedMessages, 
  setCachedMessages, 
  appendMessageToCache, 
  getDeterministicRoomId 
} from "../services/redisService.js";
import { publishChatMessage } from "../services/rabbitmqService.js";
 
export const getUsersForSidebar = async (req, res) => {
  try {
    const userId = req.user._id;
    
    // Fetch only verified friends
    const Friendship = (await import("../models/Friendship.js")).default;
    const friendships = await Friendship.find({
      $or: [{ user1: userId }, { user2: userId }]
    });

    const friendIds = friendships.map(f => 
      f.user1.toString() === userId.toString() ? f.user2 : f.user1
    );

    const filteredUsers = await User.find({ _id: { $in: friendIds } }).select('-password');

    const unseenCounts = await Message.aggregate([
      {
        $match: {
          receiverId: userId,
          status: { $ne: 'seen' }
        }
      },
      {
        $group: {
          _id: "$senderId",
          count: { $sum: 1 }
        }
      }
    ]);

    const unseenMessages = {};
    unseenCounts.forEach((item) => {
      unseenMessages[item._id] = item.count;
    });
    res.status(200).json({
      success: true,
      users: filteredUsers,
      unseenMessages
    });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
}

export const getMessages = async (req, res) => {
  try {
    const selectedUserId = req.params.id;
    const myId = req.user._id;

    // Pagination Parameters
    let limit = parseInt(req.query.limit) || 20;
    const cursor = req.query.cursor; // The _id of the oldest message currently loaded on the client

    if (limit < 1) limit = 20;
    if (limit > 50) limit = 50; // Prevent abusive limits

    const roomId = getDeterministicRoomId(myId, selectedUserId);

    // 1. FAST PATH: Check Redis Cache for initial conversation fetch (<1ms)
    // Only applies when not paginating backwards with cursor
    if (!cursor && (!req.query.page || req.query.page == 1)) {
      const cached = await getCachedMessages(roomId);
      if (cached && cached.length > 0) {
        // Mark retrieved unseen messages as seen in background
        Message.updateMany(
          { senderId: selectedUserId, receiverId: myId, status: { $ne: 'seen' } },
          { status: 'seen' }
        ).catch((e) => console.warn("Background mark seen error:", e.message));

        io.to(selectedUserId.toString()).emit("messagesSeen", { receiverId: myId.toString() });

        const hasMore = cached.length === limit;
        const nextCursor = hasMore && cached.length > 0 ? cached[0]._id : null;

        return res.status(200).json({
          success: true,
          messages: cached,
          pagination: {
            nextCursor,
            limit,
            hasMore
          }
        });
      }
    }

    // 2. SLOW PATH: Cache Miss or historical cursor pagination -> Query MongoDB
    const query = {
      $or: [
        { senderId: myId, receiverId: selectedUserId },
        { senderId: selectedUserId, receiverId: myId }
      ]
    };

    if (cursor) {
      query._id = { $lt: cursor };
    }

    const messages = await Message.find(query)
      .sort({ _id: -1 }) // Sort newest first
      .limit(limit);

    // Reverse for chronological UI display
    const chronologicalMessages = messages.reverse();

    // 3. Seed Redis Cache in background for subsequent visits
    if (!cursor && (!req.query.page || req.query.page == 1) && chronologicalMessages.length > 0) {
      setCachedMessages(roomId, chronologicalMessages).catch((e) => 
        console.warn("Background cache seed failed:", e.message)
      );
    }

    const hasMore = messages.length === limit;
    const nextCursor = hasMore && chronologicalMessages.length > 0 ? chronologicalMessages[0]._id : null;

    // Mark retrieved unseen messages as seen
    await Message.updateMany(
      { senderId: selectedUserId, receiverId: myId, status: { $ne: 'seen' } },
      { status: 'seen' }
    );

    // Notify sender in real-time
    io.to(selectedUserId.toString()).emit("messagesSeen", { receiverId: myId.toString() });

    res.status(200).json({ 
      success: true, 
      messages: chronologicalMessages,
      pagination: {
        nextCursor,
        limit,
        hasMore
      }
    });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
}

export const markMessagesAsSeen = async (req, res) => {
  try {
    const { id } = req.params;
    const msg = await Message.findByIdAndUpdate(id, { status: 'seen' }, { new: true });
    if (msg) {
      io.to(msg.senderId.toString()).emit("messageStatusUpdated", { messageId: msg._id, status: 'seen' });
    }
    res.status(200).json({ success: true });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
}

export const sendMessage = async (req, res) => {
  try {
    const { text, image } = req.body;
    const receiverId = req.params.id;
    const senderId = req.user._id;

    let imageUrl;
    if (image) {
      // Security Validation 1: Verify valid Base64 image data URI format
      const isBase64Image = typeof image === 'string' && /^data:image\/(jpeg|png|webp|gif|heic|jpg);base64,/i.test(image);
      if (!isBase64Image) {
        return res.status(400).json({ 
          success: false, 
          message: "Invalid image format. Only Base64-encoded image data URIs (JPEG, PNG, WebP, GIF, HEIC) are permitted." 
        });
      }

      // Security Validation 2: Limit raw Base64 string length to ~5MB
      if (image.length > 5 * 1024 * 1024) {
        return res.status(400).json({ 
          success: false, 
          message: "Image payload exceeds maximum limit of 3.5MB. Please upload a compressed image." 
        });
      }

      const upload = await cloudinary.uploader.upload(image, {
        folder: "chat_messages",
        resource_type: "image",
        format: "jpg",
        transformation: [
          { width: 1200, height: 1200, crop: "limit", quality: "auto" }
        ]
      });
      imageUrl = upload.secure_url;
    }

    // Check if receiver is online in userSocketMap to immediately mark as delivered
    const isReceiverOnline = userSocketMap[receiverId.toString()] && userSocketMap[receiverId.toString()].size > 0;
    const initialStatus = isReceiverOnline ? 'delivered' : 'sent';

    const messageId = new mongoose.Types.ObjectId();
    const newMessage = {
      _id: messageId,
      senderId,
      receiverId,
      text,
      image: imageUrl,
      status: initialStatus,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // 🚀 Fast-Fire Async Pipeline via RabbitMQ with Guaranteed Fallback
    let published = false;
    try {
      await publishChatMessage(newMessage);
      published = true;
    } catch (mqErr) {
      console.warn("⚠️ [RabbitMQ Publish Warning] Using direct persistence fallback:", mqErr.message);
    }

    if (!published) {
      // Direct write fallback if RabbitMQ is temporarily unreachable
      const doc = await Message.create(newMessage);
      const roomId = getDeterministicRoomId(senderId, receiverId);
      appendMessageToCache(roomId, doc).catch(() => {});
      io.to(receiverId.toString()).emit("newMessage", doc);
    }

    // Immediately return 201 to the sender (<8ms UI rendering)
    res.status(201).json({ success: true, newMessage });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};
