import jwt, { type JwtPayload, type Secret, type SignOptions } from 'jsonwebtoken';
import { config } from '../../config/env';
import type { AuthPayload } from '../types/auth';

export function signJwt(payload: AuthPayload): string {
  const secret: Secret = config.JWT_SECRET;
  const options = { expiresIn: config.JWT_EXPIRES_IN } as unknown as SignOptions;
  return jwt.sign(payload as JwtPayload, secret, options);
}

export function verifyJwt(token: string): AuthPayload {
  return jwt.verify(token, config.JWT_SECRET) as AuthPayload;
}
