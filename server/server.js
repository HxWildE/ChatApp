import './config/env.js';
import connectDB from './config/db.js';
import { server } from './socket/socket.js';
import { initRabbitMQ } from './services/rabbitmqService.js';
import { startMessageConsumer } from './workers/messageConsumer.js';

const start = async () => {
  console.log("⏳ [1/3] Connecting to MongoDB Atlas...");
  await connectDB();

  console.log("⏳ [2/3] Connecting to CloudAMQP RabbitMQ...");
  try {
    const mq = await initRabbitMQ();
    if (mq) {
      await startMessageConsumer();
    }
  } catch (mqErr) {
    console.warn("⚠️ [RabbitMQ Startup Warning] Running in direct fallback mode:", mqErr.message);
  }

  console.log("⏳ [3/3] Starting HTTP & WebSocket Server...");
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => console.log('🟢 [Server] Running on port : ' + PORT));
};

start();
