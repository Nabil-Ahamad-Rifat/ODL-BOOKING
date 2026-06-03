import mongoose from 'mongoose';
import { config } from './env';
import { logger } from '../shared/utils/logger';

/**
 * Connects to MongoDB. Mongoose buffers commands until connected, but we await
 * the initial connection so startup fails fast if the DB is unreachable.
 */
export async function connectDb(): Promise<void> {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
  mongoose.connection.on('error', (err) => logger.error({ err }, 'MongoDB error'));
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));

  await mongoose.connect(config.MONGODB_URI);
}

export async function disconnectDb(): Promise<void> {
  await mongoose.connection.close();
}
