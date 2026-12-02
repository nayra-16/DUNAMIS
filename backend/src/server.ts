import 'dotenv/config';
import app from './app';
import env from './config/env';
import prisma from './config/database';
import { cartService } from './modules/cart';

async function startServer() {
  try {
    // Test database connection
    await prisma.$connect();
    console.log('✅ Database connected successfully');

    // Start server
    const server = app.listen(env.PORT, env.HOST, () => {
      console.log(`
╔══════════════════════════════════════════════════════════════╗
║                    🚀 DUNAMIS BACKEND                        ║
╠══════════════════════════════════════════════════════════════╣
║  Environment: ${env.NODE_ENV.padEnd(48)}║
║  Server:      http://${env.HOST}:${env.PORT.toString().padEnd(48)}║
║  API Docs:    http://${env.HOST}:${env.PORT}/api-docs${' '.repeat(35)}║
║  Health:      http://${env.HOST}:${env.PORT}/health${' '.repeat(37)}║
╚══════════════════════════════════════════════════════════════╝
      `);
    });

    let cleanupInProgress = false;
    const cartCleanupTimer = setInterval(() => {
      if (cleanupInProgress) return;
      cleanupInProgress = true;
      cartService.cleanupExpiredCarts()
        .then(result => {
          if (result.deleted > 0 || result.releasedReservations > 0) {
            console.log('Expired cart cleanup completed:', result);
          }
        })
        .catch(error => {
          console.error('Expired cart cleanup failed:', error);
        })
        .finally(() => {
          cleanupInProgress = false;
        });
    }, 60_000);

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      console.log(`\n📴 Received ${signal}. Shutting down gracefully...`);
      clearInterval(cartCleanupTimer);
      server.close(async () => {
        await prisma.$disconnect();
        console.log('✅ Database disconnected');
        console.log('👋 Server closed');
        process.exit(0);
      });

      // Force close after 10 seconds
      setTimeout(() => {
        console.error('❌ Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason: unknown) => {
      console.error('❌ Unhandled Rejection:', reason);
    });

    process.on('uncaughtException', (error: Error) => {
      console.error('❌ Uncaught Exception:', error);
      shutdown('uncaughtException');
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

startServer();