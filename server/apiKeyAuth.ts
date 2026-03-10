import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { storage } from './storage';

export function generateApiKey(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashApiKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

export async function verifyApiKey(key: string, hashedKey: string): Promise<boolean> {
  const keyHash = hashApiKey(key);
  return keyHash === hashedKey;
}

export function apiKeyAuth(requiredPermissions: string[] = []) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const apiKey = req.headers['x-api-key'] as string;
      
      if (!apiKey) {
        return res.status(401).json({ 
          error: 'API key required',
          message: 'Provide API key in X-API-Key header' 
        });
      }

      const hashedKey = hashApiKey(apiKey);
      const keyRecord = await storage.getApiKeyByHash(hashedKey);
      
      if (!keyRecord) {
        return res.status(401).json({ 
          error: 'Invalid API key',
          message: 'API key not found or invalid' 
        });
      }

      if (!keyRecord.isActive) {
        return res.status(403).json({ 
          error: 'API key disabled',
          message: 'This API key has been disabled' 
        });
      }

      if (keyRecord.expiresAt && new Date(keyRecord.expiresAt) < new Date()) {
        return res.status(403).json({ 
          error: 'API key expired',
          message: 'This API key has expired' 
        });
      }

      if (requiredPermissions.length > 0) {
        const hasPermissions = requiredPermissions.every(perm => 
          keyRecord.permissions?.includes(perm)
        );
        
        if (!hasPermissions) {
          return res.status(403).json({ 
            error: 'Insufficient permissions',
            message: `Required permissions: ${requiredPermissions.join(', ')}` 
          });
        }
      }

      await storage.updateApiKeyLastUsed(keyRecord.id);

      (req as any).apiKey = keyRecord;
      (req as any).organizationId = keyRecord.organizationId;
      
      next();
    } catch (error) {
      console.error('API key auth error:', error);
      return res.status(500).json({ 
        error: 'Authentication error',
        message: 'Failed to authenticate API key' 
      });
    }
  };
}
